# QA Test Report: SmartCity Accra

**QA lead:** @lnaikins · **Tested:** 15 December 2026 · **Code under test:** `development` at `6b0b051` (Merge PR #75), plus the QA fixes in this branch
**Environments:** local Docker stack (web `:5173`, API `:8000`, Postgres `:5432`) and staging (`https://d1gea2hkrsc6ge.cloudfront.net`, read-only checks)
**Covers:** QA issues #16, #17, #18 and #19

## 1. Summary

| Area | Result | Issue |
|---|---|---|
| Data realism, MapReduce unit tests and combiner safety | **Pass.** 76/76 tests, 85% coverage; 2 defects found, fixed and retested | #16 |
| .NET 10 API and state estimation | **Pass with open defects.** 81/81 xUnit tests, 86.85% line coverage; 74/74 endpoint probes plus 8 staff checks; 2 defects filed | #17 |
| Frontend PWA end-to-end | **Pass with open defects.** Lint, 14/14 tests, build of all 12 workspaces; 16/16 journey checks; offline test 7/8; 4 defects filed | #18 |
| AWS EMR output verification | **Blocked.** No EMR run has written output yet (see #12) | #19 |
| Staging regression (read-only) | **Pass.** 25/25 checks | #19 |

**Open critical bugs: 0.** Open bugs: 1 High (#84), 3 Medium (#85, #86, #87), 2 Low (#88, #89).

**Sign-off:** #16, #17 and #18 are signed off. Their tests ran, results are posted on the linked issues, and every defect that was not fixed is filed with steps to reproduce. #19 is **not** signed off. Its final sign-off waits on an EMR cluster run (#12), after which the comparison in section 5 must be re-run.

## 2. Data realism and MapReduce (#16; evidence on #1–#5)

### Commands

```bash
cd analytics
pytest -v --cov=.                       # 76 passed, total coverage 85%
python generator/generate_accra_data.py --scale medium --seed 42
python validate_realism.py ...          # realism_report.json
python run_ablations.py ...             # ablation_results.json
```

### Results

| Check | Result |
|---|---|
| Existing suite before QA | 19/19 passed, 82% coverage |
| New file `analytics/tests/test_mapreduce_edge_cases.py` | 57 tests, all pass |
| Full suite after QA | **76/76 passed, 85% coverage** |
| Realism re-run (medium, seed 42) vs `docs/figures/realism_report.json` | 17/17 values equal, `passed = true` |
| Ablation re-run vs `docs/figures/ablation_results.json` | 21/21 deterministic values equal; only the 14 timing fields differ, as expected |
| Job outputs vs `docs/figures/smartcity_mapreduce_outputs.json` | Medium scale (300k rows, seed 42) reproduces all 4 jobs exactly |
| Fixed jobs vs original code | Identical output on the sample (55k) and medium (300k) data, so the fixes change nothing on clean data |

### What the new tests cover

- **Corrupt lines.** Short rows, non-numeric fields, NaN and inf, negative counts and speeds, hour 24 or 99, fill above 100% or below 0. Each must be dropped and must never reach a reducer. Valid rows still parse.
- **Empty inputs.** Empty files and empty groups in all 4 jobs. The join needs both sides.
- **Waste latest-reading rule.** The latest reading wins in either order, and the 80% threshold is inclusive.
- **Skewed partitions.** About 70% of keys on one hot key, with 1, 3 and 17 partitions, and with in-mapper combining on and off. Combined results must equal the no-combiner results.
- **Streaming CLI pipes.** `--mode map | sort | --mode reduce` must equal the `--mode combine` and `--mode in_map` variants, run as real subprocesses. Empty input works for all 4 modules, malformed intermediate lines are skipped, and an unknown mode is rejected.

### Defects found and fixed in this branch (retested)

| # | Defect | Fix | Retest |
|---|---|---|---|
| D1 | All 4 parsers accepted NaN and inf, negative counts or speeds, hours above 23, and fill outside 0–100. A single NaN speed made `min_speed_kmh` come out as `inf`. | Parsers in `traffic_hotspots.py`, `energy_patterns.py`, `waste_readiness.py` and `waste_traffic_join.py` now drop such rows. | Edge-case tests pass; output on clean data is unchanged |
| D2 | Energy streaming wrote intermediate sums with 4 decimals and the voltage sum with only 2, so map→combine→reduce gave different means from map→reduce (for example, MADINA hour 10 mean kWh 5.644 vs 5.643). | Intermediates now keep full precision (`repr`). | Streaming combiner test passes |

**Note on exact combiner equality.** In memory, the energy job can differ by one unit in the last reported digit when a mean sits exactly on a rounding tie (for example, 221.075 V). This is floating-point addition order, not a logic error. The test therefore requires counts and anomaly flags to match exactly, and means and variance to match to the reported precision. Traffic and waste match exactly.

## 3. Backend API and state estimation (#17; evidence on #6–#9)

### Unit and integration tests

Command (run in `mcr.microsoft.com/dotnet/sdk:10.0`, the same steps as CI):

```bash
dotnet restore && dotnet format --verify-no-changes --no-restore
dotnet build --no-restore -c Release
dotnet test --no-restore --no-build -c Release -p:CollectCoverage=true \
  -p:CoverletOutputFormat=cobertura -p:Threshold=70 -p:ThresholdType=line -p:ThresholdStat=total
```

| Check | Result |
|---|---|
| Format check | Pass |
| Release build | 0 errors |
| Tests | **81 passed, 0 failed, 0 skipped** |
| Coverage | **Line 86.85%** (gate 70%) · branch 69.59% · method 94.08% |

### Endpoint testing against the running API

| Group | What was checked | Result |
|---|---|---|
| Read routes (20) | `/waste/bins`, `/waste/dispatch`, `/traffic/state`, `/energy/state`, `/analytics/summary\|mapreduce\|estimation\|ablations\|ml-forecast`, `/air/*`, `/city/live`, `/opendata/sdg11`, `/planning/scenarios`, `/proposals`, `/reports`, `/sms/status`, `/payments/config`, `/simulator`, `/shell/registry` | 200 |
| Unknown resources | Report, proposal, payment reference, bin, report status, air station, unknown route | 404 |
| Invalid payloads | Empty or malformed ingest (400), empty subscription (400), bad tier (400), unknown zone, report with a bad domain (400), empty scenario name (400), collect with no driver (400), bad SMS phone (400), unknown OTP challenge | Rejected as expected |
| Auth and roles | Sign-in with a citizen test number via OTP. Staff OTP is refused for numbers not on the staff list. Forged and missing tokens are refused (401). Demo preview is read-only (403 on writes). Audit and staff routes are refused for citizens, anonymous callers and a spoofed `X-User-Role` header. A real AMA session can read the audit trail, and a real driver session can collect a bin (200). | Pass |
| Telemetry ingest updates state | A waste reading of 97.5% moved the bin's Kalman-smoothed fill toward the reading (86 → between 86 and 97.5). An out-of-range reading of 150% was ignored. Traffic and energy readings were accepted. | Pass |
| Ingest does not break other routes | Dispatch, summary, traffic state and energy state all still return 200, and a full bin appears in the dispatch plan | Pass |
| **Total** | 74/74 automated probes, plus 8 manual checks with real local staff sessions | Pass, except the defects below |

Staff sessions were made by adding two test staff numbers to the **local** database only, and turning on dev codes in a local compose override. Nothing was changed on staging.

### Defects filed

- **#84 (High).** `POST /api/v1/telemetry/ingest` accepts anonymous readings, so fake sensor data can move live state and dispatch.
- **#88 (Low).** `POST /api/v1/air/readings` accepts a negative AQI.

## 4. Frontend PWA end-to-end (#18; evidence on #10–#11)

### Build checks

Run in `frontend/` after a clean `npm ci`:

| Command | Result |
|---|---|
| `npm run lint` (typecheck, all workspaces) | Pass |
| `npm run test:ci` (`node --test shell/tests/*.test.mjs`) | **14/14 pass** |
| `npm run build` (all 12 workspaces) | Pass. One warning: a 519 KiB chunk, mostly `lucide-react` |

The issue refers to `frontend/src/App.test.tsx` and Vitest. Since the Module Federation rewrite, the project's tests are the `node --test` suite above, so that is what was run.

### Journeys

Headless Chrome against `:5173` with `:8000`, using real OTP sessions for the driver, AMA admin and citizen:

| Journey | Checks | Result |
|---|---|---|
| Driver collect (`/waste/driver`) | The next stop shows with live data. **Mark done** saves through the API ("Saved. The bin now shows as empty"), and the counter goes from 0 of 3 to 1 of 3. | 5/5 |
| Subscriber (`/borlapass`, `/citizen/sms`) | BorlaPass loads live. SMS alert sign-up is confirmed ("Texts are on for East Legon"). | 4/4 |
| AMA dashboard (`/overview`, `/overview/ablations`, `/overview/audit`, `/waste/ops`, `/overview/alerts`) | Every page renders with the live badge | 6/6 |
| JavaScript exceptions | None | 1/1 |

There is no screen for creating a BorlaPass bin subscription (the app only calls `POST /api/v1/subscriptions` from tests). Subscriber sign-up was therefore tested through SMS alerts in the browser, and through the API for bin subscriptions.

### Offline fallback and recovery

| Step | Result |
|---|---|
| API stops while the driver screen is open: Mark done shows "No signal", and the counter still advances | Pass |
| Reload while the API is down: a clean "The menu could not load" notice with **Try again** | Pass |
| Reload while the API is down: labelled sample data shows | **Fail (#86)** |
| API back: **Try again** recovers and the live badge returns | Pass |

### Defects filed

- **#85 (Medium).** Driver **Mark done** reports "No signal, saved on the phone" even when the server refused the request (for example 403), and nothing is actually queued to send later.
- **#86 (Medium).** With the API down, the shell cannot load its menu, so no screen opens with sample data.
- **#87 (Medium).** The phone field's `maxLength` cuts pasted numbers: "024 123 4567" is cut short, and "+233 24 123 4567" becomes the wrong number.
- **#89 (Low).** An unknown `/overview/*` address shows a blank page.

**Minor observation, not filed.** After the local API restarted, its session key changed. **Try again** reloads the menu but does not check the session again, so the driver briefly saw the resident home page. Staging uses a fixed signing key, so this only affects local runs.

## 5. Full regression and EMR verification (#19)

### Staging (read-only)

| Check | Result |
|---|---|
| `/health`, 16 API read routes, and 5 app pages (`/`, `/overview`, `/waste/driver`, `/borlapass`, `/citizen`) | 200 |
| `/api/v1/audit` and `/api/v1/staff` with a spoofed `X-User-Role: ama_official` header | Refused |
| Unknown report | 404 |
| Demo preview sign-in | 200 |
| **Total** | **25/25 pass** |

### EMR outputs

**Status: blocked, not verified.**

- **Schema and values.** Staging's `GET /api/v1/analytics/mapreduce` has the same schema as the local job output for all 4 jobs (8 keys, the same columns, and 10, 10, 8 and 8 rows). Its values are also equal.
- **Why they are equal.** The values match because staging serves the seeded local result, not an EMR result. `runtime_sec` is 0.465, which is a local run time. The Deploy workflow step "Seed analytics results the API serves (only where EMR hasn't written yet)" confirms that no EMR output exists yet.
- **No direct access.** QA has no read access to the data-lake bucket in the deploy account, so S3 could not be checked directly.
- **What finishes the check.** Once #12 runs the EMR steps, compare `s3://<datalake>/output/api/smartcity_mapreduce_outputs.json` and each `output/emr/<run>/job*` with the local medium-scale output, using the same comparison as above.

### Regression checklist

| Flow | Local | Staging |
|---|---|---|
| Driver collect | Pass | Pages and API read |
| Subscriber (SMS alerts, BorlaPass) | Pass | Pages and API read |
| AMA dashboard | Pass | Pages and API read |
| Telemetry ingest → state → dispatch | Pass (open: #84) | Not written to (read-only) |
| State estimation (Kalman and WLS unit tests, estimation endpoint) | Pass | `/analytics/estimation` 200 |
| MapReduce jobs 1–4 | Pass | Seeded result only |

## 6. Open defects

| Issue | Severity | Area | Summary |
|---|---|---|---|
| #84 | High | Backend | Telemetry ingest accepts anonymous readings |
| #85 | Medium | Frontend | Driver "No signal" shown for server refusals; nothing queued |
| #86 | Medium | Frontend | No offline menu fallback, so sample data is unreachable on reload |
| #87 | Medium | Frontend | Phone field cuts pasted numbers |
| #88 | Low | Backend | Negative AQI accepted |
| #89 | Low | Frontend | Blank page for unknown `/overview/*` |

When a fix merges, re-run the matching check above and note the result on the bug issue.
