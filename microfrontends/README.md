# SmartCity Accra — Single-Repo Micro-Frontends (`AccraPulse`)

Webpack 5 Module Federation **Host Shell + 7 Independent Remote Micro-Frontends** (4 City/Operator MFEs + 3 Dedicated Citizen MFEs — one for Waste, Traffic, and Power) in one unified npm workspace monorepo.

## Architecture (1 Host + 7 Federated Remotes)

| Workspace Folder | Federation Name | Base Path | Port | Layer & Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `smartcity-shell` | `shell` (Host) | `/` | `3000` | **AccraPulse Shell** — Header, 7-role RBAC sidebar, runtime `remoteLoader`, Error Boundaries |
| `smartcity-overview-mf` | `overviewMf` | `/overview` | `3001` | **City · AMA City Command** — Cross-domain KPIs, AWS EMR MapReduce ablations, SDG 11 |
| `smartcity-waste-mf` | `wasteMf` | `/waste` | `3002` | **City · BorlaOps & BorlaFleet** — AMA Sanitation ops + driver route dispatch (`≥75%` bins) |
| `smartcity-power-mf` | `powerMf` | `/power` | `3003` | **City · VoltWatch SCADA** — Feeder Voltage (`205V–235V`), WLS loss detection, SCADA alarms |
| `smartcity-traffic-mf` | `trafficMf` | `/traffic` | `3004` | **City · LanePulse Ops** — Kalman dropout recovery, adaptive signal splits, 1-hr ML forecast |
| `smartcity-borlapass-mf` | `borlaPassMf` | `/borlapass` | `3005` | **Citizen · BorlaPass (Waste)** — My smart bin, MoMo plans, commercial compound, overflow reports |
| `smartcity-accramove-mf` | `accraMoveMf` | `/accramove` | `3006` | **Citizen · AccraMove (Traffic)** — Live Accra corridors, 1-hr ML departure advisor, jam reports |
| `smartcity-myfeeder-mf` | `myFeederMf` | `/myfeeder` | `3007` | **Citizen · MyFeeder (Power)** — District feeder voltage health, sag alerts, outage reports |

## Quick Start (One Command)

```bash
cd microfrontends
npm install
npm run dev
```

Open **http://localhost:3000** — switch between any of the 7 RBAC roles in the top-right selector (`CITIZEN` / `BUSINESS_OWNER` automatically load all 3 citizen MFEs: **BorlaPass**, **AccraMove**, and **MyFeeder**).

## Verify All 8 Workspaces

```bash
npm run typecheck
npm run build
```
