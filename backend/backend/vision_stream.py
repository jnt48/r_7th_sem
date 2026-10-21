"""
=============================================================================
PARK-N-GO — Layer 1: RTSP Live Video Capture & AI Vision Pipeline
=============================================================================
Replaces the static JPEG detection with a threaded, buffered RTSP/HLS capture
pipeline. Features:
  - Threaded cv2.VideoCapture with frame queue (no lag/stale frames)
  - YOLOv8 vehicle detection per frame
  - ByteTrack-style multi-object tracking (centroid tracker fallback)
  - Privacy Anonymizer: Gaussian blur on all human/pedestrian detections
  - Live occupancy publishing to Redis + EventBus
  - ANPR trigger at gate-entry cameras
  - Graceful reconnection on stream drop
=============================================================================
"""

import cv2
import threading
import queue
import time
import logging
import math
import os
import ast
import numpy as np
from datetime import datetime
from typing import Dict, List, Optional, Tuple, Any
from django.conf import settings

logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────────────────────────────────────
# CENTROID TRACKER  (ByteTrack-style persistent ID assignment without heavy deps)
# ─────────────────────────────────────────────────────────────────────────────

class CentroidTracker:
    """
    Lightweight multi-object tracker using centroid distance IoU.
    Assigns persistent track IDs across frames to prevent double-counting
    and enable dwell-time measurement.
    """
    def __init__(self, max_disappeared: int = 30, max_distance: float = 80.0):
        self.next_id = 0
        self.objects: Dict[int, np.ndarray] = {}      # id -> centroid
        self.disappeared: Dict[int, int] = {}          # id -> frames_missing
        self.first_seen: Dict[int, float] = {}         # id -> timestamp
        self.max_disappeared = max_disappeared
        self.max_distance = max_distance

    def register(self, centroid: np.ndarray) -> int:
        tid = self.next_id
        self.objects[tid] = centroid
        self.disappeared[tid] = 0
        self.first_seen[tid] = time.time()
        self.next_id += 1
        return tid

    def deregister(self, tid: int):
        del self.objects[tid]
        del self.disappeared[tid]
        if tid in self.first_seen:
            del self.first_seen[tid]

    def dwell_seconds(self, tid: int) -> float:
        if tid in self.first_seen:
            return round(time.time() - self.first_seen[tid], 1)
        return 0.0

    def update(self, detections: List[Tuple[int, int, int, int]]) -> Dict[int, np.ndarray]:
        """
        detections: list of (x1, y1, x2, y2) bounding boxes
        returns: dict {track_id: centroid_array}
        """
        if not detections:
            for tid in list(self.disappeared.keys()):
                self.disappeared[tid] += 1
                if self.disappeared[tid] > self.max_disappeared:
                    self.deregister(tid)
            return self.objects

        input_centroids = np.array([
            [(x1 + x2) // 2, (y1 + y2) // 2]
            for x1, y1, x2, y2 in detections
        ], dtype=float)

        if not self.objects:
            for c in input_centroids:
                self.register(c)
            return self.objects

        # Match existing tracks to new detections via minimum distance
        obj_ids = list(self.objects.keys())
        obj_centroids = np.array(list(self.objects.values()), dtype=float)

        # Compute distance matrix
        D = np.linalg.norm(obj_centroids[:, None] - input_centroids[None, :], axis=2)

        # Greedy assignment: smallest distance first
        rows = D.min(axis=1).argsort()
        cols = D.argmin(axis=1)[rows]

        used_rows, used_cols = set(), set()
        for r, c in zip(rows, cols):
            if r in used_rows or c in used_cols:
                continue
            if D[r, c] > self.max_distance:
                continue
            tid = obj_ids[r]
            self.objects[tid] = input_centroids[c]
            self.disappeared[tid] = 0
            used_rows.add(r)
            used_cols.add(c)

        unused_rows = set(range(len(obj_ids))) - used_rows
        unused_cols = set(range(len(input_centroids))) - used_cols

        for r in unused_rows:
            tid = obj_ids[r]
            self.disappeared[tid] += 1
            if self.disappeared[tid] > self.max_disappeared:
                self.deregister(tid)

        for c in unused_cols:
            self.register(input_centroids[c])

        return self.objects


def load_default_polygons() -> List[List]:
    try:
        candidate_paths = [
            os.path.join(getattr(settings, 'BASE_DIR', ''), 'model', 'sample.txt'),
            os.path.abspath('model/sample.txt'),
            os.path.join(getattr(settings, 'BASE_DIR', ''), 'backend', 'model', 'sample.txt'),
        ]
        for p in candidate_paths:
            if os.path.exists(p):
                with open(p, 'r') as f:
                    content = f.read().strip()
                    if content:
                        return ast.literal_eval(content)
    except Exception as e:
        logger.warning(f"Could not load default polygons from sample.txt: {e}")
    return []


# ─────────────────────────────────────────────────────────────────────────────
# FRAME BUFFER — threaded cv2.VideoCapture with queue
# ─────────────────────────────────────────────────────────────────────────────

class RTSPFrameBuffer:
    """
    Runs a background thread that continuously reads from an RTSP/file source
    and puts the latest frame into a queue. The main thread only consumes the
    most recent frame (no stale frame accumulation).
    """
    def __init__(self, source: str, buffer_size: int = 2, reconnect_delay: float = 5.0):
        self.source = source
        self.buffer_size = buffer_size
        self.reconnect_delay = reconnect_delay
        self._q: queue.Queue = queue.Queue(maxsize=buffer_size)
        self._stop_evt = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self.is_connected = False
        self.fps = 0.0
        self.frame_count = 0

    def start(self):
        self._stop_evt.clear()
        self._thread = threading.Thread(target=self._capture_loop, daemon=True)
        self._thread.start()
        logger.info(f"[RTSP] Buffer started for: {self.source}")
        return self

    def stop(self):
        self._stop_evt.set()
        if self._thread:
            self._thread.join(timeout=5)

    def read(self) -> Optional[np.ndarray]:
        try:
            return self._q.get_nowait()
        except queue.Empty:
            return None

    def _capture_loop(self):
        source_str = str(self.source)
        is_image = False
        resolved_source = source_str

        # Check if source is a static image file (.jpg, .jpeg, .png, .bmp)
        if any(source_str.lower().endswith(ext) for ext in ['.jpg', '.jpeg', '.png', '.bmp']):
            is_image = True
            if not os.path.isabs(source_str):
                cands = [
                    os.path.join(getattr(settings, 'BASE_DIR', ''), source_str),
                    os.path.abspath(source_str),
                    os.path.join(getattr(settings, 'BASE_DIR', ''), 'backend', source_str),
                    os.path.join(getattr(settings, 'BASE_DIR', ''), 'model', 'ParkingLot.jpg'),
                ]
                for c in cands:
                    if os.path.exists(c):
                        resolved_source = c
                        break

        if is_image:
            logger.info(f"[RTSP] Static image source detected: {resolved_source}")
            cached_img = cv2.imread(resolved_source)
            if cached_img is None:
                logger.error(f"[RTSP] Could not read image: {resolved_source}")
                self.is_connected = False
            else:
                self.is_connected = True
                t0 = time.time()
                local_count = 0
                logger.info(f"[RTSP] Stream connected (image loop mode): {resolved_source}")
                while not self._stop_evt.is_set():
                    local_count += 1
                    self.frame_count += 1
                    elapsed = time.time() - t0
                    if elapsed > 0:
                        self.fps = round(local_count / elapsed, 1)

                    while not self._q.empty():
                        try:
                            self._q.get_nowait()
                        except queue.Empty:
                            break
                    try:
                        self._q.put_nowait(cached_img.copy())
                    except queue.Full:
                        pass
                    time.sleep(0.066)
                return

        # Continuous video stream (RTSP, webcam, or video file)
        while not self._stop_evt.is_set():
            cap = cv2.VideoCapture(self.source)
            if not cap.isOpened():
                logger.warning(f"[RTSP] Cannot open stream: {self.source} - retrying in {self.reconnect_delay}s")
                self.is_connected = False
                time.sleep(self.reconnect_delay)
                continue

            self.is_connected = True
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)  # Minimize internal buffer to reduce latency
            t0 = time.time()
            local_count = 0

            logger.info(f"[RTSP] Stream connected: {self.source}")

            while not self._stop_evt.is_set():
                ret, frame = cap.read()
                if not ret:
                    if not str(self.source).startswith(('rtsp://', 'http://', 'https://')):
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        ret, frame = cap.read()
                    if not ret:
                        logger.warning(f"[RTSP] Stream dropped: {self.source}")
                        break

                local_count += 1
                self.frame_count += 1
                elapsed = time.time() - t0
                if elapsed > 0:
                    self.fps = round(local_count / elapsed, 1)

                # Drain the queue and push fresh frame
                while not self._q.empty():
                    try:
                        self._q.get_nowait()
                    except queue.Empty:
                        break
                try:
                    self._q.put_nowait(frame)
                except queue.Full:
                    pass

            cap.release()
            self.is_connected = False
            if not self._stop_evt.is_set():
                logger.info(f"[RTSP] Reconnecting in {self.reconnect_delay}s...")
                time.sleep(self.reconnect_delay)


# ─────────────────────────────────────────────────────────────────────────────
# PRIVACY ANONYMIZER — Gaussian blur on human detections
# ─────────────────────────────────────────────────────────────────────────────

class PrivacyAnonymizer:
    """
    Detects humans / faces and applies Gaussian blur (GDPR-compliant privacy
    filter) before frames are streamed to dashboards or stored.
    Uses YOLO person class (class_id=0) from the vehicle detection pass,
    plus an optional Haar Cascade face detector for higher precision.
    """
    def __init__(self, use_haar: bool = True):
        self.use_haar = use_haar
        self._face_cascade = None
        if use_haar:
            self._load_haar()

    def _load_haar(self):
        try:
            cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
            self._face_cascade = cv2.CascadeClassifier(cascade_path)
            if self._face_cascade.empty():
                logger.warning("[Privacy] Haar cascade failed to load — using person-box blur only")
                self._face_cascade = None
        except Exception as e:
            logger.warning(f"[Privacy] Could not load Haar cascade: {e}")

    def blur_persons(self, frame: np.ndarray, person_boxes: List[Tuple]) -> np.ndarray:
        """
        Blur all detected person bounding boxes.
        person_boxes: list of (x1, y1, x2, y2)
        """
        for (x1, y1, x2, y2) in person_boxes:
            x1, y1 = max(0, x1), max(0, y1)
            x2, y2 = min(frame.shape[1], x2), min(frame.shape[0], y2)
            if x2 > x1 and y2 > y1:
                roi = frame[y1:y2, x1:x2]
                # Strong blur: kernel (51,51), sigma=30
                frame[y1:y2, x1:x2] = cv2.GaussianBlur(roi, (51, 51), 30)

        # Additional face-level blur
        if self._face_cascade is not None:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = self._face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5)
            for (fx, fy, fw, fh) in faces:
                roi = frame[fy:fy+fh, fx:fx+fw]
                frame[fy:fy+fh, fx:fx+fw] = cv2.GaussianBlur(roi, (51, 51), 30)

        return frame


# ─────────────────────────────────────────────────────────────────────────────
# YOLO VEHICLE DETECTOR
# ─────────────────────────────────────────────────────────────────────────────

VEHICLE_CLASS_IDS = {2, 3, 5, 7}   # COCO: car=2, motorcycle=3, bus=5, truck=7
PERSON_CLASS_ID   = 0               # COCO person

class VehicleDetector:
    """
    YOLOv8 wrapper that returns vehicle detections and person detections
    separately (for privacy filtering).
    """
    def __init__(self, model_path: str = "model/yolov8s.pt", conf: float = 0.4):
        self._model = None
        self.model_path = model_path
        self.conf = conf
        if not os.path.isabs(self.model_path):
            base_dir = getattr(settings, 'BASE_DIR', '')
            cands = [
                os.path.join(base_dir, self.model_path),
                os.path.abspath(self.model_path),
                os.path.join(base_dir, 'backend', self.model_path),
            ]
            for c in cands:
                if os.path.exists(c):
                    self.model_path = c
                    break
        self._load_model()

    def _load_model(self):
        try:
            from ultralytics import YOLO
            self._model = YOLO(self.model_path)
            logger.info(f"[Detector] YOLOv8 loaded from {self.model_path}")
        except Exception as e:
            logger.error(f"[Detector] Failed to load YOLO: {e}")

    def detect(self, frame: np.ndarray) -> Tuple[List, List]:
        """
        Returns:
          vehicle_boxes: [(x1,y1,x2,y2,class_id,conf), ...]
          person_boxes:  [(x1,y1,x2,y2), ...]
        """
        if self._model is None:
            return [], []
        try:
            results = self._model(frame, conf=self.conf, verbose=False)
            vehicles, persons = [], []
            for r in results:
                for box in r.boxes:
                    cls_id = int(box.cls[0])
                    conf   = float(box.conf[0])
                    x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
                    if cls_id in VEHICLE_CLASS_IDS:
                        vehicles.append((x1, y1, x2, y2, cls_id, conf))
                    elif cls_id == PERSON_CLASS_ID:
                        persons.append((x1, y1, x2, y2))
            return vehicles, persons
        except Exception as e:
            logger.error(f"[Detector] Detection error: {e}")
            return [], []


# ─────────────────────────────────────────────────────────────────────────────
# POLYGON OCCUPANCY CHECKER
# ─────────────────────────────────────────────────────────────────────────────

def _centroid(box: Tuple) -> Tuple[float, float]:
    x1, y1, x2, y2 = box[:4]
    return ((x1 + x2) / 2, (y1 + y2) / 2)


def check_slot_occupancy(
    vehicle_boxes: List,
    slot_polygons: List[List],
) -> List[Dict]:
    """
    For each slot polygon, test if any vehicle centroid falls inside it.

    slot_polygons: list of polygons, each polygon = [[x,y], [x,y], [x,y], [x,y]]
    Returns: list of {"slot_idx": int, "occupied": bool, "vehicle_class": int or None}
    """
    results = []
    for idx, poly in enumerate(slot_polygons):
        poly_np = np.array(poly, dtype=np.float32)
        occupied = False
        v_class = None
        for box in vehicle_boxes:
            cx, cy = _centroid(box)
            dist = cv2.pointPolygonTest(poly_np, (cx, cy), measureDist=False)
            if dist >= 0:
                occupied = True
                v_class = box[4] if len(box) > 4 else None
                break
        results.append({
            "slot_idx": idx,
            "occupied": occupied,
            "vehicle_class": v_class,
        })
    return results


# ─────────────────────────────────────────────────────────────────────────────
# VISION STREAM WORKER — main pipeline orchestrator
# ─────────────────────────────────────────────────────────────────────────────

class VisionStreamWorker:
    """
    Orchestrates the full Layer 1 pipeline for one camera:
      Frame capture → YOLO detection → Privacy blur → Centroid tracking →
      Slot occupancy → Redis publish → EventBus publish → Telemetry log →
      Annotated JPEG generation
    """
    def __init__(self, camera_id: int, source: str, slot_polygons: List,
                 parking_id: int, frame_interval: float = 0.5):
        self.camera_id    = camera_id
        self.source       = source
        self.parking_id   = parking_id
        self.frame_interval = frame_interval

        if not slot_polygons:
            self.slot_polygons = load_default_polygons()
        else:
            self.slot_polygons = slot_polygons

        self.buffer    = RTSPFrameBuffer(source)
        self.detector  = VehicleDetector()
        self.tracker   = CentroidTracker()
        self.anonymizer = PrivacyAnonymizer()

        self._stop_evt = threading.Event()
        self._thread: Optional[threading.Thread] = None

        # Telemetry state
        self.last_occupancy: Dict[int, bool] = {}
        self.occupied_count = 0
        self.total_slots    = len(self.slot_polygons)
        self.active_tracks  = 0
        self.last_frame_time = 0.0
        self.last_jpeg: Optional[bytes] = None

    def start(self):
        self.buffer.start()
        self._stop_evt.clear()
        self._thread = threading.Thread(target=self._process_loop, daemon=True)
        self._thread.start()
        logger.info(f"[Vision] Worker started for Camera {self.camera_id} -> {self.source}")

    def stop(self):
        self._stop_evt.set()
        self.buffer.stop()
        if self._thread:
            self._thread.join(timeout=10)

    def get_jpeg(self) -> Optional[bytes]:
        return self.last_jpeg

    def get_status(self) -> Dict[str, Any]:
        return {
            "camera_id": self.camera_id,
            "source": self.source,
            "connected": self.buffer.is_connected,
            "fps": self.buffer.fps,
            "occupied_slots": self.occupied_count,
            "total_slots": self.total_slots,
            "free_slots": max(0, self.total_slots - self.occupied_count),
            "active_tracks": self.active_tracks,
            "last_processed": datetime.fromtimestamp(self.last_frame_time).isoformat()
                              if self.last_frame_time > 0 else None,
        }

    def _process_loop(self):
        from backend.cache_service import set_parking_occupancy
        from backend.event_bus import event_bus, TOPIC_VISION_OCCUPANCY, TOPIC_ALERTS_DISPATCH
        from backend.telemetry_service import log_cctv_telemetry

        while not self._stop_evt.is_set():
            frame = self.buffer.read()
            if frame is None:
                time.sleep(0.05)
                continue

            # Throttle processing to frame_interval
            now = time.time()
            if now - self.last_frame_time < self.frame_interval:
                time.sleep(0.01)
                continue
            self.last_frame_time = now

            try:
                # ── 1. Detect vehicles + persons ──────────────────────────
                vehicle_boxes, person_boxes = self.detector.detect(frame)

                # ── 2. Privacy anonymization (blur persons/faces) ──────────
                if person_boxes:
                    frame = self.anonymizer.blur_persons(frame, person_boxes)

                # ── 3. Centroid tracking ───────────────────────────────────
                track_inputs = [b[:4] for b in vehicle_boxes]
                tracks = self.tracker.update(track_inputs)
                self.active_tracks = len(tracks)

                # ── 4. Slot occupancy check ────────────────────────────────
                slot_results = check_slot_occupancy(vehicle_boxes, self.slot_polygons)
                self.occupied_count = sum(1 for s in slot_results if s["occupied"])
                free_count = max(0, self.total_slots - self.occupied_count)

                # ── 5. Publish slot state transitions ──────────────────────
                for slot in slot_results:
                    idx  = slot["slot_idx"]
                    occ  = slot["occupied"]
                    prev = self.last_occupancy.get(idx)
                    if prev != occ:  # Only publish on state change
                        self.last_occupancy[idx] = occ
                        event_bus.publish(TOPIC_VISION_OCCUPANCY, {
                            "camera_id": self.camera_id,
                            "parking_id": self.parking_id,
                            "slot_idx": idx,
                            "status": "OCCUPIED" if occ else "VACANT",
                            "vehicle_class": slot.get("vehicle_class"),
                            "timestamp": datetime.utcnow().isoformat(),
                        })

                # ── 6. Update Redis occupancy cache ───────────────────────
                set_parking_occupancy(
                    parking_id=self.parking_id,
                    car_spots=free_count,
                    bike_spots=0,       # extend for bike-specific cameras
                    total_car=self.total_slots,
                    total_bike=0,
                )

                # ── 6b. Proactive Remaining Slot Alert Trigger ─────────────
                if free_count <= 5 and not getattr(self, '_low_slot_alerted', False):
                    self._low_slot_alerted = True
                    event_bus.publish(TOPIC_ALERTS_DISPATCH, {
                        "alert_type": "LOW_SLOT_WARNING",
                        "parking_id": self.parking_id,
                        "remaining_spots": free_count,
                        "total_slots": self.total_slots,
                        "message": f"🚨 Urgent Alert: Only {free_count} car slots remaining at Facility #{self.parking_id}!",
                        "timestamp": datetime.utcnow().isoformat(),
                    })
                    logger.warning(f"[Alert] Remaining slot threshold triggered: {free_count} spots left at Parking {self.parking_id}")
                elif free_count > 5:
                    self._low_slot_alerted = False

                # ── 7. Log CCTV telemetry ──────────────────────────────────
                log_cctv_telemetry(
                    camera_id=self.camera_id,
                    num_vehicles=len(vehicle_boxes),
                    fps=self.buffer.fps,
                    active_tracks=self.active_tracks,
                )

                # ── 8. Draw Annotations & Render HUD for Preview ────────────
                vis = frame.copy()

                # Draw parking slot polygons
                for slot in slot_results:
                    idx = slot["slot_idx"]
                    occ = slot["occupied"]
                    if idx < len(self.slot_polygons):
                        poly = np.array(self.slot_polygons[idx], dtype=np.int32)
                        # Red for occupied (0, 0, 255), Green for vacant (0, 255, 0) in BGR
                        color = (0, 0, 240) if occ else (0, 230, 40)
                        cv2.polylines(vis, [poly], isClosed=True, color=color, thickness=2)
                        pt = self.slot_polygons[idx][0]
                        cv2.putText(vis, f"S{idx+1}", (int(pt[0]), int(pt[1]) - 4),
                                    cv2.FONT_HERSHEY_SIMPLEX, 0.42, color, 1, cv2.LINE_AA)

                # Draw vehicle bounding boxes
                for box in vehicle_boxes:
                    x1, y1, x2, y2, cls_id, conf = box
                    cv2.rectangle(vis, (x1, y1), (x2, y2), (255, 215, 0), 2)  # Cyan/Gold in BGR
                    label = f"Car {int(conf * 100)}%"
                    cv2.putText(vis, label, (x1, max(14, y1 - 5)),
                                cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 215, 0), 1, cv2.LINE_AA)

                # CCTV Top HUD Banner
                h, w = vis.shape[:2]
                overlay = vis.copy()
                cv2.rectangle(overlay, (0, 0), (w, 36), (10, 10, 20), -1)
                cv2.addWeighted(overlay, 0.75, vis, 0.25, 0, vis)

                # Green Live dot
                cv2.circle(vis, (16, 18), 5, (0, 255, 0), -1)
                hud_text = f"CAM #{self.camera_id} ENTRANCE | LIVE | FPS: {self.buffer.fps:.1f} | OCCUPIED: {self.occupied_count}/{self.total_slots} | TRACKS: {self.active_tracks}"
                cv2.putText(vis, hud_text, (30, 23), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (255, 255, 255), 1, cv2.LINE_AA)

                # Encode to JPEG
                ret, buf = cv2.imencode('.jpg', vis, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
                if ret:
                    self.last_jpeg = buf.tobytes()

            except Exception as e:
                logger.error(f"[Vision] Processing error on Camera {self.camera_id}: {e}")
                time.sleep(1)


# ─────────────────────────────────────────────────────────────────────────────
# GLOBAL STREAM MANAGER — manages all active camera workers
# ─────────────────────────────────────────────────────────────────────────────

class StreamManager:
    """Singleton that manages all active VisionStreamWorkers."""
    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._workers: Dict[int, VisionStreamWorker] = {}
        return cls._instance

    def start_stream(self, camera_id: int, source: str,
                     slot_polygons: List, parking_id: int,
                     frame_interval: float = 0.5) -> bool:
        if camera_id in self._workers:
            logger.info(f"[StreamMgr] Camera {camera_id} already running")
            return True
        worker = VisionStreamWorker(camera_id, source, slot_polygons, parking_id, frame_interval)
        worker.start()
        self._workers[camera_id] = worker
        logger.info(f"[StreamMgr] Started camera {camera_id}")
        return True

    def stop_stream(self, camera_id: int):
        worker = self._workers.pop(camera_id, None)
        if worker:
            worker.stop()
            logger.info(f"[StreamMgr] Stopped camera {camera_id}")

    def stop_all(self):
        for cid in list(self._workers.keys()):
            self.stop_stream(cid)

    def get_status(self) -> List[Dict]:
        return [w.get_status() for w in self._workers.values()]

    def get_camera_status(self, camera_id: int) -> Optional[Dict]:
        worker = self._workers.get(camera_id)
        return worker.get_status() if worker else None

    def get_camera_jpeg(self, camera_id: int) -> Optional[bytes]:
        worker = self._workers.get(camera_id)
        if worker:
            return worker.get_jpeg()
        return None

    @property
    def active_count(self) -> int:
        return len(self._workers)


# Global singleton
stream_manager = StreamManager()
