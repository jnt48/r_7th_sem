"""
=============================================================================
PARK-N-GO — Layer 3: Event Bus & Distributed Messaging Architecture
=============================================================================
Dual-mode event bus:
  ► PRODUCTION: Connects to RabbitMQ via pika (AMQP 0-9-1)
  ► DEVELOPMENT: Falls back to in-process threading.Queue + worker thread

Event Topics / Routing Keys:
  vision.occupancy-stream  → Live slot status transitions
  booking.events           → CREATED, CHECKED_IN, CHECKED_OUT, CANCELLED
  payment.events           → SUCCESS, FAILED, REFUNDED
  alerts.dispatch          → Web Push / SMS notification triggers
=============================================================================
"""

import json
import logging
import threading
import queue
import time
import os
from typing import Callable, Dict, List, Any, Optional

logger = logging.getLogger(__name__)

# ── Standard Topics ──────────────────────────────────────────────────────────
TOPIC_VISION_OCCUPANCY = "vision.occupancy-stream"
TOPIC_BOOKING_EVENTS   = "booking.events"
TOPIC_PAYMENT_EVENTS   = "payment.events"
TOPIC_ALERTS_DISPATCH  = "alerts.dispatch"

ALL_TOPICS = [
    TOPIC_VISION_OCCUPANCY,
    TOPIC_BOOKING_EVENTS,
    TOPIC_PAYMENT_EVENTS,
    TOPIC_ALERTS_DISPATCH,
]

EXCHANGE_NAME = "parkingo.events"


# ─────────────────────────────────────────────────────────────────────────────
# RabbitMQ Backend
# ─────────────────────────────────────────────────────────────────────────────

class RabbitMQBackend:
    """
    Publishes events to a RabbitMQ topic exchange.
    Consumers are external (e.g., notification-worker, analytics-worker).
    """
    def __init__(self, url: str):
        self.url = url
        self._conn = None
        self._channel = None
        self._lock = threading.Lock()
        self._connected = False
        self._connect()

    def _connect(self):
        try:
            import pika
            params = pika.URLParameters(self.url)
            params.socket_timeout = 5
            self._conn = pika.BlockingConnection(params)
            self._channel = self._conn.channel()
            # Declare a durable topic exchange
            self._channel.exchange_declare(
                exchange=EXCHANGE_NAME,
                exchange_type="topic",
                durable=True,
            )
            # Declare durable queues for each topic
            for topic in ALL_TOPICS:
                q_name = topic.replace(".", "_")
                self._channel.queue_declare(queue=q_name, durable=True)
                self._channel.queue_bind(
                    exchange=EXCHANGE_NAME,
                    queue=q_name,
                    routing_key=topic,
                )
            self._connected = True
            logger.info(f"[EventBus] ✅ RabbitMQ connected: {self.url}")
        except Exception as e:
            self._connected = False
            logger.warning(f"[EventBus] RabbitMQ unavailable: {e}")

    def publish(self, topic: str, payload: Dict) -> bool:
        with self._lock:
            if not self._connected:
                self._connect()
            if not self._connected:
                return False
            try:
                import pika
                body = json.dumps(payload, default=str).encode()
                self._channel.basic_publish(
                    exchange=EXCHANGE_NAME,
                    routing_key=topic,
                    body=body,
                    properties=pika.BasicProperties(
                        delivery_mode=2,      # persistent message
                        content_type="application/json",
                    ),
                )
                return True
            except Exception as e:
                logger.warning(f"[EventBus] Publish failed, reconnecting: {e}")
                self._connected = False
                return False

    @property
    def is_connected(self) -> bool:
        return self._connected


# ─────────────────────────────────────────────────────────────────────────────
# In-Memory Backend (dev fallback)
# ─────────────────────────────────────────────────────────────────────────────

class InMemoryBackend:
    """
    Thread-safe in-process event bus for local development.
    Routes events to registered Python callbacks (not cross-process).
    """
    def __init__(self):
        self._event_queue: queue.Queue = queue.Queue(maxsize=10_000)
        self._subscribers: Dict[str, List[Callable]] = {t: [] for t in ALL_TOPICS}
        self._history: List[Dict] = []
        self._running = True
        self._worker = threading.Thread(target=self._loop, daemon=True)
        self._worker.start()
        logger.info("[EventBus] In-memory event bus started (dev mode)")

    def subscribe(self, topic: str, handler: Callable):
        if topic not in self._subscribers:
            self._subscribers[topic] = []
        if handler not in self._subscribers[topic]:
            self._subscribers[topic].append(handler)

    def publish(self, topic: str, payload: Dict) -> bool:
        event = {"topic": topic, "payload": payload, "ts": time.time()}
        try:
            self._event_queue.put_nowait(event)
            self._history.append(event)
            if len(self._history) > 500:
                self._history = self._history[-500:]
            return True
        except queue.Full:
            logger.warning(f"[EventBus] In-memory queue full, dropped: {topic}")
            return False

    def get_history(self, topic: Optional[str] = None, limit: int = 50) -> List[Dict]:
        events = self._history if not topic else [e for e in self._history if e["topic"] == topic]
        return events[-limit:]

    def _loop(self):
        while self._running:
            try:
                event = self._event_queue.get(timeout=1.0)
                for handler in self._subscribers.get(event["topic"], []):
                    try:
                        handler(event["payload"])
                    except Exception as e:
                        logger.error(f"[EventBus] Handler error on {event['topic']}: {e}")
                self._event_queue.task_done()
            except queue.Empty:
                continue

    @property
    def is_connected(self) -> bool:
        return True


# ─────────────────────────────────────────────────────────────────────────────
# EventBus Facade — auto-selects backend
# ─────────────────────────────────────────────────────────────────────────────

class EventBus:
    """
    Singleton event bus facade. Tries RabbitMQ first, falls back to in-memory.
    Always keeps in-memory backend for local subscribers (e.g., notification
    dispatch that needs to run in same process).
    """
    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._init()
            return cls._instance

    def _init(self):
        self._mem_backend = InMemoryBackend()
        self._mq_backend: Optional[RabbitMQBackend] = None

        rabbitmq_url = os.environ.get("RABBITMQ_URL", "")
        if rabbitmq_url:
            try:
                self._mq_backend = RabbitMQBackend(rabbitmq_url)
            except Exception as e:
                logger.warning(f"[EventBus] RabbitMQ init failed: {e}")

        # Register built-in handlers
        self._mem_backend.subscribe(TOPIC_BOOKING_EVENTS, self._on_booking_event)
        self._mem_backend.subscribe(TOPIC_PAYMENT_EVENTS, self._on_payment_event)
        self._mem_backend.subscribe(TOPIC_VISION_OCCUPANCY, self._on_occupancy_event)

    # ── Public API ────────────────────────────────────────────────────────────

    def subscribe(self, topic: str, handler: Callable):
        """Register a local in-process handler for a topic."""
        self._mem_backend.subscribe(topic, handler)

    def publish(self, topic: str, payload: Dict[str, Any]):
        """Publish to RabbitMQ (if available) AND in-memory bus."""
        if self._mq_backend and self._mq_backend.is_connected:
            self._mq_backend.publish(topic, payload)
        self._mem_backend.publish(topic, payload)

    def get_recent_events(self, topic: Optional[str] = None, limit: int = 20) -> List[Dict]:
        return self._mem_backend.get_history(topic=topic, limit=limit)

    @property
    def rabbitmq_connected(self) -> bool:
        return bool(self._mq_backend and self._mq_backend.is_connected)

    # ── Built-in Handlers ────────────────────────────────────────────────────

    def _on_booking_event(self, payload: Dict):
        """
        Handle booking state changes: create in-app notifications,
        trigger push dispatch.
        """
        try:
            from backend.models import Users, InAppNotification
            event_type = payload.get("type", "")
            user_id    = payload.get("user_id")
            slot_id    = payload.get("slot_id", "")
            parking    = payload.get("parking_name", "your parking")

            if not user_id:
                return

            titles = {
                "CREATED":    ("✅ Booking Confirmed!", f"Slot {slot_id} at {parking} is reserved for you."),
                "CHECKED_IN": ("🚗 Checked In!", f"Welcome! Slot {slot_id} — enjoy your parking."),
                "CHECKED_OUT":("🏁 Checked Out!", f"You've checked out from {parking}. Points earned!"),
                "CANCELLED":  ("❌ Booking Cancelled", f"Your booking at {parking} was cancelled."),
            }
            if event_type in titles:
                title, body = titles[event_type]
                user = Users.objects.filter(id=user_id).first()
                if user:
                    InAppNotification.objects.create(
                        user=user, notif_type="booking",
                        title=title, body=body, link="/ticket"
                    )
                    # Also trigger push dispatch
                    self.publish(TOPIC_ALERTS_DISPATCH, {
                        "user_id": user_id, "title": title, "body": body
                    })
        except Exception as e:
            logger.error(f"[EventBus] _on_booking_event error: {e}")

    def _on_payment_event(self, payload: Dict):
        """Handle payment success/failure → notify user."""
        try:
            from backend.models import Users, InAppNotification
            event_type = payload.get("type", "")
            user_id    = payload.get("user_id")
            amount     = payload.get("amount", 0)

            if not user_id:
                return

            titles = {
                "SUCCESS":  ("💳 Payment Successful!", f"₹{amount} paid. Loyalty points credited!"),
                "FAILED":   ("⚠️ Payment Failed", "Please retry your payment."),
                "REFUNDED": ("💸 Refund Processed", f"₹{amount} will be returned in 3–5 business days."),
            }
            if event_type in titles:
                title, body = titles[event_type]
                user = Users.objects.filter(id=user_id).first()
                if user:
                    InAppNotification.objects.create(
                        user=user, notif_type="payment",
                        title=title, body=body, link="/loyalty"
                    )
        except Exception as e:
            logger.error(f"[EventBus] _on_payment_event error: {e}")

    def _on_occupancy_event(self, payload: Dict):
        """Log occupancy transitions for analytics."""
        status   = payload.get("status", "")
        slot_idx = payload.get("slot_idx")
        cam_id   = payload.get("camera_id")
        if status and slot_idx is not None:
            logger.debug(f"[Vision] Camera {cam_id} Slot {slot_idx} → {status}")


# Global singleton
event_bus = EventBus()
