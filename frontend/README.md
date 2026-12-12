# SmartCity Accra — Frontend (`AccraPulse` Micro-Frontend Monorepo)

Webpack 5 Module Federation **Host Shell (`shell/`) + 7 Federated Remote Micro-Frontends** in one unified npm workspace.

## Folder Structure

| Folder | Federation Name | Base Path | Port | Layer & Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `shell/` | `shell` (Host) | `/` | `3000` | **AccraPulse Shell** — Dynamic registry loader (`GET /api/v1/shell/registry`), 7-role RBAC sidebar, Error Boundaries |
| `overview-mf/` | `overviewMf` | `/overview` | `3001` | **City · AMA City Command** — Cross-domain KPIs, AWS EMR MapReduce ablations, Audit |
| `waste-mf/` | `wasteMf` | `/waste` | `3002` | **City · BorlaOps & BorlaFleet** — AMA Sanitation ops + driver route dispatch (`≥75%` bins) |
| `power-mf/` | `powerMf` | `/power` | `3003` | **City · VoltWatch SCADA** — Feeder Voltage (`205V–235V`), WLS loss detection, SCADA alarms |
| `traffic-mf/` | `trafficMf` | `/traffic` | `3004` | **City · LanePulse Ops** — Kalman dropout recovery, adaptive signals, 1-hr ML forecast |
| `borlapass-mf/` | `borlaPassMf` | `/borlapass` | `3005` | **Citizen · BorlaPass (Waste)** — Smart bin, MoMo plans, commercial compound, overflow reports |
| `accramove-mf/` | `accraMoveMf` | `/accramove` | `3006` | **Citizen · AccraMove (Traffic)** — Live Accra corridors, 1-hr ML departure advisor, jam reports |
| `myfeeder-mf/` | `myFeederMf` | `/myfeeder` | `3007` | **Citizen · MyFeeder (Power)** — District feeder voltage health, sag alerts, outage reports |

## Quick Start

1. Start the `.NET 10` API (serves `GET /api/v1/shell/registry`):
   ```bash
   dotnet run --project ../backend/SmartCityAccra.Api --urls http://localhost:8000
   ```
2. Install & launch `shell/` + all 7 remotes:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open **http://localhost:3000** and switch roles in the top-right RBAC selector.
