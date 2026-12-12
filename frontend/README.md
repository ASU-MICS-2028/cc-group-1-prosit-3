# SmartCity Accra — Frontend (`AccraPulse` Micro-Frontend Monorepo)

Webpack 5 Module Federation **Host Shell (`shell/`) + 11 Federated Remote Micro-Frontends**, all drawn from one shared design kit (`design/`) in one unified npm workspace.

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
| `citizen-mf/` | `accraLifeMf` | `/citizen` | `3008` | **Citizen · AccraLife** — Resident home, sign-in by SMS, services, report a problem and track it, air, notifications, settings, USSD/SMS |
| `planning-mf/` | `accraPlanMf` | `/planning` | `3009` | **City · AccraPlan** — What-if scenarios, saved scenarios, growth map, side-by-side compare (AMA_ADMIN) |
| `community-mf/` | `accraVoiceMf` | `/community` | `3010` | **Citizen · AccraVoice** — Vote on and question the rules the city AI follows; leader view; AMA replies (AMA_ADMIN) |
| `opendata-mf/` | `openDataMf` | `/opendata` | `3011` | **Everyone · Open data** — Dataset portal, dataset page, API try-it, SDG 11 progress, privacy rules |
| `design/` | — (`@smartcity/design`) | — | — | **Shared design kit (npm workspace package)** — Tailwind preset (tokens), UI components, charts, API client with sample-data fallback |

## Design kit and CSS scoping

- `design/` is the `@smartcity/design` npm workspace package. Every MF imports from `'@smartcity/design'` and loads tokens with `presets: [require('@smartcity/design/tailwind.preset')]`. It is bundled into each app (not a federation module); its `react`, `react-router-dom` and `lucide-react` imports still resolve to the federation singletons.
- `useApi(path, sample)` calls the .NET API and falls back to sample data (generated from the API seed and `docs/figures`) when it can't be reached; pages show a "Sample data" badge when that happens.
- Remote Tailwind builds use `important: '.sca-mf'` and each remote `App` wraps its routes in `<RemoteRoot>`, so a remote's utilities never override the shell's. `src/base.css` (Tailwind base) is only loaded when a remote runs standalone.
- To add a remote, copy an existing MF, then register it in `package.json` workspaces and `dev`, the `frontend/Dockerfile` COPY lines, `shell/src/modules/access.ts`, `ShellRegistryService.cs`, and the shell and backend tests.

## Quick Start

1. Start the `.NET 10` API (serves `GET /api/v1/shell/registry`):
   ```bash
   dotnet run --project ../backend/SmartCityAccra.Api --urls http://localhost:8000
   ```
2. Install & launch `shell/` + all 11 remotes:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open **http://localhost:3000** and switch roles in the top-right RBAC selector.
