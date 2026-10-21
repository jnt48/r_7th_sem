"""
=============================================================================
PARK-N-GO — Layer 3: MongoDB Telemetry & Time-Series History Store
=============================================================================
Provides document-based storage for:
- CCTV frame detections & bounding box telemetry
- Camera polygon coordinate configurations
- Hourly occupancy & demand snapshots for Layer 4 AI training
- Graceful fallback to local JSON document store if MongoDB is offline
=============================================================================
"""

import json
import time
import os
import logging
from typing import Dict, List, Any, Optional

logger = logging.getLogger(__name__)

# In-memory document storage fallback
_in_memory_docs: Dict[str, List[Dict[str, Any]]] = {
    "cctv_telemetry": [],
    "slot_polygons": [],
    "demand_history": [],
}

_mongo_client = None
_mongo_db = None
_mongo_checked = False

def get_mongo_database():
    global _mongo_client, _mongo_db, _mongo_checked
    if _mongo_checked:
        return _mongo_db

    _mongo_checked = True
    mongo_uri = os.environ.get("MONGODB_URI", "mongodb://localhost:27017")
    try:
        import pymongo
        client = pymongo.MongoClient(mongo_uri, serverSelectionTimeoutMS=500)
        client.server_info()  # Forces connection test
        _mongo_client = client
        _mongo_db = client["parkingo_telemetry"]
        logger.info(f"Connected to MongoDB telemetry store at {mongo_uri}")
    except Exception as e:
        logger.info(f"MongoDB not running locally (using fast in-memory document fallback): {e}")
        _mongo_db = None

    return _mongo_db


def log_cctv_telemetry(camera_id: int, num_vehicles: int, fps: float, active_tracks: int):
    """Log computer vision frame telemetry."""
    record = {
        "camera_id": camera_id,
        "num_vehicles": num_vehicles,
        "fps": fps,
        "active_tracks": active_tracks,
        "timestamp": time.time(),
        "datetime": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
    db = get_mongo_database()
    if db:
        try:
            db["cctv_telemetry"].insert_one(record)
            return
        except Exception:
            pass

    # Fallback in-memory
    coll = _in_memory_docs["cctv_telemetry"]
    if len(coll) >= 500:
        coll.pop(0)
    coll.append(record)


def log_demand_snapshot(parking_id: int, occupied_count: int, total_slots: int, price: float):
    """Log hourly occupancy snapshot for AI demand model training."""
    occupancy_pct = round((occupied_count / max(1, total_slots)) * 100, 1)
    record = {
        "parking_id": parking_id,
        "occupied_count": occupied_count,
        "total_slots": total_slots,
        "occupancy_pct": occupancy_pct,
        "hourly_price": price,
        "timestamp": time.time(),
        "hour_of_day": int(time.strftime("%H")),
        "day_of_week": int(time.strftime("%w")),
    }
    db = get_mongo_database()
    if db:
        try:
            db["demand_history"].insert_one(record)
            return
        except Exception:
            pass

    coll = _in_memory_docs["demand_history"]
    if len(coll) >= 500:
        coll.pop(0)
    coll.append(record)


def get_recent_telemetry(collection_name: str = "demand_history", limit: int = 50) -> List[Dict[str, Any]]:
    """Retrieve telemetry snapshots for dashboards or analytics."""
    db = get_mongo_database()
    if db:
        try:
            records = list(db[collection_name].find({}, {"_id": 0}).sort("timestamp", -1).limit(limit))
            return records
        except Exception:
            pass

    return _in_memory_docs.get(collection_name, [])[-limit:]
