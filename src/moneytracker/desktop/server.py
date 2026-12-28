"""One web server for the UI and the API.

/api/...   the existing backend, unchanged
/app/...   what only the desktop app needs: who is running, and quit
anything else: the files of the built UI
"""

from collections.abc import Callable
from pathlib import Path

from starlette.applications import Starlette
from starlette.exceptions import HTTPException
from starlette.middleware import Middleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from moneytracker.api import main as backend
from moneytracker.desktop.instance import APP_NAME, instance_id

FALLBACK_PAGE = "200.html"  # the name set in the UI's vite.config.ts
QUIT_HEADER = "x-moneytracker"


class UiFiles(StaticFiles):
    """Serves the UI. Addresses without a file, like /reports, get the app's page."""

    async def get_response(self, path: str, scope) -> Response:
        try:
            response = await super().get_response(path, scope)
        except HTTPException as error:
            is_page = path == "." or "." not in path.rsplit("/", 1)[-1]  # "." is the root
            if error.status_code != 404 or not is_page:
                raise
            response = await super().get_response(FALLBACK_PAGE, scope)
        # Files in immutable/ have a hash in their name. The rest must be checked every
        # time, or the browser would keep showing the old UI after an update.
        is_hashed = path.startswith("_app/immutable/")
        response.headers["Cache-Control"] = (
            "public, max-age=31536000, immutable" if is_hashed else "no-cache"
        )
        return response


def create_server_app(ui_dir: Path, on_quit: Callable[[], None] | None = None) -> Starlette:
    """on_quit is None on a server, where a user must not be able to stop the app."""

    async def info(request: Request) -> Response:
        return JSONResponse(
            {"app": APP_NAME, "instance": instance_id(), "can_quit": on_quit is not None}
        )

    async def quit_app(request: Request) -> Response:
        # Another website can send a plain POST here, but not one with this header.
        if on_quit is None or QUIT_HEADER not in request.headers:
            return Response(status_code=403)
        on_quit()
        return Response(status_code=204)

    # Only for the app on the user's own computer: stops websites that point their own
    # name at 127.0.0.1 to reach it.
    local_only = [Middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])]

    return Starlette(
        routes=[
            Route("/app/info", info),
            Route("/app/quit", quit_app, methods=["POST"]),
            Mount("/api", app=backend.app),
            Mount("/", app=UiFiles(directory=ui_dir, html=True)),
        ],
        middleware=local_only if on_quit else [],
        # Starlette doesn't run the lifespan of a mounted app, so it is passed on here.
        lifespan=lambda _: backend.lifespan(backend.app),
    )
