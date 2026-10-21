# PARK-N-GO · 5-Layer Closed-Loop System Architecture
## Comprehensive Gap Analysis & Engineering Roadmap

**Document Reference:** `PARK-N-GO / ARCH-GAP-2026-v1.0`  
**Target Specification:** 02 · TECHNICAL — WHERE WE'RE HEADED (System architecture: the closed loop across five layers)  
**Evaluated Repository:** `SIH_SmartParking` (Django 5.1.3 + React 18 / Vite + SQLite)

---

## 1. Executive Architecture Scorecard

```mermaid
flowchart TD
    subgraph L1["Layer 1: AI Vision Engine (Edge & Cloud)"]
        A1["CCTV / Video Feed"] --> A2["Vehicle Detection (YOLOv8)"]
        A2 --> A3["Multi-Object Tracking (DeepSORT / ByteTrack)"]
        A3 --> A4["Privacy Filter (Face Blurring)"]
        A4 --> A5["ANPR + Type ID (EasyOCR / CNN)"]
        A5 --> A6["Live Occupancy Map"]
    end

    subgraph L2["Layer 2: API & Orchestration Layer (Docker + K8s)"]
        GW["API Gateway"]
        S_AUTH["Auth Service"]
        S_BOOK["Booking Service"]
        S_VIS["Vision Service"]
        S_PAY["Payment Service"]
        S_NOTIF["Notification Service"]
        GW --> S_AUTH & S_BOOK & S_VIS & S_PAY & S_NOTIF
    end

    subgraph L3["Layer 3: Backend Data & Messaging Layer"]
        MQ["Kafka / RabbitMQ (Event Queue)"]
        CACHE["Redis (High-Speed Cache)"]
        DB["MongoDB (System of Record)"]
    end

    subgraph L4["Layer 4: AI Optimisation & Decision Engine"]
        F1["Fraud Detection (Isolation Forest)"]
        F2["Usage Clustering (K-Means)"]
        F3["Recommendation (Collab Filtering)"]
        F4["Demand Forecasting (LSTM / Prophet)"]
        F5["Slot Allocation (Hungarian Algo)"]
        F6["Dynamic Pricing (RL Agent)"]
        F7["Route Guidance (Dijkstra / A*)"]
        F8["Wait-Time Estimate (M/M/1 Queue)"]
    end

    subgraph L5["Layer 5: Frontend & User Experience Layer"]
        U1["Client App (Web / Mobile)"]
        U2["User Login (JWT Auth)"]
        U3["Booking / Waitlist"]
        U4["Spot + Route Delivered"]
        U5["Payment + Loyalty Points"]
        U6["Notifications (Push / SMS)"]
    end

    %% Closed loop connections
    A6 -- "Occupancy Data Stream" --> MQ
    MQ --> CACHE
    L2 -- "Service Read / Write Calls" --> L3
    L3 -- "State Sync & Event Stream" --> L4
    L4 -- "Allocation, Route & Price" --> L5
    L5 -- "Feedback Loop (Checkout, Dwell Time, GPS)" --> L1
    L5 -.-> L4
```

### Readiness Summary

| Layer | Component Scope | Present in Codebase | Missing / Remaining | Completion |
|---|---|---|---|:---:|
| **Layer 1: AI Vision Engine** | CCTV Feed, YOLOv8, DeepSORT, Privacy Blurring, ANPR, Live Occupancy | Static image YOLO in `imageProcess.py` | RTSP streams, DeepSORT/ByteTrack, Face blur, EasyOCR ANPR, streaming stream | **25%** |
| **Layer 2: API & Orchestration** | API Gateway, Docker+K8s, 5 Microservices (Auth, Booking, Vision, Payment, Notification) | Monolithic Django app, standalone Dockerfiles | API Gateway, Microservice decomposition, K8s manifests, docker-compose | **20%** |
| **Layer 3: Data & Messaging** | Kafka / RabbitMQ, Redis Cache, MongoDB | SQLite (`db.sqlite3`), Postgres connection test | Message broker (Kafka/RabbitMQ), Redis caching, MongoDB telemetry store | **10%** |
| **Layer 4: AI Decision Engine** | 8 AI/ML algorithms (Fraud, Clustering, Collab Filter, LSTM, Hungarian, RL, A*, M/M/1) | None (Static pricing, manual assignment) | **All 8 algorithms missing** | **0%** |
| **Layer 5: Frontend & UX** | Web/Mobile, JWT Auth, Waitlist, Spot+Route Delivery, Payment+Loyalty, Push/SMS | React UI pages, Session-cookie auth, Mockup payment | JWT tokens, Waitlist queue, Turn-by-turn guidance, Gateway + Loyalty, Push/SMS | **40%** |

---

## 2. Layer-by-Layer Technical Audit & Gap Details

---

### Layer 1: AI Vision Engine (Edge & Cloud)

#### Target Specifications
1. **CCTV / Video Feed:** Continuous RTSP/HLS live video feed ingestion from parking cameras.
2. **Vehicle Detection (YOLOv8):** Real-time bounding box detection of cars, motorcycles, buses, and trucks.
3. **Multi-Object Tracking (DeepSORT / ByteTrack):** Assigning persistent tracking IDs across video frames to prevent double-counting and measure parking slot dwell duration.
4. **Privacy Filter (Face Blurring):** Real-time automated blurring/pixelation of pedestrians and human faces before saving frames or streaming to dashboards.
5. **Automatic Number Plate Recognition (ANPR + Type ID: EasyOCR / CNN):** Gate camera plate detection + OCR + vehicle body type classification.
6. **Live Occupancy Map:** Continuous stream of slot statuses (Occupied / Vacant / Reserved).

#### Existing in Codebase
- [imageProcess.py](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/backend/model/imageProcess.py): Runs `ultralytics.YOLO('model/yolov8s.pt')` on a single static JPEG (`ParkingLot.jpg`) and uses polygon intersection (`cv2.pointPolygonTest`) to calculate count.
- [marking.py](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/backend/model/marking.py): Desktop Tkinter canvas tool to manually click 4-point polygon spots on a photo.

#### Remaining Items to Implement
- [ ] **RTSP Streaming Pipeline:** Replace static image loading with a threaded or multiprocessing RTSP capture queue (`cv2.VideoCapture`) with buffer management to prevent frame lag.
- [ ] **ByteTrack / DeepSORT Integration:** Add tracking module (`supervision` or `deep-sort-realtime`) so moving vs. parked vehicles are distinguished.
- [ ] **Privacy Anonymizer:** Add OpenCV Haar Cascade or YOLOv8-face filter to apply Gaussian blur to all human detections:
  ```python
  # Face/Pedestrian Blurring Pipeline
  for box in face_boxes:
      x1, y1, x2, y2 = box
      roi = frame[y1:y2, x1:x2]
      frame[y1:y2, x1:x2] = cv2.GaussianBlur(roi, (51, 51), 30)
  ```
- [ ] **ANPR Module:** Install `easyocr` and implement plate cropping and character extraction at gate entries:
  ```python
  # ANPR Pipeline
  import easyocr
  reader = easyocr.Reader(['en'])
  results = reader.readtext(plate_crop)
  plate_number = results[0][1] if results else None
  ```
- [ ] **Live Occupancy Publisher:** Publish slot state transitions (`{"slot_id": "A12", "status": "OCCUPIED", "plate": "MH02AB1234", "timestamp": "..."}`) to the messaging layer.

---

### Layer 2: API & Orchestration Layer (Docker + Kubernetes)

#### Target Specifications
1. **API Gateway:** Central edge router providing authentication verification, SSL, rate-limiting, and microservice reverse proxy.
2. **Containerized Microservices:**
   - **Auth Service:** User registration, password hashing, JWT issue/refresh/verify.
   - **Booking Service:** Slot reservations, waitlist queue, check-in, check-out.
   - **Vision Service:** Edge/cloud container executing computer vision and publishing occupancy.
   - **Payment Service:** Payment transactions, invoice generation, refunds, loyalty point ledger.
   - **Notification Service:** Asynchronous worker sending SMS, Web Push, and email alerts.
3. **Orchestration:** Multi-container `docker-compose.yml` for local development and Kubernetes manifests for production deployment.

#### Existing in Codebase
- Monolithic Django project in [backend/backend/views.py](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/backend/backend/views.py) handling authentication, booking, and vision in one process.
- Single backend [Dockerfile](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/backend/Dockerfile) and frontend [Dockerfile](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/Dockerfile).

#### Remaining Items to Implement
- [ ] **Docker Compose Ecosystem:** Create root `docker-compose.yml` configuring:
  - `gateway` (NGINX / Kong)
  - `auth-service`
  - `booking-service`
  - `vision-service`
  - `payment-service`
  - `notification-service`
  - `redis`
  - `kafka` / `zookeeper` or `rabbitmq`
  - `mongodb` & `postgres`
- [ ] **Kubernetes Manifests (`/k8s`):**
  - `deployments/` with replica sets and resource quotas (CPU/Memory).
  - `services/` (ClusterIP for internal microservices, LoadBalancer/NodePort for Ingress).
  - `ingress.yaml` routing `/api/v1/auth/*` to Auth, `/api/v1/booking/*` to Booking, etc.
  - `configmaps/` & `secrets/` for database credentials and API keys.
- [ ] **API Gateway Configuration:** NGINX reverse proxy config handling CORS, SSL, and upstream microservice dispatching.

---

### Layer 3: Backend Data & Messaging Layer

#### Target Specifications
1. **Kafka / RabbitMQ (Event & Message Queue):** High-throughput distributed event streaming for decoupling producers (Vision, User actions) and consumers (Analytics, Notifications, Booking).
2. **Redis (High-Speed Cache):** In-memory data store for live spot availability, geospatial lookups, and session state.
3. **MongoDB (System of Record):** Document-oriented database for camera metadata, parking polygon definitions, real-time sensor telemetry, and dynamic pricing audit logs.

#### Existing in Codebase
- SQLite database (`db.sqlite3`) configured in [settings.py](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/backend/backend/settings.py#L88-L93).
- Basic script [testing.py](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/backend/testing.py) probing for PostgreSQL via `DATABASE_URL`.
- No Redis configuration or dependencies.
- No message queue or streaming setup.

#### Remaining Items to Implement
- [ ] **Message Broker Setup (Kafka / RabbitMQ):**
  - Define Event Topics:
    - `vision.occupancy-stream`: Live slot occupancy state updates.
    - `booking.events`: `CREATED`, `CHECKED_IN`, `CHECKED_OUT`, `CANCELLED`.
    - `payment.events`: `SUCCESS`, `FAILED`, `REFUNDED`.
    - `alerts.dispatch`: SMS and Push notification trigger payloads.
  - Integrate Python client (`pika` for RabbitMQ or `kafka-python` / `confluent-kafka`).
- [ ] **Redis Caching Layer:**
  - Install `redis` & `django-redis`.
  - Cache live slot occupancy in memory: `HSET parking:<parking_id>:slots <slot_num> <status>`.
  - Implement Redis Geospatial indexing (`GEOADD parking_locations <long> <lat> <parking_id>`) for instant distance queries instead of in-memory Python calculations (`geopy.distance.geodesic`).
- [ ] **MongoDB Telemetry Store:**
  - Connect via `pymongo` or `mongoengine`.
  - Collections to create:
    - `cctv_telemetry`: Raw frame processing logs, confidence scores, bounding boxes.
    - `slot_polygons`: Dynamic multi-camera coordinate mappings.
    - `demand_history`: Hourly occupancy logs used for training Layer 4 forecasting models.

---

### Layer 4: AI Optimisation & Decision Engine

*This layer is 100% missing in the current project. Each of the 8 algorithms listed in the architecture diagram must be engineered:*

```
┌────────────────────────────────────────────────────────────────────────┐
│               LAYER 4: 8 CORE AI / ML OPTIMISATION MODULES            │
├──────────────────────────┬─────────────────────────────────────────────┤
│ 1. Fraud Detection       │ Isolation Forest (Scikit-learn)             │
│ 2. Usage Clustering      │ K-Means Clustering                          │
│ 3. Recommendation        │ Collaborative Filtering (Matrix Factor)     │
│ 4. Demand Forecasting    │ LSTM / Prophet Time-Series                  │
│ 5. Slot Allocation       │ Hungarian Algorithm (Bipartite Matching)    │
│ 6. Dynamic Pricing       │ Reinforcement Learning (Q-learning / PPO)   │
│ 7. Route Guidance        │ Dijkstra / A* Indoor Pathfinding            │
│ 8. Wait-Time Estimate    │ M/M/1 Queuing Theory Model                  │
└──────────────────────────┴─────────────────────────────────────────────┘
```

#### Detailed Algorithm Specifications:

#### 1. Fraud Detection (`Isolation Forest`)
- **Objective:** Detect anomalous vehicle stays, ticket swapping, ghost vehicles, or rapid re-entry without payment.
- **Tech/Lib:** `sklearn.ensemble.IsolationForest`.
- **Features:** `[stay_duration, frequency_of_entry, payment_delay, vehicle_type_mismatch, camera_confidence]`.
- **Action:** Flags anomalous booking IDs for security gate review.

#### 2. Usage Clustering (`K-Means`)
- **Objective:** Segment parking spaces and users into operational clusters (e.g., Short-term commuters, Overnighters, Fleet delivery, EV chargers).
- **Tech/Lib:** `sklearn.cluster.KMeans`.
- **Output:** Automated assignment of parking lot zones to highest revenue use cases.

#### 3. Recommendation System (`Collaborative Filtering`)
- **Objective:** Personalized parking recommendations when a user searches for parking near a destination.
- **Tech/Lib:** Matrix Factorization (`Surprise` or PyTorch embedding dot-product).
- **Inputs:** User past booking history, distance tolerance, price sensitivity, and vehicle type.

#### 4. Demand Forecasting (`LSTM / Prophet`)
- **Objective:** Predict parking demand 1 to 48 hours into the future.
- **Tech/Lib:** `prophet` (Meta) or PyTorch `LSTM`.
- **Inputs:** Historical occupancy timestamps, day-of-week, holidays, weather conditions, local event schedules.
- **Output:** Predicted occupancy percentage per hour $\hat{y}_{t}$.

#### 5. Slot Allocation (`Hungarian Algorithm`)
- **Objective:** Optimally assign an incoming vehicle to an exact parking slot ID, minimizing overall driving distance, congestion, and walking distance to the lot exit.
- **Tech/Lib:** `scipy.optimize.linear_sum_assignment`.
- **Formulation:**
  $$\min \sum_{i} \sum_{j} C_{ij} X_{ij} \quad \text{where } C_{ij} = \text{cost}(\text{distance to spot } j + \text{walking distance to exit})$$

#### 6. Dynamic Pricing (`RL Pricing Agent`)
- **Objective:** Maximize revenue and prevent overcrowding by adjusting hourly rates in real time.
- **Tech/Lib:** Reinforcement Learning (Q-Learning or Gym/PPO agent).
- **State Space:** Current occupancy rate, predicted demand (from LSTM), time of day, competitor rates.
- **Reward Function:**
  $$R_t = \text{Revenue}_t - \alpha \cdot (\text{OvercapacityPenalty}) - \beta \cdot (\text{VacantSlotPenalty})$$

#### 7. Route Guidance (`Dijkstra / A*`)
- **Objective:** Compute turn-by-turn indoor graph path from gate entrance to the assigned slot.
- **Tech/Lib:** `networkx` or custom Python graph pathfinder.
- **Output:** Ordered list of waypoint coordinates `[(x0, y0), (x1, y1), ... (x_target, y_target)]` rendered on frontend canvas.

#### 8. Wait-Time Estimate (`M/M/1 Queuing Model`)
- **Objective:** Real-time wait estimation for drivers arriving at gates or on the waitlist.
- **Tech/Lib:** Queuing Theory mathematical formulation:
  $$W = \frac{1}{\mu - \lambda}, \quad W_q = \frac{\lambda}{\mu(\mu - \lambda)}$$
  Where $\lambda$ = Vehicle arrival rate (vehicles/hr), $\mu$ = Service/exit rate (vehicles/hr).

---

### Layer 5: Frontend & User Experience Layer

#### Target Specifications
1. **Client App (Web / Mobile):** Responsive web/mobile driver application.
2. **User Login (JWT Auth):** Token-based authentication (`Authorization: Bearer <token>`).
3. **Booking Request or Join Waitlist:** Seamless reservation form with intelligent waitlist queuing when lot is full.
4. **Spot + Route Delivered:** Visual delivery of the allocated slot number (e.g., `Slot #C-04`) and step-by-step route map on screen.
5. **Payment + Loyalty Points:** Payment processing with loyalty points accumulation and redemption.
6. **Notifications (Push / SMS):** Instant transactional alerts (booking confirmed, slot expiring in 15 mins, gate pass QR).

#### Existing in Codebase
- React Vite application in [frontend/src/](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/).
- Booking form in [BookingForm.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Pages/BookingForm.jsx).
- Payment mock UI in [Pay.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Pages/Pay.jsx).
- Ticket display with generic QR in [Ticket.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Pages/Ticket.jsx).
- Django cookie authentication (`request.user.is_authenticated`).

#### Remaining Items to Implement
- [ ] **Migrate to JWT Auth:**
  - Store `access_token` and `refresh_token` in memory / secure storage.
  - Attach `Authorization: Bearer <token>` to all Axios requests via Axios interceptors.
- [ ] **Smart Waitlist Mechanism:**
  - When `available_spots == 0`, replace the "Book Now" CTA with "Join Smart Waitlist".
  - Display queue position: *"You are #3 in queue — Estimated wait: 8 mins"* (calculated via Layer 4 M/M/1 model).
- [ ] **Spot + Route Canvas Delivery:**
  - Update [Ticket.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Pages/Ticket.jsx) and [Map.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Components/Map.jsx) to display:
    - Specific designated spot ID (`Spot B-12`).
    - Animated indoor navigation path from gate entry to spot using waypoints from Layer 4 ($A^*$).
- [ ] **Payment Gateway & Loyalty Points:**
  - Connect [Pay.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Pages/Pay.jsx) to real gateway (Razorpay / Stripe SDK).
  - Add loyalty rewards UI:
    - Total points earned balance (`⭐ 450 Points = ₹45 Discount`).
    - Checkbox: *"Redeem points on this booking"*.
- [ ] **Push & SMS Notification System:**
  - Add Service Worker for Web Push notifications (`Notification.requestPermission()`).
  - Integration with SMS provider API (Twilio / Fast2SMS).

---

## 3. The Closed-Loop Feedback Flow Architecture

The architectural uniqueness in the diagram is the **closed loop**:

```mermaid
sequenceDiagram
    autonumber
    actor Driver as Driver (Frontend)
    participant Vision as AI Vision Engine (Edge)
    participant MQ as Kafka / Redis (Data Layer)
    participant AI as AI Decision Engine
    participant Book as Booking Service

    Vision->>MQ: 1. Stream frame detections & slot status
    MQ->>AI: 2. Sync real-time occupancy state
    Driver->>Book: 3. Request booking near destination
    Book->>AI: 4. Request optimal price & slot assignment
    AI->>AI: 5. Execute Hungarian Matcher + RL Pricing + A* Route
    AI-->>Book: 6. Return (Slot ID, Dynamic Price, Route Path)
    Book-->>Driver: 7. Deliver Spot, Route & QR Ticket
    Note over Driver,Vision: Closed Loop Feedback Action
    Driver->>Vision: 8. Vehicle enters lot; ANPR reads plate
    Vision->>MQ: 9. Gate open event + Check-in timestamp verified
    Driver->>Vision: 10. Vehicle vacates slot; Sensor detects vacancy
    Vision->>MQ: 11. Dwell time & vacancy published
    MQ->>AI: 12. Retrain LSTM (demand) & update RL pricing weights
```

---

## 4. Phased Implementation Roadmap

### Phase 1: Modern Core & Authentication (Foundation)
- [ ] Migrate Django auth to JWT (`djangorestframework-simplejwt`).
- [ ] Create `docker-compose.yml` bundling Django backend, Vite frontend, Redis, and PostgreSQL.
- [ ] Replace SQLite with PostgreSQL for relational integrity.
- [ ] Configure Redis cache backend in Django settings.

### Phase 2: AI Vision Engine & Edge Pipelines
- [ ] Add RTSP/video capture worker in backend vision service.
- [ ] Integrate `ByteTrack` / `DeepSORT` for continuous vehicle tracking across frames.
- [ ] Implement face-blurring filter using OpenCV Gaussian blur on human detections.
- [ ] Integrate `EasyOCR` for license plate recognition at parking gates.
- [ ] Publish occupancy changes directly to Redis cache.

### Phase 3: AI Decision & Optimization Engine
- [ ] Create Python module `backend/ai_engine/`:
  - `allocation.py`: Hungarian algorithm for slot assignment.
  - `pathfinding.py`: $A^*$ routing from entrance to slot.
  - `pricing.py`: RL/Rule-based dynamic pricing engine.
  - `queuing.py`: M/M/1 wait-time calculation for waitlist.
  - `forecasting.py`: LSTM/Prophet occupancy predictor.
  - `fraud.py`: Isolation Forest anomaly detector.
- [ ] Expose new endpoints: `/api/v1/ai/allocate-slot`, `/api/v1/ai/dynamic-price`, `/api/v1/ai/route`.

### Phase 4: Frontend UX & Closed-Loop Integration
- [ ] Update frontend to store and supply JWT Bearer tokens.
- [ ] Implement Smart Waitlist UI on [BookingForm.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Pages/BookingForm.jsx).
- [ ] Render indoor navigation path overlay in [Ticket.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Pages/Ticket.jsx).
- [ ] Implement Loyalty Points balance and checkout redemption in [Pay.jsx](file:///c:/Users/Asus/Desktop/r_7th/SIH_SmartParking/frontend/src/Pages/Pay.jsx).
- [ ] Integrate Web Push API / SMS gateway for transactional notifications.
- [ ] Build Kubernetes manifests in `/k8s` for production readiness.
