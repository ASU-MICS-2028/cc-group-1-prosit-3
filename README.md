<h1 align="center">SmartCity Accra: IoT, State Estimation &amp; MapReduce Platform</h1>

<p align="center">
  <b>ICS 534 Cloud Computing · Prosit 3 · Group 1 · Ashesi University</b><br>
  One platform for three of Accra's problems, <b>traffic congestion</b>, <b>waste collection</b> ("Uber for waste")<br>
  and <b>power grid losses</b>, built on AWS IoT Core, Kinesis, EMR MapReduce, state estimation, a .NET 10 API and a React micro-frontend web app.
</p>

<p align="center">
  <b>Try it live</b> <a href="https://d3vufu5ydz0umg.cloudfront.net"><b>https://d3vufu5ydz0umg.cloudfront.net</b></a> (production, from <code>main</code>)
</p>

<p align="center">
  <a href="https://d1gea2hkrsc6ge.cloudfront.net">Staging</a> (from <code>development</code>) · <a href="deploy/terraform/README.md">Infrastructure runbook</a> · <a href="docs/evidence/emr/README.md">EMR run</a> · <a href="loadtest/results/before/report.md">Load test</a>
</p>

<p align="center">
  <img alt=".NET 10" src="https://img.shields.io/badge/.NET-10.0-512bd4?style=flat-square">
  <img alt="React 18 Module Federation" src="https://img.shields.io/badge/React_18-Module_Federation-1565c0?style=flat-square">
  <img alt="AWS EMR MapReduce" src="https://img.shields.io/badge/AWS_EMR-MapReduce-e65100?style=flat-square">
  <img alt="Terraform" src="https://img.shields.io/badge/Terraform-AWS-7b42bc?style=flat-square">
  <img alt="Installable PWA" src="https://img.shields.io/badge/PWA-installable-2e7d32?style=flat-square">
</p>

<p align="center">
  <a href="#what-the-app-does">What it does</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#mapreduce-on-aws-emr">MapReduce</a> ·
  <a href="#load-test">Load test</a> ·
  <a href="#how-a-change-reaches-production">Shipping</a> ·
  <a href="#run-it-locally">Run it</a> ·
  <a href="#documents">Documents</a> ·
  <a href="#team">Team</a> ·
  <a href="#repository-structure">Structure</a>
</p>

---

## What the app does

One web app, installable on a phone or laptop, with the screens each person sees chosen by their role.

- **City staff (laptop first).** City command overview across traffic, waste, power, water and air, live alerts with actions (send a drain crew, text residents, approve changes), reports from residents with their photos, the audit log, MapReduce results and SDG 11 impact. BorlaOps (waste), VoltWatch (power), LanePulse (traffic) and AccraPlan (what-if planning).
- **City simulator with a 3D city.** Staff start a simulated Accra from Overview, City simulator. Scenarios (normal day, rainstorm, Circle jam, Makola power fault, harmattan) and one-off events feed the same readings as the real gateways, so every screen reacts. The city shows in 3D (three.js) or as a flat map, with vehicles on real road routes built from OSRM and OpenStreetMap. Texts stay off unless staff tick "Send real texts", and a run stops by itself after 30 minutes.
- **Residents (phone first, bottom tab bar).** AccraLife home, report a problem with a photo and track it, services, air quality, notifications and text alerts. BorlaPass for bins and bills, AccraMove, MyFeeder and AccraVoice (votes on the rules the city AI follows).
- **Waste drivers.** The route to full bins and a Collect button.
- **Everyone.** An open data portal with an API try-it page.
- **Sign-in by text.** Each role signs in with a one-time code sent by SMS, with no passwords and no built-in accounts. Staff numbers must be on the staff list, and only a signed-in City Executive can add or switch off staff. A read-only demo preview shows the screens without a text.
- **Payments.** BorlaPass bills through Paystack (test mode). They switch on once the `smartcity-accra/<env>/paystack` secret exists, which the **Paystack keys** workflow copies across without printing the keys.
- **Texts and languages.** Sign-in codes and alerts go through the MesoraBlocks SMS gateway (httpSMS from an Android phone is still supported), in English, Twi, Ga, Ewe or Hausa. The four Ghanaian languages are machine drafts that still need a native speaker's check. Until the `smartcity-accra/<env>/sms` secret exists, texts are only logged.
- **Live data.** Air quality and weather come from Open-Meteo. City readings come from the zone gateways or the simulator.
- **Brand.** The team's SmartCity Accra brand kit (logo, colours) in one design kit, `frontend/design/`, with light and dark modes.

---

## Architecture

Both diagrams are draw.io files, drawn with draw.io's AWS icon set, in [`docs/architecture/`](docs/architecture/). To change one, open the `.drawio` file in draw.io ([app.diagrams.net](https://app.diagrams.net) or the desktop app), edit it, then File, Export as, PNG at 200% zoom over the `.png` beside it.

### Whole system

![SmartCity Accra, the whole system](docs/architecture/system-architecture.png)

A **Lambda architecture**. Readings from the 8 zone gateways (or the city simulator) go through AWS IoT Core into Kinesis. The **speed layer** sends each reading to the API in seconds, where Kalman filters (traffic, bins) and WLS (power grid) estimate the live state and raise alerts. The **batch layer** stores every reading in S3, and EMR runs the four MapReduce jobs over the history. A nightly job retrains the traffic forecast. One .NET 10 API serves both layers to one React web app made of a shell and 11 micro-frontends.

### Cloud (AWS)

![SmartCity Accra on AWS](docs/architecture/cloud-architecture.png)

Everything is Terraform in [`deploy/terraform/`](deploy/terraform/README.md), in af-south-1 (Cape Town) with IoT Core in eu-west-1 (Ireland), because IoT Core isn't offered in Cape Town ([ADR 0001](docs/adr/0001-iot-core-in-ireland.md)). Production and staging run on a Graviton app server, share one PostgreSQL instance with a database each, and each has its own CloudFront distribution. No server has a public address and only CloudFront can reach them. Keys live in Secrets Manager and each server reads them with its own role, so none is in the repo, an image or GitHub. It costs about $64 a month ([cost model](docs/finops/COST_MODEL.md)).

**Auto scaling is written and ready, not switched on yet.** [`autoscaling.tf`](deploy/terraform/autoscaling.tf) puts production on 1 to 4 servers in an Auto Scaling group behind an internal load balancer, adding a server when average CPU passes 50%. It goes live with one `terraform apply` and adds about $43 a month ([runbook](deploy/terraform/README.md#auto-scaling-production)).

### Free to run
- **Maps.** Drawn in the app from OpenStreetMap road data and OSRM routes, with no Google Maps key.
- **Air quality and weather.** Open-Meteo, no key.
- **Estimation.** WLS with bad-data detection for the grid, Kalman filters for traffic and bins (NumPy and C#).
- **Payments.** Paystack test keys, free.
- **Texts.** The MesoraBlocks SMS gateway. httpSMS from a team phone still works as a free fallback (set `provider` to `httpsms` in the SMS secret).

---

## MapReduce on AWS EMR

Four Hadoop Streaming jobs in [`analytics/mapreduce/`](analytics/mapreduce/) ran on EMR on 9 Dec 2026 over 3.5M generated Accra readings (EMR 7.14, 1 primary and 2 core Graviton nodes). Full run in [`docs/evidence/emr/`](docs/evidence/emr/README.md).

| Job | Time | Output records |
| --- | ---: | ---: |
| 1. Traffic hotspots (in-mapper combining and combiner) | 40.5 s | 960 |
| 2. Energy variance by feeder | 34.1 s | 192 |
| 3. Waste readiness | 34.1 s | 8 |
| 4. Traffic-aware waste dispatch (reduce-side join) | 38.1 s | 192 |

In-mapper combining cut Job 1's shuffle from 17.7 MB to 0.16 MB (99.1% less) with the same output. The results show on the staff screens (Overview, Ablations). More in the [ablation report](docs/MAPREDUCE_ABLATION_REPORT.md).

---

## Load test

A [k6 script](loadtest/README.md) plays residents opening the app and reading city data, climbing to 200 users over about 12 minutes. It only reads, so it is safe against production. Run on production (one server) on 15 Dec 2026 ([full report](loadtest/results/before/report.md)).

| Measure | Result |
| --- | ---: |
| Peak users | 200 |
| Requests | 87,598 in 13 min |
| Busiest minute | 218.8 requests a second |
| Failed requests | 17 (0.02%) |
| API p95 / p99 | 216 ms / 425 ms |
| Page p95 | 219 ms |
| Highest server CPU | 27% |
| Highest database CPU | 9% |

All three pass marks were met (under 1% failed, API p95 under 1.5 s, page p95 under 1 s). At this load the Auto Scaling group would stay at one server.

---

## How a change reaches production

1. **Branch and pull request.** Work on `feature/*` and open a PR into `development`. CI runs the .NET build and tests, frontend lint and tests, the Python tests and a secret scan (gitleaks). `CI passed` must be green to merge.
2. **Staging.** Merging into `development` deploys to [staging](https://d1gea2hkrsc6ge.cloudfront.net) and runs two smoke tests (through CloudFront, and every micro-frontend the registry lists).
3. **Production.** A PR from `development` into `main` is the release. Merging it deploys to [production](https://d3vufu5ydz0umg.cloudfront.net) after Mubarak approves it in the `production` environment, then runs the same smoke tests. Only `development` or `hotfix/*` may merge into `main`.

Other workflows. **Paystack keys** copies the payment keys into each environment (run by hand). **ML retrain** runs nightly and promotes a new traffic model only if it beats the live one.

---

## Run it locally

### 1. Analytics, Synthetic Data, Realism Validation, MapReduce & State Estimation (Python)
```bash
cd analytics
python -m venv .venv
# Windows: .venv\Scripts\activate   |   Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt

# Generate realistic Accra IoT data (sample=50k, medium=300k, large=3.5M+ for AWS EMR)
python -m generator.generate_accra_data --scale sample --out data/sample

# Validate synthetic data realism & generate presentation PNG charts
python -m validation.validate_realism --data-dir data/sample --out-dir ../docs/figures

# Run MapReduce ablations (Scale, Combiner/In-Mapper shuffle reduction, Key Skew)
python -m benchmarks.run_ablations --out-dir ../docs/figures

# Run full pytest suite (MapReduce + Combiner safety + State Estimation + Realism)
pytest -v
```

### 2. Backend API (C# / .NET 10)
```bash
cd backend
dotnet restore
dotnet build -c Release
dotnet test -c Release
dotnet run --project SmartCityAccra.Api   # http://localhost:8000 (OpenAPI at /openapi/v1.json)
```
Locally the API uses SQLite, logs texts instead of sending them and keeps payments off. On a developer machine the sign-in code shows on screen. To sign in as City Executive, start the API with your number in `Auth__BootstrapExecutives` (for example `Auth__BootstrapExecutives=0240000000 dotnet run --project SmartCityAccra.Api`), then open Overview, City simulator to feed it live readings (`Simulator__TickSeconds` sets the pace, `Simulator__Worker=off` turns it off).

### 3. Frontend (shell + 11 micro-frontends)
```bash
cd frontend
npm ci
npm run dev        # shell on http://localhost:3000, remotes on 3001-3011; needs the API from step 2
npm run test:ci    # federation, registry, route and button contract tests
npm run build      # production bundles for every workspace
```
See [`frontend/README.md`](frontend/README.md) for the remotes, roles and the responsive test.

---

## Documents

| Document | What it covers |
| --- | --- |
| [Technical report](docs/TECHNICAL_REPORT.md) | The full write-up |
| [Solution overview](docs/SOLUTION_OVERVIEW.md) ([PDF](docs/SmartCity_Accra_Solution_Overview.pdf)) | The problem and the solution in short |
| [End-to-end blueprint](docs/END_TO_END_BLUEPRINT.md) ([PDF](docs/SmartCity_Accra_Blueprint.pdf)) | How the parts fit together |
| [Data realism report](docs/DATA_REALISM_REPORT.md) | How the generated Accra data was checked |
| [MapReduce ablation report](docs/MAPREDUCE_ABLATION_REPORT.md) | Scale, combiner and key skew experiments |
| [Governance and ethics](docs/GOVERNANCE_AND_ETHICS.md) | Ubuntu governance, privacy and access by role |
| [Cost model](docs/finops/COST_MODEL.md) and [cost and sustainability](docs/COST_AND_SUSTAINABILITY.md) | What it costs on AWS |
| [Design spec](docs/design/SMARTCITY_DESIGN_SPEC.md) | Screens and flows |
| [Infrastructure runbook](deploy/terraform/README.md) | Building and running it on AWS |

---

## Team

<table>
  <tr>
    <td align="center" width="25%">
      <a href="https://github.com/Xenongt1"><img src="https://github.com/Xenongt1.png?size=120" width="80" alt="Mubarak"><br><b>Mubarak Tijani</b></a><br>
      <sub><code>Xenongt1</code></sub><br>
      <sub>Frontend PWA, UI &amp; AWS/DevOps</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/adjeibernardmarfo"><img src="https://github.com/adjeibernardmarfo.png?size=120" width="80" alt="Bernard"><br><b>Bernard Marfo Adjei</b></a><br>
      <sub><code>adjeibernardmarfo</code></sub><br>
      <sub>Backend (.NET 10), Data, MapReduce, State Estimation &amp; SMS sign-in</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/lnaikins"><img src="https://github.com/lnaikins.png?size=120" width="80" alt="Liza"><br><b>Liza Aikins</b></a><br>
      <sub><code>lnaikins</code></sub><br>
      <sub>Frontend screens, QA &amp; Testing</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/germainemil1"><img src="https://github.com/germainemil1.png?size=120" width="80" alt="Germain"><br><b>Germain Emil Allotey-Pappoe</b></a><br>
      <sub><code>germainemil1</code></sub><br>
      <sub>Governance, Technical Report &amp; Cost Model</sub>
    </td>
  </tr>
  <tr>
    <td valign="top"><sub><code>frontend/</code>, <code>.github/</code>, <code>deploy/</code>, AWS S3, EMR execution, EC2/CloudFront</sub></td>
    <td valign="top"><sub><code>backend/</code> (.NET 10 APIs, SMS sign-in), <code>analytics/generator/</code>, <code>analytics/mapreduce/</code>, <code>analytics/state_estimation/</code>, <code>analytics/benchmarks/</code></sub></td>
    <td valign="top"><sub>Resident and staff screens in <code>frontend/*-mf/</code>, dark mode, responsive and contract tests in <code>frontend/</code></sub></td>
    <td valign="top"><sub><code>docs/</code>, Ubuntu governance, privacy and access by role, FinOps cost model, technical report</sub></td>
  </tr>
</table>

---

## Repository Structure

```text
cc-group-1-prosit-3/
├── .github/                  # CI/CD workflows (ci, deploy, ML retrain, Paystack keys), CODEOWNERS
├── analytics/                # Python: synthetic data, realism validation, 4 MapReduce jobs,
│   ├── generator/            #   WLS/Kalman state estimators, ablation benchmarks, pytest suite
│   ├── mapreduce/
│   ├── state_estimation/
│   ├── validation/
│   ├── benchmarks/
│   └── tests/
├── backend/                  # C# / .NET 10 Minimal APIs (Auth/, Simulation/, Payments/, Sms/) + xUnit tests
├── data/geo/                 # Accra road routes (OSRM, OpenStreetMap) for the maps and 3D city
├── deploy/                   # Terraform (AWS), app server compose/proxy/deploy script, EMR and ML scripts
├── docs/                     # Architecture diagrams (draw.io), reports, figures, governance and cost docs, EMR evidence
├── frontend/                 # Webpack 5 Module Federation: shell/, 11 *-mf/ remotes, design/ kit
├── loadtest/                 # k6 load test, CloudWatch report script and saved results
└── scripts/                  # Accra road data builder, GitHub issue helpers
```
