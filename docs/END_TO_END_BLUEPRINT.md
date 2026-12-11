# SmartCity Accra — End-to-End Solution & App Blueprint

**From IoT Sensors to Citizen & City Apps: Solving Waste, Power, and Traffic in Accra**

> **See also:** [MICROFRONTEND_RBAC_ARCHITECTURE.md](./MICROFRONTEND_RBAC_ARCHITECTURE.md) for the Webpack 5 Module Federation Shell + 5 Remote Micro-Frontends specification, product naming (**AccraPulse**, **BorlaPass**, **BorlaFleet**, **BorlaOps**, **VoltWatch**, **LanePulse**, **AccraLife**), and the complete 7-role RBAC & per-login view matrix.

---

## The Complete Pipeline (Step by Step)

### Step 1: Multi-Domain IoT Sensors Capture Live City Conditions (Edge Layer)
Simulated IoT devices deployed across six Accra pilot zones (**East Legon, Makola, Madina, Osu, Circle, and Airport**) continuously stream structured telemetry for all three urban problems:

* **Waste (Smart Bins):** Ultrasonic fill-level sensors (`0–100%`), GPS coordinates, battery level, and zone IDs inside residential and commercial bins.
* **Power (Smart Feeder Meters):** Feeder load (`kW`), bus voltage (`V`), amperage (`A`), and substation/district tags.
* **Traffic (Intersection Sensors):** Vehicle volume, queue length, and average corridor speed (`km/h`) at major Accra intersections.
* **Offline-Resilient Edge Buffering:** Designed for African telecom realities—when mobile data drops, the edge gateway (`analytics/generator/live_simulator.py`) buffers telemetry locally to disk (JSONL queue) and automatically flushes every packet in order once connectivity returns.
* **Verified Data Realism:** Every generated dataset (`--seed 42`, scalable from `sample` → `medium` 300K rows → `large` 3.5M rows) passes automated statistical validation (`analytics/validation/validate_realism.py`): realistic speed–volume drop (`r = -0.829`), voltage–load sag (`r = -0.618`), and Makola feeder load variance (`6.30`) vs. East Legon (`0.86`).

---

### Step 2: Live Ingestion & Real-Time State Estimation (C# .NET 10 Speed Layer)
Every incoming sensor packet hits `POST /api/v1/telemetry/ingest` on our high-speed **C# .NET 10 API**, which cleans noisy or missing telemetry in real time before writing to **PostgreSQL 17** (with SQLite for local dev/CI):

* **Traffic — Kalman Filter & Adaptive Signal Control:** Smooths noisy speed readings and reconstructs missing data even across **20% sensor packet dropouts** (`-23.31%` RMSE vs. raw sensors), then computes **proportional adaptive green-light splits** (`-55.97%` mean intersection delay vs. fixed timers).
* **Power — Weighted Least Squares (WLS) Grid State Estimation:** Compares each smart meter's reported `kW` against the physical feeder voltage sag `(230V - V) / R`. Whenever the two disagree beyond threshold, the backend immediately raises a **Feeder Fault / Unmetered Load Alarm**.
* **Waste — Fill-Rate Tracking & Priority Trigger:** Tracks bin fill velocity (`+%/hr`) and flags any bin reaching **≥ 75% capacity** for immediate driver dispatch.
* **Security & Accountability:** Every write is guarded by Role-Based Access Control (`X-User-Role`) and recorded in immutable **Audit Logs** (`GET /api/v1/audit`).

---

### Step 3: City-Scale Historical Analytics on AWS EMR MapReduce (Batch Layer)
Millions of historical telemetry records are stored in **AWS S3** and processed in parallel by **4 Hadoop Streaming MapReduce jobs** on **AWS EMR** (`analytics/mapreduce/` + `deploy/emr/submit_emr_jobs.ps1`):

1. **Traffic Hotspots (`traffic_hotspots.py`):** Aggregates congestion by `(intersection_id, hour)` to expose recurring rush-hour bottlenecks across Accra.
2. **Energy Patterns (`energy_patterns.py`):** Computes district-level load variance and voltage sags to pinpoint chronic grid instability (e.g., Makola & Madina feeders).
3. **Waste Readiness (`waste_readiness.py`):** Calculates neighborhood fill rates and predicts overflow risk windows.
4. **Cross-Domain Waste × Traffic Join (`waste_traffic_join.py`):** Joins waste urgency with hourly traffic congestion so collection trucks are dispatched **outside peak jam hours** along clear corridors.

**Proven MapReduce Optimizations (Ablation Suite — `analytics/benchmarks/run_ablations.py`):**
* **In-Mapper Combining** cuts network shuffle bytes by **-97.21%** (`4,846.8 KB → 135.0 KB`) with exact numerical equivalence.
* **Composite `(intersection_id, hour)` keys** reduce 4-reducer partition skew from **1.628× → 1.064×**.

---

### Step 4: Machine Learning Forecasting & Unified Serving Layer
* **1-Hour-Ahead ML Traffic Forecasting (`analytics/state_estimation/ml_forecast.py`):** A `HistGradientBoostingRegressor` predicts upcoming intersection congestion an hour ahead, cutting prediction error by **-76.64% MAE** compared to a naive persistence baseline.
* **Zero-Cost Unified Serving (Single `.NET 10` Container):** `MapReduceArtifactService` serves all MapReduce JSON outputs, ablation benchmarks, WLS/Kalman estimation summaries, and ML forecasts right alongside live PostgreSQL endpoints (`/api/v1/bins`, `/dispatch/route`, `/subscriptions`, `/telemetry/latest`, `/analytics/*`, `/audit`)—requiring **$0 in paid external API keys**.

---

### Step 5: How Each Urban Problem Is Actually Solved on the Ground
* **Waste ("Uber for Waste"):** Instead of trucks blindly driving fixed routes past half-empty bins while full bins overflow, drivers see a live Accra map of **only bins ≥ 75% full**, ordered into the shortest traffic-aware route (**`-16.7%` to `-31.9%` route distance saved**). Residents and businesses pay a **24/7 Mobile Money subscription** so their bins are automatically monitored and cleared before overflowing.
* **Power (Grid Efficiency & Loss Localization):** Instead of waiting for transformers to trip or guessing where power is being lost, utility engineers receive real-time **WLS residual alarms** and **MapReduce variance hotspots** exposing the exact feeders suffering technical losses or unmetered load/theft (such as Makola and Madina).
* **Traffic (Congestion Relief & Commuter Guidance):** Instead of fixed timers starving busy lanes, Kalman-smoothed flows drive **proportional adaptive signal timing** (`-56.0%` intersection delay), while the ML model warns commuters and city operators of jams **1 hour ahead** so they can reroute early.

---

### Step 6: Role-Based Apps & Dashboards (What Each App Contains)
All real-time and batch intelligence feeds into one **ultra-modern dark obsidian React 19 + TypeScript PWA** (`#050811` canvas, `#0B1221` hairline-bordered cards, `#10B981` emerald, `#38BDF8` sky, `#F59E0B` amber, `#F43F5E` rose, `Plus Jakarta Sans` + `JetBrains Mono`) delivering **4 tailored experiences** that satisfy every stakeholder in the PROSIT 3 specification:

#### 1. Resident, Commuter & Business Mobile App *(Normal Users — Mobile-First PWA)*
Covers **all 3 urban problems** plus **community participation** for everyday Accra citizens, commuters, and market/business owners:
* **Waste — My Smart Bin & 24/7 Subscription:**
  * Live radial fill gauge (`0–100%`), ultrasonic sensor battery/signal health, and fill velocity (`+%/hr`).
  * 4-step live status tracker (`Monitoring → ≥75% Trigger → Driver Assigned → Collected`).
  * Active 24/7 plan card (Household / Commercial Plus) with Mock MTN MoMo auto-pay status, renewal date, recent pickup log, and one-tap **Request Instant Pickup**.
* **Traffic — Accra Commuter Pulse & Departure Advisor:**
  * Live congestion badges across major Accra corridors (Ring Road, Spintex, Madina–Legon, Circle, Osu).
  * **1-Hour-Ahead ML Departure Recommendation** showing the clearest route and best departure window.
* **Power — Neighborhood Grid Stability Status:**
  * Live feeder health status for the user's district (Stable `220V–232V` vs. Voltage Sag Advisory) so homes and businesses (e.g., Makola shops) can prepare ahead of feeder instability.
* **Community Participation — Citizen Issue Reporting & Open Data:**
  * One-tap **"Report an Issue"** form (Overflowing Bin, Power Flicker/Outage, Traffic Jam/Faulty Light) routed straight to AMA operators.
  * Neighborhood SDG 11 sustainability score and public non-sensitive city pulse.

#### 2. Waste Driver Dispatch App *("Uber for Waste" — Mobile / Tablet PWA)*
* **Interactive Dark Accra Map:** Free OpenStreetMap dark-styled map with glowing smart-bin markers (Rose `≥85%`, Amber `75–84%`, Muted `<75%` skipped) and a dashed emerald optimal route polyline avoiding congested corridors.
* **Shift KPI Strip:** Pending urgent bins, verified route distance saved (`-16.7%` to `-31.9%`), fuel saved, and active truck ID.
* **Prioritized Pickup Queue:** Clean single-line cards with Bin ID, district, fill %, gradient progress bar, ETA, corridor traffic tag, and one-tap **`Mark Collected`** (updates DB, subscriber app, and audit log instantly).

#### 3. AMA City Officials Executive Dashboard *(Desktop Web)*
* **City Impact KPI Strip:** MapReduce Shuffle Saved (`-97.2%`), Intersection Delay Cut (`-56.0%`), ML Forecast Improvement (`-76.6%` MAE), and Waste Route Saved (`-31.9%`).
* **Traffic Intelligence & Adaptive Signals:** Dual-line chart comparing noisy raw sensors vs. Kalman-reconstructed flow across 20% dropouts (`-23.3%` RMSE) + 1-hour ML forecast + adaptive green-split table.
* **AWS EMR MapReduce Ablation Proof:** Visual proof of In-Mapper Combining (`4,846.8 KB → 135.0 KB` shuffle) and Composite Keys (`1.628× → 1.064×` reducer skew).
* **Cross-Domain Waste × Traffic Dispatch Windows:** Ranked Accra districts with optimal low-congestion collection hours.
* **Grid Loss Summary & Governance:** Makola/Madina WLS anomaly summary, citizen report triage feed, SDG 11 metrics, and RBAC audit trail.

#### 4. Live IoT & Grid SCADA Monitor *(ThingsBoard-Style Desktop Web)*
* **Feeder Voltage (V):** Smooth cubic-Bezier multi-feeder time-series chart with horizontal **`205V` low** and **`235V` high** safety threshold bands and hover crosshairs.
* **Energy Consumption (kWh):** Hourly stacked vertical bar chart across Accra feeders.
* **Smart Energy Meters (WLS) Table:** Live `Meter Name`, `District`, `Voltage (V)`, `Amperage (A)`, `Power (W)`, and `WLS Status` (`Normal` / `Fault`).
* **Feeder Load Share:** Thin-ring donut chart with centered total `kWh` KPI.
* **Amperage Trend (A):** Smooth gradient-filled stacked area chart over time.
* **Active SCADA Alarms:** Interactive fault table (`Timestamp`, `Originator`, `Fault Type`, `Severity`) with one-click **`Ack`** acknowledgment buttons.

---

## Complete PROSIT 3 Deliverables Checklist

| Deliverable Area | Requirement | Verified Implementation |
| :--- | :--- | :--- |
| **IoT & Edge Resilience** | Multi-domain sensors + offline buffering + realism proof | `analytics/generator/`, `analytics/validation/validate_realism.py`, `docs/DATA_REALISM_REPORT.md` |
| **Cloud Big Data (MapReduce)** | Distributed batch analytics + AWS EMR + ablations | 4 jobs in `analytics/mapreduce/`, `deploy/emr/submit_emr_jobs.ps1`, `docs/MAPREDUCE_ABLATION_REPORT.md` |
| **AI / ML & State Estimation** | Forecasting + real-time optimization + anomaly detection | Kalman Filter, Adaptive Signals, WLS Grid Estimator, `HistGradientBoosting` in `analytics/state_estimation/` |
| **Backend API & Security** | High-speed ingestion, persistence, RBAC, audit logging | C# `.NET 10` API + EF Core 10 (PostgreSQL 17 / SQLite) + `82.5%` test coverage in `backend/` |
| **Citizen & City Apps** | AMA Dashboard + SCADA Monitor + Driver App + Citizen Mobile App | Unified dark obsidian React 19 + TypeScript PWA (`82.6%` test coverage) in `frontend/` |
| **Sustainability & Governance** | Revenue model + community reporting + SDG 11 + $0 paid APIs | 24/7 Mock MTN MoMo subscriptions, free OpenStreetMap, citizen reporting & audit logs |
| **CI/CD & Quality Gates** | Automated linting, builds, tests (≥70% coverage), Docker | `.github/workflows/{ci.yml,deploy.yml,readme-status.yml}`, `deploy/docker-compose.yml` |
