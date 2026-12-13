# SmartCity Accra — Complete System, Micro-Frontend & RBAC Blueprint

**Unified End-to-End Architecture: From IoT Sensors & AWS EMR MapReduce to Federated Dashboards, Citizen Apps, and Role-Based Access Control**

---

## 1. Executive Summary

SmartCity Accra solves Accra's **waste, power, and traffic** crises through a single cloud-native Lambda Architecture uniting **multi-domain IoT telemetry**, **real-time mathematical state estimation**, **AWS EMR MapReduce**, and a **Webpack 5 Module Federation Shell + Micro-Frontend ecosystem**. For **waste**, ultrasonic and GPS smart bins feed **BorlaFleet** (routing collection trucks only to bins `≥75%` full along traffic-aware corridors, cutting distance by **16.7%–31.9%**) funded by **BorlaPass** Mobile Money plans. For **power**, Weighted Least Squares (WLS) Grid State Estimation fuses smart-meter `kW` with bus voltage sag `(230V - V)/R` alongside MapReduce variance mining inside **VoltWatch** SCADA to localize technical losses and unmetered load anomalies (Makola & Madina). For **traffic**, a 2-state Kalman Filter reconstructs intersection flows across 20% packet dropouts (**-23.3% RMSE**) to drive **LanePulse** adaptive green-light splits (**-56.0% delay**) and 1-hour-ahead ML congestion forecasts (**-76.6% MAE**). Under the hood, 4 Hadoop Streaming MapReduce jobs on AWS EMR—optimized with In-Mapper Combining (**-97.2% shuffle**) and composite keys (**1.06× reducer skew**)—process city-scale telemetry served live by our C# `.NET 10` API and **AccraPulse** federated PWA with **\$0 in paid external API keys**.

---

## 2. Product Naming & Micro-Frontend Catalog (1 Host Shell + 11 Remotes + 1 Shared Design Package)

| Folder (`frontend/`) | Federation Name | Brand Name | Base Path | Port | Layer & Target Audience | Core Purpose |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `shell/` | `shell` (Host) | **AccraPulse Shell** | `/` | `3000` | All authenticated roles | Single entry point, dynamic registry fetch (`GET /api/v1/shell/registry`), RBAC sidebar, Error Boundaries |
| `overview-mf/` | `overviewMf` | **AMA City Command** | `/overview` | `3001` | City · AMA Directors & Admins | Cross-domain KPIs, AWS EMR MapReduce ablations, SDG 11 & Audit Center |
| `waste-mf/` | `wasteMf` | **BorlaOps & BorlaFleet** | `/waste` | `3002` | City · AMA Sanitation & Drivers | City-wide bin heatmap, MapReduce readiness + traffic-aware driver route dispatch (`≥75%` bins) |
| `power-mf/` | `powerMf` | **VoltWatch SCADA** | `/power` | `3003` | City · ECG Grid Engineers | ThingsBoard-style SCADA: voltage bands (`205V–235V`), WLS loss/theft localization, live alarms |
| `traffic-mf/` | `trafficMf` | **LanePulse Ops** | `/traffic` | `3004` | City · Urban Roads & MTTD | Kalman dropout recovery (`-23.3%` RMSE), adaptive green splits (`-56.0%`), 1-hr ML forecast |
| `borlapass-mf/` | `borlaPassMf` | **BorlaPass** | `/borlapass` | `3005` | Citizen & Business · Waste | Personal/compound smart bin fill gauge, MoMo pickup plans (*Home Keeper · Shop & Stall · Estate Shield*), overflow reporting |
| `accramove-mf/` | `accraMoveMf` | **AccraMove** | `/accramove` | `3006` | Citizen & Commuter · Traffic | Live Accra corridor speeds, 1-hour-ahead ML departure advisor, jam/signal reporting |
| `myfeeder-mf/` | `myFeederMf` | **MyFeeder** | `/myfeeder` | `3007` | Citizen & Business · Power | Neighborhood feeder voltage stability, commercial voltage-sag alerts, outage reporting |
| `citizen-mf/` | `accraLifeMf` | **AccraLife** | `/citizen` | `3008` | Citizen & Business · Home | Citizen landing page (`CITIZEN` default), services, report a problem and track it, air quality, notifications, settings, USSD/SMS access |
| `planning-mf/` | `accraPlanMf` | **AccraPlan** | `/planning` | `3009` | City · AMA Admin | Predictive planning scenarios: what-if, new and saved scenarios, growth map, scenario comparison |
| `community-mf/` | `accraVoiceMf` | **AccraVoice** | `/community` | `3010` | Citizen & Business (AMA Admin replies) | Community proposals, the AI's reasoning, ask a question, discussion, challenge an AI decision, neighbourhood controls, leader view |
| `opendata-mf/` | `openDataMf` | **Accra Open Data** | `/opendata` | `3011` | All 7 roles | Public non-sensitive datasets, dataset pages with CSV/JSON download, API reference, SDG 11 progress, what is not published |
| `design/` | — (npm package `@smartcity/design`) | Shared design kit | — | — | Imported by the shell and all 11 remotes | Tailwind preset (tokens), UI components, charts, API client with sample-data fallback. An npm workspace package, bundled into each app; not a federation module |

---

## 3. End-to-End Pipeline (Step by Step: Sensors to Apps)

### Step 1: Multi-Domain IoT Sensors Capture Live City Conditions (Edge Layer)
Simulated IoT devices deployed across six Accra pilot zones (**East Legon, Makola, Madina, Osu, Circle, Airport**) continuously stream structured telemetry for all three urban problems:

* **Waste (Smart Bins):** Ultrasonic fill-level sensors (`0–100%`), GPS coordinates, battery level, and zone IDs inside residential and commercial bins.
* **Power (Smart Feeder Meters):** Feeder load (`kW`), bus voltage (`V`), amperage (`A`), and substation/district tags.
* **Traffic (Intersection Sensors):** Vehicle volume, queue length, and average corridor speed (`km/h`) at major Accra intersections.
* **Offline-Resilient Edge Buffering:** Built for African telecom realities—when mobile connectivity drops, the edge gateway (`analytics/generator/live_simulator.py`) buffers telemetry locally to disk (JSONL queue) and automatically flushes every packet in order once connectivity returns.
* **Verified Data Realism:** Every generated dataset (`--seed 42`, scalable from `sample` → `medium` 300K rows → `large` 3.5M rows) passes automated statistical checks (`analytics/validation/validate_realism.py`): speed–volume correlation `r = -0.829`, voltage–load sag `r = -0.618`, and Makola feeder load variance `6.30` vs. East Legon `0.86`.

---

### Step 2: Live Ingestion & Real-Time State Estimation (C# .NET 10 Speed Layer)
Every incoming sensor packet hits `POST /api/v1/telemetry/ingest` on our **C# .NET 10 API**, which cleans noisy or missing telemetry in real time before persisting to **PostgreSQL 17** (with SQLite for local dev/CI):

* **Traffic — Kalman Filter & Adaptive Signal Control:** Smooths noisy speed readings and reconstructs missing data even across **20% sensor packet dropouts** (`-23.31%` RMSE vs. raw sensors), then computes **proportional adaptive green-light splits** (`-55.97%` mean intersection delay vs. fixed timers).
* **Power — Weighted Least Squares (WLS) Grid State Estimation:** Compares each smart meter's reported `kW` against the physical feeder voltage sag `(230V - V) / R`. Whenever the two disagree beyond threshold, the API immediately raises a **Feeder Fault / Unmetered Load Alarm**.
* **Waste — Fill-Rate Tracking & Priority Trigger:** Tracks bin fill velocity (`+%/hr`) and flags any bin reaching **≥ 75% capacity** for immediate driver dispatch.
* **Security & Accountability:** Every privileged action is guarded by Role-Based Access Control (`X-User-Role`) and logged to immutable **Audit Logs** (`GET /api/v1/audit`).

---

### Step 3: City-Scale Historical Analytics on AWS EMR MapReduce (Batch Layer)
Millions of historical telemetry records are stored in **AWS S3** and processed in parallel by **4 Hadoop Streaming MapReduce jobs** on **AWS EMR** (`analytics/mapreduce/` + `deploy/emr/submit_emr_jobs.ps1`):

1. **Traffic Hotspots (`traffic_hotspots.py`):** Aggregates congestion by `(intersection_id, hour)` to expose recurring rush-hour bottlenecks across Accra.
2. **Energy Patterns (`energy_patterns.py`):** Computes district-level load variance and voltage sags to pinpoint chronic grid instability (e.g., Makola & Madina feeders).
3. **Waste Readiness (`waste_readiness.py`):** Calculates neighborhood fill rates and predicts overflow risk windows.
4. **Cross-Domain Waste × Traffic Join (`waste_traffic_join.py`):** Joins waste urgency with hourly traffic congestion so collection trucks are dispatched **outside peak jam hours** along clear corridors.

**Proven MapReduce Optimizations (`analytics/benchmarks/run_ablations.py`):**
* **In-Mapper Combining** cuts network shuffle bytes by **-97.21%** (`4,846.8 KB → 135.0 KB`) with exact numerical equivalence.
* **Composite `(intersection_id, hour)` keys** reduce 4-reducer partition skew from **1.628× → 1.064×**.

---

### Step 4: Machine Learning Forecasting & Unified Serving Layer
* **1-Hour-Ahead ML Traffic Forecast (`analytics/state_estimation/ml_forecast.py`):** A `HistGradientBoostingRegressor` predicts upcoming intersection congestion an hour ahead, cutting prediction error by **-76.64% MAE** compared to a naive persistence baseline.
* **Zero-Cost Unified Serving (Single `.NET 10` Container):** `MapReduceArtifactService` serves all MapReduce JSON outputs, ablation benchmarks, WLS/Kalman estimation summaries, and ML forecasts alongside live PostgreSQL endpoints—requiring **$0 in paid external API keys**.

---

### Step 5: Micro-Frontend Shell & Federated Architecture (Webpack 5 Module Federation)
Instead of a monolith, the frontend uses the **Host Shell + Federated Remote Micro-Frontends** pattern so each city department and citizen portal can be developed, tested, and deployed independently while sharing one light visual language from the `@smartcity/design` Tailwind preset (`frontend/design/tailwind.preset.js`: white canvas, `#1E1E2D` ink, `#0066FF` brand blue, `#25253D` hero panels, status colours `good` `#13703A` / `watch` `#8A4B00` / `act` `#B0122A`, `Poppins`, 25px card radius):

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                     AccraPulse Shell (Host · Port 3000)                    │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ Top Bar: Brand · App Switcher · "Viewing as" Role · Sign in          │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────┬───────────────────────────────────────────────┐  │
│  │ Dynamic RBAC Sidebar │ Federated Content Outlet                      │  │
│  │                      │                                               │  │
│  │ ├─ Manifest Loader   │ ┌───────────────────────────────────────────┐ │  │
│  │ ├─ Permission Filter │ │ Remote Module (./App)                     │ │  │
│  │ └─ Mobile Drawer     │ │ Wrapped in React Error Boundary + Guard   │ │  │
│  │                      │ └───────────────────────────────────────────┘ │  │
│  └──────────────────────┴───────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
```

#### Frontend Monorepo Structure (`frontend/`)
```text
frontend/
├── package.json              # npm workspaces root (npm run dev / lint / test:ci / build)
├── Dockerfile                # Multi-stage build: Shell at / and all 11 remotes at /remotes/<id>/
├── design/                   # npm workspace package @smartcity/design (shared kit, bundled into each app)
│   ├── package.json          # main: src/index.ts · peers: react, react-router-dom, lucide-react
│   ├── tailwind.preset.js    # Design tokens: presets: [require('@smartcity/design/tailwind.preset')]
│   └── src/                  # UI components, charts, API client + sample data: import from '@smartcity/design'
├── shell/                    # Webpack 5 Module Federation HOST (Port 3000)
│   ├── webpack.common.js     # Shared singletons (react 18.3.1, react-router-dom ^7.18.7, lucide-react)
│   ├── src/shell/index.tsx   # Async boundary: void import('./bootstrap')
│   ├── src/modules/registry.ts     # Fetches dynamic remote list from GET /api/v1/shell/registry
│   ├── src/modules/access.ts       # 7-role RBAC rules & per-role default landing paths
│   └── src/shell/federation/remoteLoader.ts  # Runtime script injection & container init
├── overview-mf/              # Remote: overviewMf   · AMA City Command      (/overview  · Port 3001)
├── waste-mf/                 # Remote: wasteMf      · BorlaOps & BorlaFleet (/waste     · Port 3002)
├── power-mf/                 # Remote: powerMf      · VoltWatch SCADA       (/power     · Port 3003)
├── traffic-mf/               # Remote: trafficMf    · LanePulse Ops         (/traffic   · Port 3004)
├── borlapass-mf/             # Remote: borlaPassMf  · Citizen Waste         (/borlapass · Port 3005)
├── accramove-mf/             # Remote: accraMoveMf  · Citizen Traffic       (/accramove · Port 3006)
├── myfeeder-mf/              # Remote: myFeederMf   · Citizen Power         (/myfeeder  · Port 3007)
├── citizen-mf/               # Remote: accraLifeMf  · AccraLife             (/citizen   · Port 3008)
├── planning-mf/              # Remote: accraPlanMf  · AccraPlan             (/planning  · Port 3009)
├── community-mf/             # Remote: accraVoiceMf · AccraVoice            (/community · Port 3010)
└── opendata-mf/              # Remote: openDataMf   · Accra Open Data       (/opendata  · Port 3011)
```

Every remote keeps the same layout: `webpack.{common,dev,prod}.js`, `tsconfig.json`, `tailwind.config.js`, `postcss.config.js`, `public/index.html`, and `src/{index.tsx,bootstrap.tsx,App.tsx,manifest.ts,types.ts,index.css,base.css}` plus `src/pages/`.

#### How the Shell & All 11 Micro-Frontends Work Together at Runtime
1. **Dynamic Registry Discovery (`GET /api/v1/shell/registry`):** On load (and whenever the active role changes), `shell/src/modules/registry.ts` calls the C# `.NET 10` backend with `X-User-Role`. The backend's `ShellRegistryService` returns **only** the remotes permitted for that role—using `http://localhost:300X/remoteEntry.js` in local dev and `/remotes/<id>/remoteEntry.js` in Production (zero hardcoded remotes in the Shell bundle).
2. **Runtime Script Injection (`remoteLoader.ts`):** For each remote returned by the API, the Shell dynamically injects `<script src=".../remoteEntry.js">`, initializes Webpack shared singletons (`react 18.3.1`, `react-dom 18.3.1`, `react-router-dom ^7.18.7`, `lucide-react`, all `eager: false` behind `void import('./bootstrap')`), and fetches `./manifest` to build the left navigation sidebar dynamically.
3. **Fault-Isolated Mounting (`ErrorBoundary` + `Suspense`):** When a user navigates to a remote's `basePath` (e.g., `/power/*` or `/borlapass/*`), the Shell lazily mounts that remote's exposed `./App` inside an isolated React `ErrorBoundary`. If one micro-frontend is offline or throws an error, every other city/citizen module continues working unaffected.
4. **Single-Container Production Deployment (`frontend/Dockerfile`):** In staging/production on AWS, one multi-stage Docker build compiles all 13 workspaces (`design`, `shell` and 11 remotes) and serves `shell/dist/` at `/` and each remote's `dist/` at `/remotes/<id>/` behind Nginx.

#### Remote Module Contract (`exposes`)
Every remote micro-frontend exposes strictly two entry points:
```js
exposes: {
  './manifest': './src/manifest.ts', // Module ID, basePath, menus, icons & required permissions
  './App': './src/App.tsx',          // Root component with relative <Routes>
}
```

**Styling contract:** each remote's `App` imports `src/index.css` (Tailwind `components` + `utilities` only) and wraps its pages in `.sca-mf` (`RemoteRoot` from `@smartcity/design`); `tailwind.config.js` sets `important: '.sca-mf'` so a remote's utilities never override the shell's. The Tailwind `base` layer comes from the shell, or from `src/base.css` when a remote runs standalone.

---

## 4. Roles, RBAC Matrix & What Each User Sees on Login

Access is enforced at **two layers**:
1. **Frontend Shell (`ManifestLoader` + `RoleGuard`):** Only renders sidebar menus and routes permitted for the authenticated user's role.
2. **Backend `.NET 10` API (`X-User-Role` / JWT Claims + `AuditLogs`):** Rejects unauthorized API calls with `403 Forbidden` and logs all privileged mutations to `GET /api/v1/audit`.

### Role-to-Module Access Matrix

| Role (`X-User-Role`) | Default Landing View | `AMA City Command` (`/overview`) | `BorlaOps` (`/waste/ops`) | `BorlaFleet` (`/waste/driver`) | `VoltWatch SCADA` (`/power`) | `LanePulse Traffic` (`/traffic`) | `AccraLife` (`/citizen`) | `Audit & RBAC` (`/admin`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`CITIZEN`** | `/citizen` | — | — | — | — | — | **Full (Personal)** | — |
| **`BUSINESS_OWNER`** | `/borlapass/business` | — | — | — | — | — | **Full (Multi-Bin)** | — |
| **`WASTE_DRIVER`** | `/waste/driver` | — | — | **Full (Own Route)** | — | — | — | — |
| **`WASTE_OFFICIAL`** | `/waste/ops` | Read (Waste KPIs) | **Full** | Read / Reassign | — | — | — | Waste Audit |
| **`POWER_OFFICIAL`** | `/power` | Read (Power KPIs) | — | — | **Full (SCADA + Ack)** | — | — | Power Audit |
| **`TRAFFIC_OFFICIAL`** | `/traffic` | Read (Traffic KPIs) | — | — | — | **Full (Signals + Advisories)** | — | Traffic Audit |
| **`AMA_ADMIN`** | `/overview` | **Full** | Read / Oversight | Read | Read / Oversight | Read / Oversight | Preview | **Full** |

#### Remotes Each Role Loads (Shell `access.ts` `ROLE_ALLOWED_MODULES` = backend `ShellRegistryService`)

| Role | Remotes returned by `GET /api/v1/shell/registry` |
| :--- | :--- |
| **`AMA_ADMIN`** | `overview`, `waste`, `power`, `traffic`, `borlapass`, `accramove`, `myfeeder`, `citizen`, `planning`, `community`, `opendata` (all 11) |
| **`WASTE_OFFICIAL`** | `overview`, `waste`, `opendata` |
| **`WASTE_DRIVER`** | `waste`, `opendata` |
| **`POWER_OFFICIAL`** | `overview`, `power`, `opendata` |
| **`TRAFFIC_OFFICIAL`** | `overview`, `traffic`, `opendata` |
| **`CITIZEN`** | `citizen`, `borlapass`, `accramove`, `myfeeder`, `community`, `opendata` |
| **`BUSINESS_OWNER`** | `citizen`, `borlapass`, `accramove`, `myfeeder`, `community`, `opendata` |

`AccraPlan` (`/planning`) is AMA Admin only; `Accra Open Data` (`/opendata`) is open to every role because it holds only non-sensitive data.

---

### Detailed Per-Role Login Views & Features

#### 1. Accra Resident & Commuter (`CITIZEN`) → `AccraLife` (`/citizen`, Mobile-First)
* **BorlaPass (My Smart Bin & Pickup Plan):**
  * Live radial fill gauge (`0–100%`), ultrasonic sensor battery/signal health, and fill velocity (`+%/hr`).
  * 4-step live status tracker (`Monitoring → ≥75% Trigger → Truck En Route → Collected`).
  * Active **BorlaPass** plan (*Home Keeper* — GHS 45/mo) with MTN MoMo / Telecel Cash auto-pay status, renewal date, pickup history, and one-tap **`Request Early Pickup`**.
* **AccraMove (Smart Commute & Trip Planner):**
  * Live congestion badges across major Accra corridors (Ring Road, Spintex, Madina–Legon, Circle, Osu).
  * **1-Hour-Ahead ML Departure Advisor** (`HistGradientBoosting`): tells commuters *"Leave now (18 min)"* vs. *"Heavy buildup expected in 35 mins — use Airport Bypass"*.
* **MyFeeder (Neighborhood Power Health):**
  * Live feeder voltage stability for the user's district (e.g., *East Legon Feeder E-04 · Stable 228V* vs. *Voltage Sag Advisory 201V*) + 24-hour stability timeline so residents can plan appliance/backup power usage.
* **Report to AMA:** One-tap geotagged issue reporting (`Overflowing Bin`, `Power Flicker / Outage`, `Traffic Jam / Faulty Light`) with live ticket status tracking.

#### 2. Market Trader & Business Owner (`BUSINESS_OWNER`) → `BorlaPass Business` (`/borlapass/business`, plus all `AccraLife` citizen screens)
* Everything in `CITIZEN`, **plus**:
  * **Multi-Bin Compound View:** Monitor 2–10 linked smart bins on one screen with automated overflow alerts.
  * **BorlaPass Commercial Tiers:** *Shop & Stall* (GHS 120/mo) and *Estate Shield* (GHS 350/mo) with downloadable MoMo receipts and scheduled bulk pickups.
  * **Equipment Voltage-Protection Alerts:** Instant push warning when WLS detects feeder voltage sags (`<205V`) in Makola or Madina to protect freezers and machinery.

#### 3. Waste Collection Driver (`WASTE_DRIVER`) → `BorlaFleet` (`/waste/driver`, Mobile/Tablet)
* **Interactive Dark Accra Route Map:** Free OpenStreetMap dark-mode map showing **only bins ≥ 75% full** (Rose `≥85%`, Amber `75–84%`) connected by a dashed emerald optimal route polyline generated from the MapReduce **Waste × Traffic Join** (avoiding peak jam corridors).
* **Shift KPI Bar:** Stops Remaining, Route Distance Saved (`-16.7%` to `-31.9%`), Estimated Fuel Saved, Truck ID.
* **Prioritized Stop Queue:** Clean single-line stop cards (Bin ID, District, Fill %, ETA, Corridor Traffic tag) with one-tap **`Mark Collected`** (resets bin to `0%`, notifies the subscriber's BorlaPass view, writes audit log) and **`Flag Blocked / Damaged`**.

#### 4. AMA Waste & Sanitation Officer (`WASTE_OFFICIAL`) → `BorlaOps` (`/waste/ops`, Desktop)
* **City Bin Fill Heatmap & Overflow Watch:** Real-time map and district breakdown across all Accra zones.
* **MapReduce Waste Readiness Panel (`waste_readiness.py`):** Neighborhood fill velocity rankings and predicted overflow windows.
* **Cross-Domain Waste × Traffic Dispatch Schedule (`waste_traffic_join.py`):** Optimal off-peak pickup windows per district.
* **Fleet & Route Efficiency Monitor:** Live active trucks, route distance saved vs. legacy fixed routes, and manual stop reassignment.
* **BorlaPass Revenue & Compliance:** Active subscribers by tier (*Home Keeper*, *Shop & Stall*, *Estate Shield*), MoMo collection rate, and Waste-category Citizen Reports triage queue.

#### 5. Power & Grid Engineer (`POWER_OFFICIAL`) → `VoltWatch SCADA` (`/power`, ThingsBoard-Style Desktop)
* **Feeder Voltage (V) Time-Series:** Smooth cubic-Bezier multi-feeder curves with dashed **`205V` Low** and **`235V` High** safety threshold bands and interactive crosshairs.
* **Energy Consumption (kWh) Stacked Bars:** Hourly load distribution across Accra feeders.
* **WLS Smart Energy Meters Table:** Live `Meter Name`, `District/Feeder`, `Voltage (V)`, `Amperage (A)`, `Power (W)`, and `WLS Residual Status` (`Normal` / `Fault`).
* **Feeder Load Share Donut:** Thin-ring breakdown with centered total `kWh` KPI.
* **Amperage Trend (A) Stacked Area Chart:** Multi-feeder current load over time.
* **MapReduce Energy Variance Hotspots (`energy_patterns.py`):** Highlights chronic feeder instability and unmetered load/theft anomalies (Makola variance `6.30` vs. East Legon `0.86`).
* **Active SCADA Alarms & Citizen Outage Reports:** Interactive alarm table (`Timestamp`, `Originator`, `Fault Type`, `Severity`) with one-click **`Ack`** and **`Dispatch Line Crew`**.

#### 6. Traffic & Mobility Controller (`TRAFFIC_OFFICIAL`) → `LanePulse Ops` (`/traffic`, Desktop)
* **Accra Corridor Status Map:** Live average speeds, queue lengths, and congestion severity across major junctions.
* **Kalman Filter State Estimation Chart:** Dual-line view comparing raw noisy sensor readings vs. Kalman-reconstructed traffic flow across **20% sensor packet dropouts** (`-23.31%` RMSE).
* **Adaptive Signal Timing Console:** Current vs. recommended proportional green-light splits per intersection (**`-55.97%` mean delay**), with controller approval/override actions.
* **MapReduce Traffic Hotspots (`traffic_hotspots.py`):** `(intersection_id, hour)` congestion matrix showing recurring daily bottlenecks.
* **1-Hour-Ahead ML Congestion Forecast (`HistGradientBoosting`, `-76.64%` MAE):** Predictive jam alerts with a one-click **`Publish Commuter Advisory`** button pushing route guidance straight to citizens' **AccraMove** screens.
* **Traffic Citizen Reports Queue:** Broken traffic lights, accidents, and gridlock reports submitted by commuters.

#### 7. AMA City Executive & Platform Admin (`AMA_ADMIN`) → `AMA City Command` (`/overview`, Desktop)
* **Unified City Impact KPIs:** MapReduce Shuffle Saved (`-97.2%`), Intersection Delay Cut (`-56.0%`), ML Forecast MAE Cut (`-76.6%`), and Waste Route Saved (`-31.9%`).
* **AWS EMR MapReduce Ablation Proof Panel:** Visual verification of In-Mapper Combining (`4,846.8 KB → 135.0 KB` shuffle) and Composite Keys (`1.628× → 1.064×` 4-reducer skew).
* **Cross-Domain Intelligence Summary:** Waste × Traffic optimal dispatch windows + Power variance hotspots.
* **SDG 11 Impact & Citizen Triage:** City-wide citizen report resolution times, neighborhood equity metrics (including market/informal zones), and public open-data health.
* **Governance, RBAC & Audit Center (`/admin`):** Live immutable **Audit Logs** (`GET /api/v1/audit`), role/user management, and IoT edge sensor fleet uptime monitoring.

---

## 5. Backend API Permission Mapping (`.NET 10`)

| Endpoint Group | Allowed Roles (`X-User-Role`) | Audited? |
| :--- | :--- | :---: |
| `GET /api/v1/bins`, `GET /api/v1/dispatch/route` | `WASTE_DRIVER`, `WASTE_OFFICIAL`, `AMA_ADMIN` | No |
| `POST /api/v1/bins/{id}/collect` | `WASTE_DRIVER`, `WASTE_OFFICIAL` | **Yes** |
| `GET/POST /api/v1/subscriptions` | `CITIZEN`, `BUSINESS_OWNER`, `WASTE_OFFICIAL`, `AMA_ADMIN` | **Yes** |
| `POST /api/v1/telemetry/ingest` | `IOT_GATEWAY` (service key), `AMA_ADMIN` | No |
| `GET /api/v1/telemetry/latest` | `POWER_OFFICIAL`, `TRAFFIC_OFFICIAL`, `WASTE_OFFICIAL`, `AMA_ADMIN`, `CITIZEN` (district summary) | No |
| `POST /api/v1/alarms/{id}/ack` | `POWER_OFFICIAL`, `AMA_ADMIN` | **Yes** |
| `POST /api/v1/signals/{id}/split` | `TRAFFIC_OFFICIAL`, `AMA_ADMIN` | **Yes** |
| `GET /api/v1/analytics/{mapreduce,ablations,estimation,ml-forecast}` | `AMA_ADMIN`, `WASTE_OFFICIAL`, `POWER_OFFICIAL`, `TRAFFIC_OFFICIAL`, `CITIZEN` (public summary) | No |
| `POST /api/v1/reports` | `CITIZEN`, `BUSINESS_OWNER`, `WASTE_DRIVER` | **Yes** |
| `GET /api/v1/audit` | `AMA_ADMIN` (full), `*_OFFICIAL` (own domain) — `403` for `CITIZEN`/`WASTE_DRIVER` | **Yes** |

---

## 6. Complete PROSIT 3 Deliverables Alignment

| Deliverable Area | Requirement | Verified Implementation |
| :--- | :--- | :--- |
| **IoT & Edge Resilience** | Multi-domain sensors + offline buffering + realism proof | `analytics/generator/`, `analytics/validation/validate_realism.py`, `docs/DATA_REALISM_REPORT.md` |
| **Cloud Big Data (MapReduce)** | Distributed batch analytics + AWS EMR + ablations | 4 jobs in `analytics/mapreduce/`, `deploy/emr/submit_emr_jobs.ps1`, `docs/MAPREDUCE_ABLATION_REPORT.md` |
| **AI / ML & State Estimation** | Forecasting + real-time optimization + anomaly detection | Kalman Filter, Adaptive Signals, WLS Grid Estimator, `HistGradientBoosting` in `analytics/state_estimation/` |
| **Backend API & Security** | High-speed ingestion, persistence, RBAC, audit logging | C# `.NET 10` API + EF Core 10 (PostgreSQL 17 / SQLite) + `82.5%` test coverage in `backend/` |
| **Federated Dashboards & Citizen Apps** | AMA Command + BorlaOps/Fleet + VoltWatch + LanePulse + AccraLife | Webpack 5 Module Federation Shell + 11 Remote MFEs + `@smartcity/design` shared package (light theme) |
| **Sustainability & Governance** | Revenue model + community reporting + SDG 11 + $0 paid APIs | **BorlaPass** MoMo plans, free OpenStreetMap, citizen reporting & immutable audit logs |
| **CI/CD & Quality Gates** | Automated linting, builds, tests (`≥70%` coverage), Docker | `.github/workflows/{ci.yml,deploy.yml,readme-status.yml}`, `deploy/docker-compose.yml` |
