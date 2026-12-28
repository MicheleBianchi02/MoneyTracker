"""Makes sure that only one copy of the app runs for each user.

The port works as the lock. Nothing here may change the settings file or import the
backend's services: two starts at the same moment would damage that file.
"""

import hashlib
import json
import os
import socket
import urllib.request

from moneytracker.core.services.app_config import PORT_KEY, app_config

APP_NAME = "MoneyTracker"
LOCAL_HOST = "127.0.0.1"


def instance_id() -> str:
    """Tells this user's app from the one of another user of the same computer."""
    return hashlib.sha256(app_config.get_data_file_path().encode()).hexdigest()[:16]


def read_settings() -> dict:
    """The settings file as it is. Empty before the first start."""
    try:
        with open(app_config.get_config_file_path()) as file:
            return json.load(file)
    except (OSError, ValueError):
        return {}


def configured_port() -> int | None:
    port = read_settings().get(PORT_KEY)
    return int(port) if port else None


def listen(host: str, port: int) -> socket.socket | None:
    """None if the port is taken."""
    server_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    if os.name != "nt":  # on Windows this option would allow two servers on one port
        server_socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        server_socket.bind((host, port))
        server_socket.listen()  # now, so that a second start already finds it taken
    except OSError:
        server_socket.close()
        return None
    return server_socket


def is_this_app(port: int) -> bool:
    """Waits for the answer, because the other copy may be still starting."""
    try:
        with urllib.request.urlopen(f"http://{LOCAL_HOST}:{port}/app/info", timeout=10) as answer:
            info = json.load(answer)
        return info["app"] == APP_NAME and info["instance"] == instance_id()
    except (OSError, ValueError, KeyError, TypeError):
        return False
