<h1 align="center">SmartCity Accra: IoT, State Estimation &amp; MapReduce Platform</h1>

<p align="center">
  <b>ICS 534 Cloud Computing · Prosit 3 · Group 1 · Ashesi University</b><br>
  An integrated urban intelligence platform tackling <b>Traffic Congestion</b>, <b>Smart Waste ("Uber for Waste")</b>,<br>
  and <b>Energy Grid Inefficiency</b> across Accra using AWS EMR MapReduce, State Estimation, a .NET 10 API and a React micro-frontend web app.
</p>

<p align="center">
  <b>Live:</b> <a href="https://d3vufu5ydz0umg.cloudfront.net">Production</a> · <a href="https://d1gea2hkrsc6ge.cloudfront.net">Staging</a> · Infrastructure runbook: <a href="deploy/terraform/README.md"><code>deploy/terraform/README.md</code></a> · EMR evidence: <a href="docs/evidence/emr/README.md"><code>docs/evidence/emr/</code></a>
</p>

<p align="center">
  <img alt=".NET 10" src="https://img.shields.io/badge/.NET-10.0-512bd4?style=flat-square">
  <img alt="React 18 Module Federation" src="https://img.shields.io/badge/React_18-Module_Federation-1565c0?style=flat-square">
  <img alt="AWS EMR MapReduce" src="https://img.shields.io/badge/AWS_EMR-MapReduce-e65100?style=flat-square">
  <img alt="Zero Paid APIs" src="https://img.shields.io/badge/API_keys-zero_paid_APIs-2e7d32?style=flat-square">
  <!-- status:badge --><img alt="Issues" src="https://img.shields.io/badge/issues-0_of_19_closed-d4a72c?style=flat-square"><!-- /status:badge -->
  <img alt="Deadline" src="https://img.shields.io/badge/deadline-13_Dec_2026-b03a2e?style=flat-square">
</p>

<p align="center">
  <a href="#team">Team</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#progress">Progress</a> ·
  <a href="#whats-left-by-person">What's left</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#repository-structure">Structure</a>
</p>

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
      <sub>Backend (.NET 10), Data, MapReduce &amp; State Estimation</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/lnaikins"><img src="https://github.com/lnaikins.png?size=120" width="80" alt="Liza"><br><b>Liza Aikins</b></a><br>
      <sub><code>lnaikins</code></sub><br>
      <sub>QA &amp; Testing Lead (Unit, Integration, E2E &amp; Regression)</sub>
    </td>
    <td align="center" width="25%">
      <a href="https://github.com/germainemil1"><img src="https://github.com/germainemil1.png?size=120" width="80" alt="Germain"><br><b>Germain Emil Allotey-Pappoe</b></a><br>
      <sub><code>germainemil1</code></sub><br>
      <sub>Security, Governance &amp; Docs</sub>
    </td>
  </tr>
  <tr>
    <td valign="top"><sub><code>frontend/</code>, <code>.github/</code>, <code>deploy/</code>, AWS S3, EMR execution, EC2/CloudFront</sub></td>
    <td valign="top"><sub><code>backend/</code> (.NET 10 APIs), <code>analytics/generator/</code>, <code>analytics/mapreduce/</code>, <code>analytics/state_estimation/</code>, <code>analytics/benchmarks/</code></sub></td>
    <td valign="top"><sub><code>backend/SmartCityAccra.Tests/</code>, <code>analytics/tests/</code>, <code>frontend/src/**/*.test.tsx</code>, E2E &amp; regression sign-off on all PRs</sub></td>
    <td valign="top"><sub><code>docs/</code>, Ubuntu governance, privacy/RBAC, FinOps cost model, technical report &amp; slide deck</sub></td>
  </tr>
</table>

Reviews rotate **Mubarak → Bernard → Liza → Germain → Mubarak**. Branch flow is strictly `feature/*` → `development` → `main` with `CI passed` required on every PR. Every feature update is handed to **Liza (`@lnaikins`)** for unit, integration, E2E, and regression sign-off before completion.

---

## Architecture

SmartCity Accra uses a **Lambda Architecture** combining **AWS EMR MapReduce (Batch Layer)** for city-scale historical analytics and **State Estimation + C# .NET 10 APIs (Speed Layer)** for real-time decisions:

```mermaid
flowchart LR
    Sim["Simulated Accra IoT Sensors\n(Traffic, Smart Bins, Smart Meters)"]
    S3["AWS S3 Data Lake\n(3.5M+ Raw Sensor Readings)"]
    EMR["AWS EMR MapReduce (Batch Layer)\nJobs 1-4 + Combiners + Skew Partitioner"]
    SE["State Estimation Engine (Speed Layer)\nWLS Grid Estimator + Kalman Traffic/Waste"]
    API["C# .NET 10 API (Serving Layer)\nWaste Dispatch · Subscriptions · AMA Intel"]
    PWA["React 18 Module Federation shell\n11 micro-frontends (city ops, citizen apps, open data)"]

    Sim --> S3 --> EMR --> API
    Sim --> SE --> API
    API --> PWA
```

### Zero Paid API Keys
Every component is 100% open-source and free to run locally or on AWS:
- **Maps & Routing:** OpenStreetMap + Leaflet (no Google Maps key).
- **Energy State Estimation:** Weighted Least Squares (WLS) with $\chi^2$ bad-data/loss detection (`pandapower` / pure NumPy).
- **Traffic & Waste State Estimation:** Kalman Filter (`filterpy` / pure NumPy) under sensor noise & packet dropouts.
- **24/7 Bin Subscriptions:** Mock Mobile Money (MTN MoMo / Telecel Cash) checkout flow.

---

## Progress

<!-- status:progress -->
**0.0%** · **0/19 project issues closed**

░░░░░░░░░░░░░░░░░░░░

Updated **09 Dec 2026** · [Latest progress runs](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/actions/workflows/project-progress.yml). Each issue in the project scope counts once. Open and in-review issues remain below. GitHub refreshes the run summary on pushes, issue closures and reopenings, and PR status changes.

| Part | Focus | Closed | Open issues |
| --- | :---: | :---: | --- |
| **A · Synthetic Data & Realism Validation** | IoT & Data Quality | ![0/2](https://img.shields.io/badge/0%2F2-closed-9aa0a6?style=flat-square) | [#1](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/1) [#2](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/2) |
| **B · AWS EMR MapReduce & Ablations** | Core Graded (40%) | ![0/3](https://img.shields.io/badge/0%2F3-closed-9aa0a6?style=flat-square) | [#3](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/3) [#4](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/4) [#5](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/5) |
| **C · State Estimation (Energy, Traffic, Waste)** | AI/ML Optimization | ![0/2](https://img.shields.io/badge/0%2F2-closed-9aa0a6?style=flat-square) | [#6](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/6) [#7](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/7) |
| **D · C# .NET 10 Backend API & Route Tests** | System Integration | ![0/2](https://img.shields.io/badge/0%2F2-closed-9aa0a6?style=flat-square) | [#8](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/8) [#9](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/9) |
| **E · React PWA (Driver, Subscriber, AMA)** | User Experience | ![0/2](https://img.shields.io/badge/0%2F2-closed-9aa0a6?style=flat-square) | [#10](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/10) [#11](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/11) |
| **F · AWS Cloud, EMR Execution & CI/CD** | Cloud Engineering | ![0/1](https://img.shields.io/badge/0%2F1-closed-9aa0a6?style=flat-square) | [#12](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/12) |
| **G · QA, Unit, Integration, E2E & Regression Testing** | Quality & Sign-Off | ![0/4](https://img.shields.io/badge/0%2F4-closed-9aa0a6?style=flat-square) | [#16](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/16) [#17](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/17) [#18](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/18) [#19](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/19) |
| **H · Governance, Cost Model, Report & Deck** | Ubuntu & Delivery | ![0/3](https://img.shields.io/badge/0%2F3-closed-9aa0a6?style=flat-square) | [#13](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/13) (⏳ [PR #23](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/pull/23)) [#14](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/14) [#15](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/15) |

⏳ means an open pull request references the issue. To close an issue, verify its acceptance steps, link the evidence and record Liza's testing sign-off for any feature update. Carry the closing reference into the default-branch release PR or close the verified issue explicitly.
<!-- /status:progress -->

---

## What's left, by person

<!-- status:people -->
Find your name, expand each issue card, and follow the acceptance steps. Reference the issue in development PRs. GitHub uses `Closes #<number>` for automatic closure when the PR targets and merges into the default branch. [View your assigned issues on GitHub](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues?q=is%3Aopen+assignee%3A%40me).

<sub><img alt="a pull request for it is open" src="https://img.shields.io/badge/-in_review-1f4e79?style=flat-square"> a pull request for it is open &nbsp; <img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> code is ready; owner verifies and closes &nbsp; <img alt="partial evidence exists; owner finishes" src="https://img.shields.io/badge/-partly_done-d4a72c?style=flat-square"> partial evidence exists; owner finishes &nbsp; <img alt="not started" src="https://img.shields.io/badge/-to_do-9aa0a6?style=flat-square"> not started &nbsp; <img alt="start today" src="https://img.shields.io/badge/-start_now-b03a2e?style=flat-square"> start today</sub>

| | Person | Open | Ready to verify | Not started | Jump to |
| :---: | --- | :---: | :---: | :---: | --- |
| <img src="https://github.com/Xenongt1.png?size=60" width="28"> | **Mubarak Tijani** · Frontend PWA, UI & AWS/DevOps | 3 | 0 | 3 | [Mubarak's issues](#xenongt1) |
| <img src="https://github.com/adjeibernardmarfo.png?size=60" width="28"> | **Bernard Marfo Adjei** · Backend (.NET 10), Data, MapReduce & State Estimation Lead | 9 | 9 | 0 | [Bernard's issues](#adjeibernardmarfo) |
| <img src="https://github.com/lnaikins.png?size=60" width="28"> | **Liza Aikins** · QA & Testing Lead (Unit, Integration, E2E & Regression) | 4 | 0 | 4 | [Liza's issues](#lnaikins) |
| <img src="https://github.com/germainemil1.png?size=60" width="28"> | **Germain Emil Allotey-Pappoe** · Security, Governance, Docs & Presentation | 3 | 1 | 2 | [Germain's issues](#germainemil1) |

### How to pick up an issue

```bash
git switch development && git pull
git switch -c feature/10-driver-map
# ... complete the steps on your card and run tests ...
git add -A && git commit -m "feat: implement driver map (#10)"
git push -u origin feature/10-driver-map
gh pr create --base development --fill   # include: Closes #10
```

<h3 id="xenongt1"><img src="https://github.com/Xenongt1.png?size=60" width="32" align="center"> Mubarak Tijani</h3>

Frontend PWA, UI & AWS/DevOps · [`Xenongt1`](https://github.com/Xenongt1) · **3 open** · [Assigned issues on GitHub](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues?q=is%3Aopen+assignee%3AXenongt1)

<details>
<summary><img alt="start today" src="https://img.shields.io/badge/-start_now-b03a2e?style=flat-square"> <b>#10 · React 19 PWA: Waste Driver Map ('Uber for Waste') & Subscriber Portal</b></summary>

| | |
| --- | --- |
| **What it is** | Interactive Accra Leaflet/OpenStreetMap view showing live smart bins (Green/Amber/Red), traffic-aware pickup queue, 'Collect Bin' action, and Resident 24/7 Subscription portal. |
| **Why it matters** | Core citizen & driver user experience demonstrating the subscription revenue model and live dispatch. |
| **Already done** | Backend API contract & OpenAPI endpoints are ready on `/api/v1/waste/*` and `/api/v1/subscriptions`. |
| **Where to work** | `frontend/src/pages/DriverMap.tsx`, `frontend/src/pages/SubscriberPortal.tsx` |
| **How to run** | `cd frontend && npm ci && npm run dev` |
| **Done when** | Driver can view bins on Accra map, accept optimized route, mark bin collected; Subscriber can pick a 24/7 plan; Vitest coverage >=70%. |

**Steps**

1. Scaffold Vite + React 19 + TS + Tailwind 4 + `leaflet` / `react-leaflet` in `frontend/`.
2. Connect to `GET /api/v1/waste/bins`, `GET /api/v1/waste/dispatch`, and `POST /api/v1/waste/bins/{id}/collect`.
3. Add Subscriber 24/7 MoMo mock checkout connected to `POST /api/v1/subscriptions`.
4. Add Vitest component tests covering Driver & Subscriber flows.

[Open issue #10 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/10)

</details>

<details>
<summary><img alt="start today" src="https://img.shields.io/badge/-start_now-b03a2e?style=flat-square"> <b>#11 · React 19 PWA: AMA SmartCity Operations & MapReduce Dashboard</b></summary>

| | |
| --- | --- |
| **What it is** | Unified AMA dashboard displaying Traffic Hotspots (Top-10 intersections + adaptive signal status), Energy Grid WLS voltage/loss alerts, Waste Zone readiness, and MapReduce ablation metrics. |
| **Why it matters** | Gives city officials real-time + batch visibility across all 3 urban systems in one view. |
| **Already done** | Backend serves `/api/v1/traffic/state`, `/api/v1/energy/state`, and `/api/v1/analytics/summary`. |
| **Where to work** | `frontend/src/pages/AmaDashboard.tsx` |
| **How to run** | `cd frontend && npm run test:ci && npm run build` |
| **Done when** | Dashboard renders all 3 domains cleanly on desktop and mobile with offline fallback banner. |

**Steps**

1. Build Traffic Hotspot chart, Energy Feeder Loss cards, and Waste Zone readiness table.
2. Display SDG 11 impact KPIs (commute delay reduction, energy loss flagged, overflow prevented).
3. Verify `npm run lint`, `npm run test:ci`, and `npm run build` pass.

[Open issue #11 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/11)

</details>

<details>
<summary><img alt="not started" src="https://img.shields.io/badge/-to_do-9aa0a6?style=flat-square"> <b>#12 · AWS S3 + AWS EMR MapReduce Cluster Run & Production Deploy</b></summary>

| | |
| --- | --- |
| **What it is** | Upload the 3.5M+ row synthetic Accra dataset to S3, run all 4 Hadoop Streaming MapReduce jobs on AWS EMR, capture execution logs/timings, and deploy the app stack on AWS. |
| **Why it matters** | Proves real cloud MapReduce execution on AWS EMR and provides live URL + cluster timings for the ablation study. |
| **Already done** | Ready-to-run EMR step scripts in `deploy/emr/submit_emr_jobs.ps1` and `deploy/emr/submit_emr_jobs.sh`. |
| **Where to work** | `deploy/emr/`, `deploy/docker-compose.yml`, `.github/workflows/deploy.yml` |
| **How to run** | `./deploy/emr/submit_emr_jobs.sh <s3-bucket> <cluster-id>` |
| **Done when** | All 4 EMR steps complete with SUCCEEDED status, S3 outputs & screenshots are saved in `docs/evidence/emr/`, and staging URL is live. |

**Steps**

1. Create S3 bucket and upload `analytics/data/raw/` + `analytics/mapreduce/`.
2. Launch AWS EMR cluster (Hadoop Streaming) and run all 4 steps + combiner/skew ablation steps.
3. Save EMR console screenshots, step durations, and S3 output samples into `docs/evidence/emr/`.
4. Deploy Dockerized backend + frontend to EC2/CloudFront and record live URL in README.

[Open issue #12 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/12)

</details>

<h3 id="adjeibernardmarfo"><img src="https://github.com/adjeibernardmarfo.png?size=60" width="32" align="center"> Bernard Marfo Adjei</h3>

Backend (.NET 10), Data, MapReduce & State Estimation Lead · [`adjeibernardmarfo`](https://github.com/adjeibernardmarfo) · **9 open** · [Assigned issues on GitHub](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues?q=is%3Aopen+assignee%3Aadjeibernardmarfo)

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#1 · Synthetic Accra IoT Generator (Traffic, Waste Bins, Smart Meters)</b></summary>

| | |
| --- | --- |
| **What it is** | Configurable generator producing 50k (CI) up to 3.5M+ rows across Accra zones (Circle, Makola, East Legon, Osu, Madina, Spintex, Airport, Tema). |
| **Why it matters** | Proves MapReduce at real urban scale without hardware costs; feeds both local pipes and AWS EMR. |
| **Already done** | Generator implemented in `analytics/generator/generate_accra_data.py` with realistic rush-hour, market-day, feeder-loss, and packet-dropout profiles. |
| **Where to work** | `analytics/generator/generate_accra_data.py` |
| **How to run** | `python -m analytics.generator.generate_accra_data --scale medium --out analytics/data/raw` |
| **Done when** | Medium (300k+) and EMR-scale (3.5M+) datasets generate cleanly and pass QA sign-off from @lnaikins. |

**Steps**

1. Run generator at `--scale sample` and verify CSV schemas for traffic, waste, and energy.
2. Generate the full benchmark dataset (`--scale large`) and upload raw files to S3.
3. Hand off to @lnaikins to verify malformed-record rate and missing-packet simulation.

[Open issue #1 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/1)

</details>

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#2 · Synthetic Data Realism Validation & Statistical Plots</b></summary>

| | |
| --- | --- |
| **What it is** | Automated realism audit comparing generated Accra distributions against urban baselines (bimodal rush-hour traffic, evening residential energy peak & ~40% feeder losses, Makola vs East Legon waste fill curves). |
| **Why it matters** | Proves synthetic data is statistically grounded and produces clean PNG charts for the PPT and report. |
| **Already done** | Validation & plotting suite implemented in `analytics/validation/validate_realism.py`. |
| **Where to work** | `analytics/validation/validate_realism.py`, `docs/figures/` |
| **How to run** | `python -m analytics.validation.validate_realism --data-dir analytics/data/sample --out-dir docs/figures` |
| **Done when** | All statistical assertions pass, high-res realism PNG figures are verified, and @lnaikins signs off. |

**Steps**

1. Run `validate_realism.py` and inspect every generated PNG in `docs/figures/`.
2. Confirm bimodal traffic peaks (07:00–09:00 and 17:00–20:00) and evening energy load peak.
3. Hand off to @lnaikins for QA verification and link results.

[Open issue #2 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/2)

</details>

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#3 · MapReduce Jobs 1–3: Traffic Hotspots, Energy Variance & Waste Readiness</b></summary>

| | |
| --- | --- |
| **What it is** | Three Hadoop Streaming Python MapReduce jobs with In-Mapper Combining (`(sum, count)` and `(sum, sum_sq, count)`) plus Top-10 congested intersections. |
| **Why it matters** | Core graded requirement: demonstrates reusable MapReduce patterns, combiner safety, and composite keys. |
| **Already done** | Implemented in `analytics/mapreduce/` with pytest unit & combiner-associativity tests. |
| **Where to work** | `analytics/mapreduce/traffic_hotspots.py`, `energy_patterns.py`, `waste_readiness.py` |
| **How to run** | `pytest analytics/tests/test_mapreduce.py -v` |
| **Done when** | All 3 jobs pass local pipe execution, AWS EMR execution on S3, and QA sign-off from @lnaikins. |

**Steps**

1. Run `pytest analytics/tests/test_mapreduce.py -v` and confirm combiner associativity tests pass.
2. Verify Job 2 correctly flags high-variance / high-loss feeders.
3. Hand off to @lnaikins for edge-case & regression sign-off (#16).

[Open issue #3 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/3)

</details>

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#4 · MapReduce Job 4 (Original Cross-Domain): Traffic-Aware Waste Dispatch Join</b></summary>

| | |
| --- | --- |
| **What it is** | Reduce-side join combining Traffic hourly congestion profiles with Waste zone fill pressure on `(zone_id, hour_of_day)` to rank optimal truck dispatch windows. |
| **Why it matters** | Original cross-domain MapReduce job solving a problem neither dataset can answer alone. |
| **Already done** | Implemented in `analytics/mapreduce/waste_traffic_join.py` with unit tests. |
| **Where to work** | `analytics/mapreduce/waste_traffic_join.py` |
| **How to run** | `pytest analytics/tests/test_mapreduce.py -k join -v` |
| **Done when** | Join outputs ranked dispatch windows per Accra zone, integrates into the C# backend, and passes @lnaikins QA sign-off. |

**Steps**

1. Inspect map-side source tagging (`traffic` vs `waste`) and reduce-side pairing.
2. Verify Circle and Makola dispatch windows avoid 07:00–09:00 and 17:00–19:00 peaks.
3. Hand off to @lnaikins for integration verification (#16).

[Open issue #4 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/4)

</details>

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#5 · MapReduce Ablation & Benchmark Suite (Scale, Combiner, Key Skew)</b></summary>

| | |
| --- | --- |
| **What it is** | Quantitative ablations comparing sequential vs MapReduce scaling, no-combiner vs combiner vs in-mapper combining shuffle bytes, and naive key vs composite key under Circle/Makola skew. |
| **Why it matters** | Provides hard numbers and charts proving why MapReduce is needed and what each optimization contributes. |
| **Already done** | Benchmark runner and plotting implemented in `analytics/benchmarks/run_ablations.py`. |
| **Where to work** | `analytics/benchmarks/run_ablations.py`, `docs/figures/ablation_*.png` |
| **How to run** | `python -m analytics.benchmarks.run_ablations --out-dir docs/figures` |
| **Done when** | Ablation CSV/JSON tables and PNG charts are generated, paired with AWS EMR timings, and verified by @lnaikins. |

**Steps**

1. Run local ablations and record shuffle-byte reduction (%) and skew load-balance ratio.
2. Add AWS EMR cluster timing rows from Mubarak's EMR run into the comparison table.
3. Hand off to @lnaikins for reproducibility verification (#16).

[Open issue #5 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/5)

</details>

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#6 · Energy Grid State Estimation (WLS + Bad-Data / Loss Detection)</b></summary>

| | |
| --- | --- |
| **What it is** | Weighted Least Squares (WLS) state estimator (with optional `pandapower` backend and pure-NumPy WLS fallback) estimating feeder voltage/load and detecting technical/non-technical losses via chi-square residuals. |
| **Why it matters** | Directly addresses Accra's 40% distribution energy loss even when smart meters are noisy or drop offline. |
| **Already done** | Implemented in `analytics/state_estimation/energy_wls.py` with unit tests. |
| **Where to work** | `analytics/state_estimation/energy_wls.py` |
| **How to run** | `pytest analytics/tests/test_state_estimation.py -k energy -v` |
| **Done when** | WLS estimator achieves >90% fault/unmetered-load detection recall on noisy synthetic feeders and generates diagnostic plots. |

**Steps**

1. Run unit tests and inspect estimated vs true bus voltages and normalized residuals.
2. Verify bad-data injection (e.g., 35% unmetered tap on Makola feeder) is localized accurately.
3. Export latest feeder state estimates for the C# API.

[Open issue #6 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/6)

</details>

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#7 · Traffic & Waste Kalman State Estimators + Adaptive Signal / Route Efficiency</b></summary>

| | |
| --- | --- |
| **What it is** | Kalman Filter estimating corridor traffic density/travel time under packet dropouts (plus adaptive green-light split controller) and 1D Kalman Filter tracking smart-bin fill velocity & hours-to-85% full. |
| **Why it matters** | Delivers measurable urban efficiency gains (reduced intersection delay and zero overflowing subscriber bins). |
| **Already done** | Implemented in `analytics/state_estimation/traffic_kalman.py` and `waste_kalman.py`. |
| **Where to work** | `analytics/state_estimation/traffic_kalman.py`, `analytics/state_estimation/waste_kalman.py` |
| **How to run** | `pytest analytics/tests/test_state_estimation.py -v` |
| **Done when** | Kalman RMSE beats raw noisy sensor readings by >30% and adaptive timing reduces simulated intersection delay. |

**Steps**

1. Run Kalman filter tests under 20% packet dropout and verify RMSE improvement.
2. Verify traffic-aware waste route ordering reduces total km compared to fixed daily routes.
3. Export efficiency comparison numbers for the report.

[Open issue #7 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/7)

</details>

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#8 · C# .NET 10 API: Smart Bins, Waste Driver Dispatch & 24/7 Subscriptions</b></summary>

| | |
| --- | --- |
| **What it is** | ASP.NET Core Minimal APIs for live smart bins, driver dispatch queue, traffic-aware route generation, bin-emptied confirmation, and 24/7 MoMo mock subscription management. |
| **Why it matters** | Powers the 'Uber for Waste' driver and resident subscriber workflows with strict C# type safety. |
| **Already done** | Implemented in `backend/SmartCityAccra.Api/` with services, DTO records, and route tests. |
| **Where to work** | `backend/SmartCityAccra.Api/Endpoints/WasteEndpoints.cs`, `Services/WasteDispatchService.cs` |
| **How to run** | `dotnet test backend/SmartCityAccra.sln` |
| **Done when** | Every Waste and Subscription route (GET/POST) is tested with xUnit WebApplicationFactory and passes >=70% coverage. |

**Steps**

1. Verify `GET /api/v1/waste/bins`, `GET /api/v1/waste/dispatch`, `POST /api/v1/waste/bins/{id}/collect`, and `POST /api/v1/subscriptions`.
2. Verify validation rejects invalid fill levels, unknown zones, or bad subscription tiers (HTTP 400/404).
3. Export OpenAPI spec for the React frontend.

[Open issue #8 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/8)

</details>

<details>
<summary><img alt="code is ready; owner verifies and closes" src="https://img.shields.io/badge/-implemented,_verify_%26_close-2e7d32?style=flat-square"> <b>#9 · C# .NET 10 API: Traffic State, Energy Grid State & MapReduce Analytics Endpoints</b></summary>

| | |
| --- | --- |
| **What it is** | ASP.NET Core endpoints serving real-time Traffic/Energy state estimates, sensor telemetry ingestion (with offline batch replay), and AWS EMR MapReduce reduced outputs + SDG 11 summary. |
| **Why it matters** | Unifies the Lambda Architecture Serving Layer so the AMA Dashboard reads both batch (EMR) and speed (live state) views. |
| **Already done** | Implemented in `backend/SmartCityAccra.Api/Endpoints/TrafficEndpoints.cs`, `EnergyEndpoints.cs`, `AnalyticsEndpoints.cs`. |
| **Where to work** | `backend/SmartCityAccra.Api/Endpoints/` |
| **How to run** | `dotnet test backend/SmartCityAccra.sln` |
| **Done when** | All Traffic, Energy, Telemetry Ingest, and Analytics endpoints pass route integration tests. |

**Steps**

1. Test `GET /api/v1/traffic/state`, `GET /api/v1/energy/state`, `POST /api/v1/telemetry/ingest`, and `GET /api/v1/analytics/summary`.
2. Verify telemetry ingestion updates live bin/traffic/energy state immediately.
3. Confirm `dotnet format --verify-no-changes` and Release build pass with zero warnings.

[Open issue #9 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/9)

</details>

<h3 id="lnaikins"><img src="https://github.com/lnaikins.png?size=60" width="32" align="center"> Liza Aikins</h3>

QA & Testing Lead (Unit, Integration, E2E & Regression) · [`lnaikins`](https://github.com/lnaikins) · **4 open** · [Assigned issues on GitHub](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues?q=is%3Aopen+assignee%3Alnaikins)

<details>
<summary><img alt="start today" src="https://img.shields.io/badge/-start_now-b03a2e?style=flat-square"> <b>#16 · QA: Data Realism, MapReduce Unit & Combiner-Safety Verification</b></summary>

| | |
| --- | --- |
| **What it is** | End-to-end QA verification of the synthetic Accra generator, realism checks, all 4 MapReduce jobs, combiner associativity proofs, and ablation reproducibility (#1–#5). |
| **Why it matters** | Guarantees our MapReduce outputs, shuffle-reduction claims, and synthetic data realism are defect-free before EMR submission and presentation. |
| **Already done** | Initial unit tests exist in `analytics/tests/test_mapreduce.py` (74% coverage). |
| **Where to work** | `analytics/tests/test_mapreduce.py`, `analytics/validation/validate_realism.py` |
| **How to run** | `cd analytics && pytest -v --cov=. --cov-report=term-missing` |
| **Done when** | All edge cases (corrupt lines, empty inputs, skew partitions, exact combiner equivalence) are tested, results posted on #1–#5, and sign-off recorded. |

**Steps**

1. Run `pytest -v --cov=.` and add edge-case tests for malformed CSV rows, empty streams, and CLI `--mode` streaming pipes.
2. Re-run `validate_realism.py` and `run_ablations.py` to independently confirm numbers and plots.
3. Record test evidence on issues #1–#5, flag any failures, and retest fixes before signing off.

[Open issue #16 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/16)

</details>

<details>
<summary><img alt="start today" src="https://img.shields.io/badge/-start_now-b03a2e?style=flat-square"> <b>#17 · QA: State Estimation & C# .NET 10 Backend API Route & Regression Testing</b></summary>

| | |
| --- | --- |
| **What it is** | Unit, integration, boundary, and regression testing across Energy WLS, Traffic/Waste Kalman estimators, and every C# .NET 10 API route (#6–#9). |
| **Why it matters** | Ensures every backend endpoint handles valid payloads, bad inputs (400/404), and state updates reliably without breaking existing flows. |
| **Already done** | Starter tests exist in `backend/SmartCityAccra.Tests/SmartCityRouteTests.cs` (76.17% line coverage) and `analytics/tests/test_state_estimation.py`. |
| **Where to work** | `backend/SmartCityAccra.Tests/`, `analytics/tests/test_state_estimation.py` |
| **How to run** | `dotnet test backend/SmartCityAccra.sln -c Release -p:CollectCoverage=true -p:Threshold=70` |
| **Done when** | Every API route and estimator boundary case is verified in dev, regression checks pass, and sign-off is linked on #6–#9. |

**Steps**

1. Test every endpoint (`GET/POST /api/v1/waste/*`, `/subscriptions`, `/traffic/state`, `/energy/state`, `/telemetry/ingest`, `/analytics/summary`) with valid and invalid payloads.
2. Verify telemetry ingestion updates live bin/traffic/energy state and doesn't break dispatch or summary routes.
3. Record pass/fail results on PRs/issues #6–#9, flag defects, and retest fixes before sign-off.

[Open issue #17 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/17)

</details>

<details>
<summary><img alt="not started" src="https://img.shields.io/badge/-to_do-9aa0a6?style=flat-square"> <b>#18 · QA: Frontend PWA End-to-End Workflow Testing (Driver, Subscriber, AMA)</b></summary>

| | |
| --- | --- |
| **What it is** | Component, integration, and live dev-environment E2E testing of the React 19 PWA connected to the .NET 10 API (#10–#11). |
| **Why it matters** | Confirms drivers can collect bins, subscribers can activate 24/7 MoMo plans, and AMA officials see live state without UI regressions. |
| **Already done** | Starter Vitest suite exists in `frontend/src/App.test.tsx` (76.38% line coverage). |
| **Where to work** | `frontend/src/App.test.tsx`, dev environment (`http://localhost:5173` + `:8000`) |
| **How to run** | `cd frontend && npm run lint && npm run test:ci && npm run build` |
| **Done when** | All 3 user journeys (Driver, Subscriber, AMA Dashboard) + offline fallback banner pass E2E testing in dev and are signed off on #10–#11. |

**Steps**

1. Run backend (`:8000`) and frontend (`:5173`) together in dev and walk through Driver collect, Subscriber signup, and AMA Dashboard views.
2. Stop the backend temporarily to verify the offline fallback banner behaves cleanly and recovers on refresh.
3. Expand Vitest tests for any untested UI states, log results on #10–#11, and retest fixes.

[Open issue #18 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/18)

</details>

<details>
<summary><img alt="not started" src="https://img.shields.io/badge/-to_do-9aa0a6?style=flat-square"> <b>#19 · QA: Pre-Release Full-Stack Regression, AWS EMR Verification & Final Sign-Off</b></summary>

| | |
| --- | --- |
| **What it is** | Final pre-submission regression matrix covering all 3 domains, AWS EMR S3 outputs (#12), CI green checks, and end-to-end demo rehearsal sign-off. |
| **Why it matters** | Prevents last-minute regressions before Sunday's deadline and gives the team documented QA sign-off evidence for the technical report. |
| **Already done** | CI enforces automated test & 70% coverage gates on every PR. |
| **Where to work** | `docs/QA_TEST_REPORT.md`, linked PRs & issues |
| **How to run** | `Execute full backend + analytics + frontend test suites and staging E2E checklist` |
| **Done when** | Full regression checklist passes with zero open critical bugs, EMR outputs are verified, and final QA sign-off is published in `docs/QA_TEST_REPORT.md`. |

**Steps**

1. Verify all 4 AWS EMR MapReduce step outputs in S3 match local expected schemas and values.
2. Run full regression across Driver, Subscriber, AMA Dashboard, Telemetry Ingest, and State Estimation.
3. Publish final test summary and sign-off in `docs/QA_TEST_REPORT.md` for Germain to include in the report.

[Open issue #19 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/19)

</details>

<h3 id="germainemil1"><img src="https://github.com/germainemil1.png?size=60" width="32" align="center"> Germain Emil Allotey-Pappoe</h3>

Security, Governance, Docs & Presentation · [`germainemil1`](https://github.com/germainemil1) · **3 open** · [Assigned issues on GitHub](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues?q=is%3Aopen+assignee%3Agermainemil1)

<details>
<summary><img alt="a pull request for it is open" src="https://img.shields.io/badge/-in_review-1f4e79?style=flat-square"> <b>#13 · Ubuntu Smart City Governance, Privacy & Algorithmic Accountability Doc</b></summary>

| | |
| --- | --- |
| **What it is** | Community governance framework covering AMA & East Legon / Makola stakeholder oversight, IoT device auth & encryption, citizen data rights, and explainable state-estimation alerts. |
| **Why it matters** | Directly addresses the Community Engagement & Democratic AI Governance rubric (20–25%). |
| **Already done** | Architecture and data schemas are documented in `docs/ARCHITECTURE.md`. |
| **Where to work** | `docs/GOVERNANCE_AND_ETHICS.md` |
| **How to run** | `Review against Prosit 3 rubric checklist` |
| **Done when** | Document covers democratic oversight, informal-settlement inclusion, IoT security controls, and traditional-leader integration. |

**Steps**

1. Document role-based access control (Driver, Subscriber, AMA Official, Auditor).
2. Specify how subscriber location/billing data is protected and anonymized before MapReduce.
3. Detail the 24/7 waste subscription equity tier for low-income / informal settlements.

[Open issue #13 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/13)

</details>

<details>
<summary><img alt="not started" src="https://img.shields.io/badge/-to_do-9aa0a6?style=flat-square"> <b>#14 · FinOps Cost Model, Sustainability Analysis & Final Technical Report</b></summary>

| | |
| --- | --- |
| **What it is** | Consolidated SmartCity Accra technical report combining Lambda Architecture, MapReduce ablation numbers, State Estimation results, AWS EMR/EC2 monthly budget model, and carbon footprint. |
| **Why it matters** | Primary written deliverable tying technical engineering to real Accra operational feasibility. |
| **Already done** | Ablation figures, realism plots, and state estimation metrics auto-generate into `docs/figures/`. |
| **Where to work** | `docs/TECHNICAL_REPORT.md`, `docs/COST_AND_SUSTAINABILITY.md` |
| **How to run** | `Verify all figures in `docs/figures/` are embedded and cross-referenced` |
| **Done when** | Report is complete, proofread, and exported to PDF before Sunday feature freeze. |

**Steps**

1. Embed realism validation plots, MapReduce ablation charts, and WLS/Kalman estimation plots.
2. Build itemized monthly AWS cost estimate (S3, ephemeral EMR, EC2, RDS) + 50% budget-cut fallback.
3. Include worked combiner-safety proof (why raw avg fails vs `(sum, count)`).

[Open issue #14 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/14)

</details>

<details>
<summary><img alt="not started" src="https://img.shields.io/badge/-to_do-9aa0a6?style=flat-square"> <b>#15 · Final Presentation Slide Deck & End-to-End Demo Script</b></summary>

| | |
| --- | --- |
| **What it is** | Polished slide deck for technical and non-technical audiences plus a timed 8-minute live demo script (EMR MapReduce -> State Estimation -> Uber-for-Waste Driver/Subscriber -> AMA Dashboard). |
| **Why it matters** | Ensures a crisp, persuasive final presentation on Sunday. |
| **Already done** | High-res charts in `docs/figures/` ready to drop into slides. |
| **Where to work** | `docs/presentation/DEMO_SCRIPT.md` |
| **How to run** | `Rehearse full 8-minute walkthrough with all 4 teammates` |
| **Done when** | Slides finalized, demo script timed, and backup recorded video ready in case of live network issues. |

**Steps**

1. Structure slides: Problem -> Lambda Architecture -> Data Realism -> MapReduce Ablations -> State Estimation -> Live App Demo -> Governance & Cost.
2. Assign speaking sections equally across Mubarak, Bernard, Liza, and Germain.
3. Run one full timed rehearsal on Saturday evening.

[Open issue #15 on GitHub →](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/15)

</details>

<!-- /status:people -->

---

## Quick Start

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

### 3. Frontend (shell + 11 micro-frontends)
```bash
cd frontend
npm ci
npm run dev        # shell on http://localhost:3000, remotes on 3001-3011; needs the API from step 2
npm run test:ci    # federation, registry, route and button contract tests
npm run build      # production bundles for every workspace
```
See [`frontend/README.md`](frontend/README.md) for the remotes, roles and the responsive test.

### 4. Push Issues to GitHub (One-Time Setup)
```bash
python -m scripts.create_github_issues
python -m scripts.update_readme
```

---

## Repository Structure

```text
cc-group-1-prosit-3/
├── .github/                  # CI/CD workflows (ci.yml, deploy.yml, readme-status.yml), CODEOWNERS
├── analytics/                # Python: synthetic data, realism validation, 4 MapReduce jobs,
│   ├── generator/            #   WLS/Kalman state estimators, ablation benchmarks, pytest suite
│   ├── mapreduce/
│   ├── state_estimation/
│   ├── validation/
│   ├── benchmarks/
│   └── tests/
├── backend/                  # C# / .NET 10 Minimal APIs + xUnit route integration tests
├── deploy/                   # Terraform (AWS), app server compose/proxy/deploy script, EMR and ML scripts
├── docs/                     # Issue cards YAML, figures for PPT/report, governance & cost docs
├── frontend/                 # Webpack 5 Module Federation: shell/, 11 *-mf/ remotes, design/ kit
└── scripts/                  # GitHub issue seeder & README status auto-updater
```
