import pytest
from starlette.testclient import TestClient

from moneytracker.desktop.server import create_server_app

QUIT = {"X-MoneyTracker": "1"}


@pytest.fixture
def ui_dir(tmp_path):
    (tmp_path / "200.html").write_text("the app")
    (tmp_path / "_app" / "immutable").mkdir(parents=True)
    (tmp_path / "_app" / "immutable" / "start.js").write_text("code")
    return tmp_path


def client_for(ui_dir, on_quit=None, host="127.0.0.1"):
    # Not used as a context manager on purpose, so the lifespan doesn't run: it works on
    # the real database.
    return TestClient(create_server_app(ui_dir, on_quit), base_url=f"http://{host}")


@pytest.mark.parametrize("path", ["/", "/reports", "/transactions/12"])
def test_pages_get_the_app(ui_dir, path):
    response = client_for(ui_dir).get(path)

    assert (response.status_code, response.text) == (200, "the app")
    assert response.headers["cache-control"] == "no-cache"


def test_files(ui_dir):
    client = client_for(ui_dir)

    assert "immutable" in client.get("/_app/immutable/start.js").headers["cache-control"]
    assert client.get("/missing.js").status_code == 404


def test_api_is_under_its_prefix(ui_dir):
    response = client_for(ui_dir).get("/api/users/me/")

    assert response.status_code == 401
    assert response.json()["code"] == "UNAUTHORIZED"


def test_quit_needs_the_header(ui_dir):
    calls = []
    client = client_for(ui_dir, on_quit=lambda: calls.append("quit"))

    assert client.post("/app/quit").status_code == 403
    assert calls == []
    assert client.post("/app/quit", headers=QUIT).status_code == 204
    assert calls == ["quit"]


def test_a_server_cannot_be_stopped_by_its_users(ui_dir):
    client = client_for(ui_dir, host="home.example")

    assert client.get("/app/info").json()["can_quit"] is False
    assert client.post("/app/quit", headers=QUIT).status_code == 403


def test_local_app_rejects_other_host_names(ui_dir):
    client = client_for(ui_dir, on_quit=lambda: None, host="evil.example")

    assert client.get("/app/info").status_code == 400
