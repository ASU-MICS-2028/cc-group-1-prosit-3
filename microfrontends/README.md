# SmartCity Accra — Single-Repo Micro-Frontends (`AccraPulse`)

Webpack 5 Module Federation **Host Shell + 5 Independent Remote Micro-Frontends** in one unified npm workspace monorepo.

## Architecture

| Workspace Folder | Federation Name | Base Path | Dev Port | Brand & Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `smartcity-shell` | `shell` (Host) | `/` | `3000` | **AccraPulse Shell** — Header, 7-role RBAC sidebar, runtime `remoteLoader`, Error Boundaries |
| `smartcity-overview-mf` | `overviewMf` | `/overview` | `3001` | **AMA City Command** — Cross-domain KPIs, AWS EMR MapReduce ablations, SDG 11 |
| `smartcity-waste-mf` | `wasteMf` | `/waste` | `3002` | **BorlaOps & BorlaFleet** — AMA Sanitation ops + driver route dispatch (`≥75%` bins) |
| `smartcity-power-mf` | `powerMf` | `/power` | `3003` | **VoltWatch SCADA** — Feeder Voltage (`205V–235V`), WLS loss detection, SCADA alarms |
| `smartcity-traffic-mf` | `trafficMf` | `/traffic` | `3004` | **LanePulse Ops** — Kalman dropout recovery, adaptive signal splits, 1-hr ML forecast |
| `smartcity-citizen-mf` | `citizenMf` | `/citizen` | `3005` | **AccraLife** — Resident & Business portal (**BorlaPass**, **AccraMove**, **MyFeeder**, Reports) |

## Quick Start (One Command)

```bash
cd microfrontends
npm install
npm run dev
```

Open **http://localhost:3000** — use the top-right **Role Switcher** to test all 7 RBAC roles (`AMA_ADMIN`, `WASTE_OFFICIAL`, `WASTE_DRIVER`, `POWER_OFFICIAL`, `TRAFFIC_OFFICIAL`, `CITIZEN`, `BUSINESS_OWNER`) live.

## Verify All 6 Packages

```bash
npm run typecheck
npm run build
```

Each remote can also be run standalone (e.g., `npm --workspace=smartcity-power-mf run dev` on `http://localhost:3003`).
