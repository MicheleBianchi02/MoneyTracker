import threading
from contextlib import contextmanager
from multiprocessing import Queue

import pytest
from fastapi.testclient import TestClient

from moneytracker.api import dependencies
from moneytracker.api.main import app
from moneytracker.infrastructure import task_queue, worker
from moneytracker.infrastructure.connection_pool import ConnectionPool
from moneytracker.infrastructure.dependencies import get_uow
from moneytracker.infrastructure.sqlite.unit_of_work import UnitOfWork
from test.util_test import UtilTest

USER = {"username": "testuser", "password": "a-test-password"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    """API client working on an isolated database and task queue.

    TestClient is not used as a context manager on purpose. In that way the lifespan (which
    works on the real database and downloads the exchange rates) is not executed."""

    connection_pool = ConnectionPool(str(tmp_path / "database.db"), max_connections=3)

    with connection_pool.managed_connection() as connection:
        uow = UnitOfWork(connection)
        with uow:
            UtilTest.init_database(uow)

    def isolated_get_uow():
        with connection_pool.managed_connection() as connection:
            yield UnitOfWork(connection)

    # get_id_user doesn't receive the uow with Depends
    monkeypatch.setattr(dependencies, "manage_uow", contextmanager(isolated_get_uow))
    monkeypatch.setitem(app.dependency_overrides, get_uow, isolated_get_uow)

    monkeypatch.setattr(task_queue, "task_queue", Queue())
    uow_worker = UnitOfWork(connection_pool._get_connection())
    worker_thread = threading.Thread(target=worker.writer_worker, args=(uow_worker,), daemon=False)
    worker_thread.start()

    yield TestClient(app)

    worker.end_worker()
    worker_thread.join(timeout=5)


def sign_up(client: TestClient) -> dict[str, str]:
    """Create the user and return the header made with the token of the sign-up"""
    response = client.post("/users/", json=USER)
    assert response.status_code == 201
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def login(client: TestClient) -> dict[str, str]:
    response = client.post("/token", data=USER)
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_sign_up_token_is_accepted(client: TestClient):
    headers = sign_up(client)

    assert client.get("/categories/", headers=headers).status_code == 200


def test_get_current_user(client: TestClient):
    sign_up(client)

    response = client.get("/users/me/", headers=login(client))

    assert response.status_code == 200
    # The comparison is exact, the password hash must not be there
    assert response.json() == {"id": 1, "username": USER["username"]}


def test_get_current_user_requires_login(client: TestClient):
    sign_up(client)

    assert client.get("/users/me/").status_code == 401


def test_users_are_not_listed(client: TestClient):
    headers = sign_up(client)

    assert client.get("/users/").status_code == 405
    assert client.get("/users/", headers=headers).status_code == 405


def test_password_hash_is_not_in_any_response_model():
    assert "UserOut" not in app.openapi()["components"]["schemas"]


def test_copy_categories_to_another_year(client: TestClient):
    """The list returned by the GET can be sent back by changing only the year"""
    sign_up(client)
    headers = login(client)

    categories = [
        ("expense", "Food", "Market"),
        ("expense", "Food", "Bar"),
        ("expense", "Rent", None),
        ("income", "Salary", None),
    ]
    body = [
        {"year": 2025, "category_type": cat_type, "primary": primary, "secondary": secondary}
        for cat_type, primary, secondary in categories
    ]
    assert client.post("/categories/", json=body, headers=headers).status_code == 201

    old = client.get("/categories/", params={"year": 2025}, headers=headers).json()

    # This is the case that has to be tested: a secondary listed before its primary
    food = [cat["secondary"] for cat in old if cat["primary"] == "Food"]
    assert food.index(None) > 0

    copy = [{**cat, "year": 2026} for cat in old]
    assert client.post("/categories/", json=copy, headers=headers).status_code == 201

    new = client.get("/categories/", params={"year": 2026}, headers=headers).json()

    def names(cat_list):
        return [(cat["category_type"], cat["primary"], cat["secondary"]) for cat in cat_list]

    assert len(new) == 5
    assert names(new) == names(old)


def test_version_tells_which_app_this_is(client: TestClient):
    """The Android app checks a server address with it, before the login"""
    response = client.get("/version")

    assert response.status_code == 200
    assert response.json()["app"] == "MoneyTracker"


@pytest.mark.parametrize(
    ("origin", "status_code"),
    [("https://localhost", 200), ("http://localhost", 400), ("https://evil.example", 400)],
)
def test_only_the_android_app_is_accepted_from_another_origin(
    client: TestClient, origin: str, status_code: int
):
    headers = {
        "Origin": origin,
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization",
    }

    assert client.options("/users/me/", headers=headers).status_code == status_code
