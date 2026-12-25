"""HTTP API public entry point (`uvicorn kruchok.api:app`)."""

from kruchok.api.app import app, create_app

__all__ = ["app", "create_app"]
