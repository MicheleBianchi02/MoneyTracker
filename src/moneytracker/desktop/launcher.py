"""Starts MoneyTracker and opens it in the default browser.

If it is already running, only opens the browser. With --server it runs without a
browser on the configured host, for a home server.
"""

import argparse
import logging
import os
import socket
import sys
import threading
import time
import webbrowser
from pathlib import Path

from moneytracker.core.services.app_config import HOST_KEY, LOG_LEVEL_KEY
from moneytracker.desktop.instance import (
    LOCAL_HOST,
    configured_port,
    is_this_app,
    listen,
    read_settings,
)

# The address must stay the same: the browser keeps the login and the theme per address,
# port included. The other ports are only for when this one is taken.
DEFAULT_PORT = 47613
FALLBACK_PORTS = 4

logger = logging.getLogger(__name__)


def find_ui_dir() -> Path:
    if folder := os.environ.get("MT_UI_DIR"):
        return Path(folder)
    if bundle := getattr(sys, "_MEIPASS", None):  # set by PyInstaller
        return Path(bundle) / "ui"
    return Path(__file__).parents[3] / "frontend" / "desktop" / "build"


def open_browser(port: int) -> None:
    # PyInstaller points this variable to its own libraries, which can stop the browser
    # from starting. It keeps the original value in *_ORIG.
    if hasattr(sys, "_MEIPASS"):
        original = os.environ.get("LD_LIBRARY_PATH_ORIG")
        if original:
            os.environ["LD_LIBRARY_PATH"] = original
        else:
            os.environ.pop("LD_LIBRARY_PATH", None)
    webbrowser.open(f"http://{LOCAL_HOST}:{port}/")


def run(server_socket: socket.socket, *, server_mode: bool, browser: bool) -> None:
    # Imported only here, by the one process that has the port. See instance.py.
    import uvicorn

    from moneytracker.core.services.startup import bootstrap_app
    from moneytracker.desktop.server import create_server_app

    def quit_app() -> None:
        server.should_exit = True

    settings = bootstrap_app()
    config = uvicorn.Config(
        create_server_app(find_ui_dir(), on_quit=None if server_mode else quit_app),
        log_level=settings[LOG_LEVEL_KEY].lower(),
        log_config=None,  # keeps the backend's log file, and nothing on the terminal
        timeout_graceful_shutdown=5,
    )
    server = uvicorn.Server(config)
    port = server_socket.getsockname()[1]

    def open_when_ready() -> None:
        while not server.started:
            if server.should_exit:
                return
            time.sleep(0.05)
        open_browser(port)

    if browser:
        threading.Thread(target=open_when_ready, daemon=True).start()
    logger.info("Desktop app on port %s", port)
    server.run(sockets=[server_socket])


def main() -> None:
    parser = argparse.ArgumentParser(prog="moneytracker-desktop")
    parser.add_argument("--port", type=int, help="use this port and no other")
    parser.add_argument("--no-browser", action="store_true", help="don't open the browser")
    parser.add_argument("--server", action="store_true", help="run on a home server")
    args = parser.parse_args()
    fixed_port = args.port or configured_port()

    if args.server:
        host = read_settings().get(HOST_KEY) or LOCAL_HOST
        server_socket = listen(host, fixed_port or DEFAULT_PORT)
        if server_socket is None:
            sys.exit("The port is already in use.")
        run(server_socket, server_mode=True, browser=False)
        return

    ports = [fixed_port] if fixed_port else range(DEFAULT_PORT, DEFAULT_PORT + FALLBACK_PORTS + 1)
    for port in ports:
        if server_socket := listen(LOCAL_HOST, port):
            run(server_socket, server_mode=False, browser=not args.no_browser)
            return
        if is_this_app(port):
            if not args.no_browser:
                open_browser(port)
            return
    sys.exit("MoneyTracker can't start: its port is used by another program.")
