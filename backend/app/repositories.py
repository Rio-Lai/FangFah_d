"""Seed-backed read repository and SQLite bootstrap for the demo API."""

import json
import sqlite3
from pathlib import Path
from typing import Any

from app.config import get_settings

SEED_DIR = Path(__file__).resolve().parents[1] / "seed"


def load_seed(name: str, default: Any = None) -> Any:
    path = SEED_DIR / name
    if not path.exists():
        return default
    with path.open(encoding="utf-8") as stream:
        return json.load(stream)


def initialize_database(reset: bool = False) -> None:
    path = Path(get_settings().database_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(path) as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, line_user_id TEXT UNIQUE, alias TEXT, persona TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS plots (id TEXT PRIMARY KEY, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS drafts (line_user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS groups_data (id TEXT PRIMARY KEY, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS buyers (id TEXT PRIMARY KEY, data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, buyer_id TEXT NOT NULL, group_id TEXT NOT NULL, data TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS threads (id TEXT PRIMARY KEY, kind TEXT NOT NULL, ref_id TEXT, title TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, author TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, ref TEXT, created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS assistant_log (id INTEGER PRIMARY KEY AUTOINCREMENT, question TEXT NOT NULL, target TEXT, latency_ms INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        """)
        if reset or db.execute("SELECT COUNT(*) FROM plots").fetchone()[0] == 0:
            _load_seed_into_db(db)


def _load_seed_into_db(db: sqlite3.Connection) -> None:
    for table in ("plots", "groups_data", "buyers", "threads", "messages", "events", "requests", "drafts", "users", "assistant_log"):
        db.execute(f"DELETE FROM {table}")
    # Read the source GeoJSON directly: plots_geojson() prefers persisted rows,
    # which would return the old contents while a reset transaction is still
    # deleting and reloading the database.
    seed_plots = load_seed("plots.geojson", {"type": "FeatureCollection", "features": []})
    for feature in seed_plots.get("features", []):
        props = feature.get("properties", {})
        plot_id = props.get("id")
        if not plot_id:
            continue
        if plot_id == "NS-021":
            props.update(status="listed", owner_alias="Farmer B")
        else:
            props.setdefault("status", "estimated")
        feature["properties"] = props
        db.execute("INSERT OR REPLACE INTO plots(id,data) VALUES(?,?)", (plot_id, json.dumps(feature)))
    for buyer in seed_array("buyers.json"):
        if buyer.get("id"):
            db.execute("INSERT OR REPLACE INTO buyers(id,data) VALUES(?,?)", (buyer["id"], json.dumps(buyer)))
    db.execute("INSERT OR IGNORE INTO threads(id,kind,ref_id,title) VALUES(?,?,?,?)", ("T-ACTIVITY", "activity", None, "Activity"))


def seed_collection(filename: str) -> dict[str, Any]:
    data = load_seed(filename, {})
    return data if isinstance(data, dict) else {}


def seed_array(filename: str) -> list[Any]:
    data = load_seed(filename, [])
    if isinstance(data, list):
        return data
    if isinstance(data, dict) and data.get("type") == "FeatureCollection":
        return data.get("features", [])
    return []


def plots_geojson() -> dict[str, Any]:
    with sqlite3.connect(Path(get_settings().database_path)) as db:
        rows = db.execute("SELECT data FROM plots ORDER BY id").fetchall()
    if rows:
        return {"type": "FeatureCollection", "features": [json.loads(row[0]) for row in rows]}
    data = load_seed("plots.geojson", {"type": "FeatureCollection", "features": []})
    return data if isinstance(data, dict) else {"type": "FeatureCollection", "features": []}


def groups() -> list[dict[str, Any]]:
    with sqlite3.connect(Path(get_settings().database_path)) as db:
        rows = db.execute("SELECT data FROM groups_data ORDER BY id").fetchall()
    return [json.loads(row[0]) for row in rows] if rows else seed_array("groups.json")


def state_snapshot() -> dict[str, Any]:
    features = plots_geojson().get("features", [])
    statuses = [{"id": f.get("properties", {}).get("id"), "status": f.get("properties", {}).get("status")} for f in features]
    with sqlite3.connect(Path(get_settings().database_path)) as db:
        row = db.execute("SELECT id FROM messages ORDER BY created_at DESC, rowid DESC LIMIT 1").fetchone()
    return {"plots": statuses, "groups": groups(), "last_message_id": row[0] if row else None}
