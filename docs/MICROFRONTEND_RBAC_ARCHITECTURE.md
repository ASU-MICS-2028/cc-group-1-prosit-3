# SmartCity Accra — Micro-Frontend Shell, Dashboards & RBAC Architecture

**Federated Shell Specification, Role-Based Access Control (RBAC), Per-Role Login Views, and End-to-End Feature Blueprint**

---

## 1. Product Naming & Brand Identity (Grounded in Accra)

Instead of generic placeholders, every SmartCity Accra module has a clear, locally grounded operational name:

| Module / Experience | Brand Name | Target Audience | Core Purpose |
| :--- | :--- | :--- | :--- |
| **Host Shell** | **AccraPulse Shell** | All authenticated roles | Single entry point, SSO/RBAC, dynamic sidebar, breadcrumbs, error boundaries |
| **Executive Overview** | **AMA City Command** | AMA Directors & Admins | Cross-domain KPIs, AWS EMR MapReduce ablations, SDG 11 & citizen triage |
| **Waste Operations** | **BorlaOps** | AMA Sanitation Officials | City-wide bin heatmap, MapReduce readiness windows, fleet & revenue oversight |
| **Driver Dispatch** | **BorlaFleet** | Sanitation Truck Drivers | Traffic-aware optimal route for `≥75%` bins (`-16.7%` to `-31.9%` km saved) |
| **Power & Grid SCADA** | **VoltWatch** | ECG Grid Engineers | ThingsBoard-style SCADA: voltage bands, WLS loss/theft localization, live alarms |
| **Traffic Operations** | **LanePulse** | Urban Roads & MTTD Police | Kalman dropout recovery, adaptive green splits (`-56.0%` delay), 1-hr ML forecast |
| **Citizen & Business App** | **AccraLife** *(BorlaPass · AccraMove · MyFeeder)* | Residents, Commuters & Market Traders | Personal bin & **BorlaPass** plan, commuter trip planner, feeder power status & issue reporting |

---

## 2. Micro-Frontend Shell Architecture (Webpack 5 Module Federation)

SmartCity Accra follows the **Host Shell + Federated Remote Micro-Frontends** pattern:

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                     AccraPulse Shell (Host · Port 3000)                    │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ Top Bar: Brand · Role Badge · Live Telemetry Pulse · Alerts · User   │  │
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

### Repository Folder Structure (`frontend/`)
```text
frontend/
├── smartcity-shell/            # Webpack 5 Module Federation HOST (Port 3000)
│   ├── webpack.common.js       # Shared singletons (react 18.3.1, router v6, lucide-react)
│   ├── src/shell/index.tsx     # Async boundary: void import('./bootstrap')
│   ├── src/shell/ManifestLoader.ts  # Fetches ./manifest from remotes & filters by RBAC
│   └── src/shell/RoleGuard.tsx      # Enforces route-level permissions + fallback
├── smartcity-overview-mf/      # Remote: AMA City Command     (/overview · Port 3001)
├── smartcity-waste-mf/         # Remote: BorlaOps & BorlaFleet (/waste    · Port 3002)
├── smartcity-power-mf/         # Remote: VoltWatch SCADA      (/power    · Port 3003)
├── smartcity-traffic-mf/       # Remote: LanePulse Ops        (/traffic  · Port 3004)
└── smartcity-citizen-mf/       # Remote: AccraLife Portal     (/citizen  · Port 3005)
```

### Remote Module Contract (`exposes`)
Every remote micro-frontend exposes strictly two entry points:
```js
exposes: {
  './manifest': './src/remote/manifest.ts', // Module ID, basePath, menus, required permissions
  './App': './src/remote/App.tsx',          // Root component with relative <Routes>
}
```
* **Shared Singletons (`eager: false`):** `react` (`18.3.1`), `react-dom` (`18.3.1`), `react-router-dom` (`^6.28.0`), `lucide-react` (`^0.468.0`).
* **Fault Isolation:** Every remote `./App` mounts inside a Shell `ErrorBoundary`—if one department's remote is offline or throws an error, the other city modules continue operating uninterrupted.
* **Design System Consistency:** All remotes share the same dark obsidian tokens (`#050811` canvas, `#0B1221` hairline cards, `#10B981` emerald, `#38BDF8` sky, `#F59E0B` amber, `#F43F5E` rose, `Plus Jakarta Sans` + `JetBrains Mono`).

---

## 3. Complete Roles & RBAC Matrix

Access is enforced at **two layers**:
1. **Frontend Shell (`ManifestLoader` + `RoleGuard`):** Only renders sidebar menus and routes permitted for the authenticated user's role.
2. **Backend `.NET 10` API (`X-User-Role` / JWT Claims + `AuditLogs`):** Rejects unauthorized API calls with `403 Forbidden` and logs all privileged mutations to `GET /api/v1/audit`.

### Role-to-Module Access Matrix

| Role (`X-User-Role`) | Default Landing View | `AMA City Command` (`/overview`) | `BorlaOps` (`/waste/ops`) | `BorlaFleet` (`/waste/driver`) | `VoltWatch SCADA` (`/power`) | `LanePulse Traffic` (`/traffic`) | `AccraLife` (`/citizen`) | `Audit & RBAC` (`/admin`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`CITIZEN`** | `/citizen` | — | — | — | — | — | **Full (Personal)** | — |
| **`BUSINESS_OWNER`** | `/citizen/business` | — | — | — | — | — | **Full (Multi-Bin)** | — |
| **`WASTE_DRIVER`** | `/waste/driver` | — | — | **Full (Own Route)** | — | — | — | — |
| **`WASTE_OFFICIAL`** | `/waste/ops` | Read (Waste KPIs) | **Full** | Read / Reassign | — | — | — | Waste Audit |
| **`POWER_OFFICIAL`** | `/power` | Read (Power KPIs) | — | — | **Full (SCADA + Ack)** | — | — | Power Audit |
| **`TRAFFIC_OFFICIAL`** | `/traffic` | Read (Traffic KPIs) | — | — | — | **Full (Signals + Advisories)** | — | Traffic Audit |
| **`AMA_ADMIN`** | `/overview` | **Full** | Read / Oversight | Read | Read / Oversight | Read / Oversight | Preview | **Full** |

---

## 4. Exactly What Each Role Sees When They Log In

### Role 1: Accra Resident & Commuter (`CITIZEN`)
**Landing Screen:** `AccraLife` (`/citizen` — Mobile-First PWA)

Designed so everyday Accra residents can manage their waste, plan their daily commute, check neighborhood power stability, and report issues in one clean app:

1. **BorlaPass (My Smart Bin & Pickup Plan):**
   * Live radial fill gauge (`0–100%`), ultrasonic sensor battery/signal health, and fill rate (`+%/hr`).
   * 4-step live status tracker: `Monitoring → ≥75% Trigger → Truck En Route → Collected`.
   * Active **BorlaPass** tier card (*Home Keeper* — GHS 45/mo) with MTN MoMo / Telecel Cash auto-pay status, renewal date, pickup history, and one-tap **`Request Early Pickup`**.
2. **AccraMove (Smart Commute & Trip Planner):**
   * Live congestion status across major corridors (Ring Road, Spintex, Madina–Legon, Circle, Osu).
   * **1-Hour-Ahead ML Departure Advisor** (`HistGradientBoosting`): tells commuters *"Leave now (18 min)"* vs. *"Heavy buildup expected in 35 mins — use Airport Bypass"*.
3. **MyFeeder (Neighborhood Power Health):**
   * Live feeder stability indicator for the user's district (e.g., *East Legon Feeder E-04 · Stable 228V* vs. *Voltage Sag Advisory 201V*).
   * Recent 24-hour stability timeline so residents can plan laundry, charging, or backup power.
4. **Report to AMA (Community Participation):**
   * One-tap geotagged report form (`Overflowing Bin`, `Power Flicker / Outage`, `Traffic Jam / Faulty Light`) with live ticket status tracking.

---

### Role 2: Market Trader & Business Owner (`BUSINESS_OWNER`)
**Landing Screen:** `AccraLife Commercial` (`/citizen/business`)

Built for high-volume commercial users (e.g., Makola Market Association stalls, restaurants, offices, gated estates):
* Everything in `CITIZEN`, **plus**:
  * **Multi-Bin Compound View:** Monitor 2–10 linked smart bins on one screen with automated overflow alerts.
  * **BorlaPass Commercial Tiers:** *Shop & Stall* (GHS 120/mo) and *Estate Shield* (GHS 350/mo) with downloadable MoMo receipts and scheduled bulk pickups.
  * **Equipment Voltage-Protection Alerts:** Instant push warning when WLS detects feeder voltage sags (`<205V`) in Makola or Madina so businesses can protect freezers and machinery.

---

### Role 3: Waste Collection Driver (`WASTE_DRIVER`)
**Landing Screen:** `BorlaFleet` (`/waste/driver` — Mobile/Tablet PWA)

Zero clutter—built for drivers on the road:
* **Interactive Dark Accra Route Map:** Free OpenStreetMap dark-mode map showing **only bins ≥ 75% full** (Rose `≥85%`, Amber `75–84%`) connected by a dashed emerald optimal route polyline generated from the MapReduce **Waste × Traffic Join** (avoiding peak jam corridors).
* **Shift KPI Bar:** Stops Remaining, Route Distance Saved (`-16.7%` to `-31.9%`), Estimated Fuel Saved, Truck ID.
* **Prioritized Stop Queue:** Single-line clean stop cards (Bin ID, District, Fill %, ETA, Corridor Traffic tag) with one-tap **`Mark Collected`** (resets bin to `0%`, notifies the subscriber's BorlaPass app, logs audit event) and **`Flag Blocked / Damaged`**.

---

### Role 4: AMA Waste & Sanitation Officer (`WASTE_OFFICIAL`)
**Landing Screen:** `BorlaOps` (`/waste/ops` — Desktop Dashboard)

Dedicated operational command center for AMA Sanitation managers:
* **City Bin Fill Heatmap & Overflow Watch:** Real-time map and district breakdown across all Accra zones.
* **MapReduce Waste Readiness Panel (`waste_readiness.py`):** Neighborhood fill velocity rankings and predicted overflow windows.
* **Cross-Domain Waste × Traffic Dispatch Schedule (`waste_traffic_join.py`):** Optimal off-peak pickup windows per district.
* **Fleet & Route Efficiency Monitor:** Live active trucks, route distance saved vs. legacy fixed routes, and manual stop reassignment.
* **BorlaPass Revenue & Compliance:** Active subscribers by tier (*Home Keeper*, *Shop & Stall*, *Estate Shield*), MoMo collection rate, and Waste-category Citizen Reports triage queue.

---

### Role 5: Power & Grid Engineer (`POWER_OFFICIAL`)
**Landing Screen:** `VoltWatch SCADA` (`/power` — ThingsBoard-Style Desktop Dashboard)

Dedicated real-time grid telemetry and fault-localization workspace for ECG distribution engineers:
* **Feeder Voltage (V) Time-Series:** Smooth cubic-Bezier multi-feeder curves with dashed **`205V` Low** and **`235V` High** safety threshold bands and interactive crosshairs.
* **Energy Consumption (kWh) Stacked Bars:** Hourly load distribution across Accra feeders.
* **WLS Smart Energy Meters Table:** Live `Meter Name`, `District/Feeder`, `Voltage (V)`, `Amperage (A)`, `Power (W)`, and `WLS Residual Status` (`Normal` / `Fault`).
* **Feeder Load Share Donut:** Thin-ring breakdown with centered total `kWh` KPI.
* **Amperage Trend (A) Stacked Area Chart:** Multi-feeder current load over time.
* **MapReduce Energy Variance Hotspots (`energy_patterns.py`):** Highlights chronic feeder instability and unmetered load/theft anomalies (e.g., Makola variance `6.30` vs. East Legon `0.86`).
* **Active SCADA Alarms & Citizen Outage Reports:** Interactive alarm table (`Timestamp`, `Originator`, `Fault Type`, `Severity`) with one-click **`Ack`** and **`Dispatch Line Crew`**.

---

### Role 6: Traffic & Mobility Controller (`TRAFFIC_OFFICIAL`)
**Landing Screen:** `LanePulse Ops` (`/traffic` — Desktop Dashboard)

Dedicated traffic control workspace for AMA Urban Roads & Ghana Police MTTD:
* **Accra Corridor Status Map:** Live average speeds, queue lengths, and congestion severity across major junctions.
* **Kalman Filter State Estimation Chart:** Dual-line view comparing raw noisy sensor readings vs. Kalman-reconstructed traffic flow across **20% sensor packet dropouts** (`-23.31%` RMSE).
* **Adaptive Signal Timing Console:** Current vs. recommended proportional green-light splits per intersection (**`-55.97%` mean delay**), with controller approval/override actions.
* **MapReduce Traffic Hotspots (`traffic_hotspots.py`):** `(intersection_id, hour)` congestion matrix showing recurring daily bottlenecks.
* **1-Hour-Ahead ML Congestion Forecast (`HistGradientBoosting`, `-76.64%` MAE):** Predictive jam alerts with a one-click **`Publish Commuter Advisory`** button that pushes route guidance straight to citizens' **AccraMove** screens.
* **Traffic Citizen Reports Queue:** Broken traffic lights, accidents, and gridlock reports submitted by commuters.

---

### Role 7: AMA City Executive & Platform Admin (`AMA_ADMIN`)
**Landing Screen:** `AMA City Command` (`/overview` — Desktop Executive Dashboard)

Top-level city-wide oversight across all 3 urban pillars, with sidebar drill-down into every department's dashboard:
* **Unified City Impact KPIs:** MapReduce Shuffle Saved (`-97.2%`), Intersection Delay Cut (`-56.0%`), ML Forecast MAE Cut (`-76.6%`), and Waste Route Saved (`-31.9%`).
* **AWS EMR MapReduce Ablation Proof Panel:** Visual verification of In-Mapper Combining (`4,846.8 KB → 135.0 KB` shuffle) and Composite Keys (`1.628× → 1.064×` 4-reducer skew).
* **Cross-Domain Intelligence Summary:** Waste × Traffic optimal dispatch windows + Power variance hotspots.
* **SDG 11 Impact & Citizen Triage:** City-wide citizen report resolution times, neighborhood equity metrics (including informal/market zones), and public open-data health.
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
