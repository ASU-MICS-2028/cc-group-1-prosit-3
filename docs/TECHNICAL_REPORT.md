# SmartCity Accra

## Technical report

ICS 534 Cloud Computing · Prosit 3 · Group 1 · Ashesi University<br>
Mubarak Tijani, Bernard Marfo Adjei, Liza Aikins and Germain Emil Allotey-Pappoe<br>
10 December 2026

## 1. Executive summary

SmartCity Accra combines historical analytics with near-real-time estimates for traffic, waste collection and electricity distribution. An AWS EMR run processed 3.5 million synthetic readings. For the traffic hotspot job, in-mapper combining plus a Hadoop combiner reduced measured shuffle bytes by 99.1%, while both variants produced 960 output records and ran in about 40 seconds. Controlled estimator tests detected a simulated Makola meter anomaly, reduced traffic count error during packet loss, and estimated time to a waste bin's fill threshold.

The pilot is modeled at **$75.14/month** on AWS with continuous telemetry and nightly batch processing. A scheduled pilot is estimated at **$34.35/month** with weekly batches. The batch-compute electricity model gives **0.43 kg CO₂e/month** for nightly runs under the stated assumptions. Operational benefit claims in this report come from synthetic data and simplified simulations.

## 2. Lambda architecture

The batch layer stores historical readings in Amazon S3 and runs Hadoop Streaming jobs on transient EMR. The job outputs summarize hot traffic windows, energy variance, waste readiness and cross-domain dispatch opportunities. The live path sends gateway batches through AWS IoT Core, Kinesis and Firehose to S3. The speed-layer algorithms use recent readings to estimate feeder demand, traffic counts and bin fill. Together they provide historical context and current indicators for the serving layer.

The .NET 10 API and PostgreSQL serving layer support the React PWA's municipal, driver and subscriber workflows. Batch outputs serve historical views and model inputs. The waste workflow can use bin fill urgency alongside historical congestion to choose inspection and pickup windows. The deployment shares one Graviton EC2 host for production and staging, with separate origins and RDS for persisted state. The live wiring and release checks are tracked in the deployment and QA issues. [Infrastructure runbook](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/blob/development/deploy/terraform/README.md) · [Release QA](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/19).

## 3. Synthetic data realism

The published validation run evaluated 299,960 records over eight zones. The traffic rush peaks at 07:00–09:00 and 17:00–20:00 each exceeded twice the overnight trough. Speed and volume correlated at −0.829, and the validator recorded 716 malformed traffic packets. Figure 1 shows both the daily profile and why popular zones can concentrate reducer work.

![Figure 1. Synthetic traffic by hour and zone](figures/realism_traffic.png)

**Figure 1.** Mean vehicle counts by hour and record volumes by zone.

In Figure 2, East Legon's residential demand rises in the evening, while the load–voltage correlation is −0.618. Simulated load variance was 6.30 kWh² in Makola and 0.86 kWh² in East Legon. These figures reflect the generator's load and loss assumptions.

![Figure 2. Synthetic energy demand and variance](figures/realism_energy.png)

**Figure 2.** Residential and commercial load profiles and feeder variance by zone.

Waste readings stayed between 0% and 100%. Makola had 16.9% of readings at or above 75% fill, compared with 15.9% in East Legon. Figure 3 compares the distributions across neighborhoods. The checks establish internal consistency with the intended profiles. Calibrating the generator against city telemetry remains a field-pilot task. [Validation report](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/blob/development/docs/DATA_REALISM_REPORT.md) · [Recorded validation statistics](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/blob/development/docs/figures/realism_report.json).

![Figure 3. Synthetic waste fill by zone](figures/realism_waste.png)

**Figure 3.** Smart-bin fill distributions across the modeled zones.

## 4. MapReduce jobs and ablations

The hotspot job groups traffic observations by intersection and hour. The energy job aggregates smart-meter readings and computes zone-level variance by hour. The waste job summarizes zone readiness from fill measurements. The cross-domain job tags each input as traffic or waste, pairs records by zone and hour at the reducer, and ranks dispatch windows using waste pressure and historical congestion.

### 4.1 Measured AWS EMR run

On 9 December 2026, EMR cluster `j-02484431LMMU84R8PV4Y` used release 7.14.0 and one primary plus two core m6g.xlarge nodes in Cape Town. Each of the five steps completed. The cluster auto-terminated after processing 2 million traffic, 750,000 waste and 750,000 energy input rows across the run.

| EMR step | Time (s) | Map outputs | Shuffle bytes | Reduce outputs |
| --- | ---: | ---: | ---: | ---: |
| Traffic hotspots, in-mapper + combiner | 40.5 | 7,680 | 163,409 | 960 |
| Traffic hotspots, plain mapper | 38.1 | 1,990,190 | 17,668,606 | 960 |
| Energy variance | 34.1 | 1,536 | 56,293 | 192 |
| Waste readiness | 34.1 | 750,000 | 8,699,228 | 8 |
| Traffic-aware waste dispatch | 38.1 | 2,740,190 | 17,492,305 | 192 |

Job 1's shuffle fell by 99.08%. The optimized step took 2.4 seconds longer in this run. The step timings include startup overhead, and a single pair of runs cannot establish a runtime effect. Equal output counts establish cardinality. The local benchmark separately reports numerical equivalence for the tested comparison. [EMR run and raw counters](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/tree/development/docs/evidence/emr).

### 4.2 Local ablation and scale

Figure 4 summarizes two local tests. In-mapper aggregation lowered estimated serialized shuffle from 4,846.81 to 135.01 KB, a 97.21% decrease. Replacing the zone key with an intersection–hour key lowered the busiest reducer's load relative to the four-reducer mean from 1.628 to 1.064. The local shuffle proxy and the EMR network counter measure different environments.

![Figure 4. Combiner and key-skew ablations](figures/ablation_combiner_and_skew.png)

**Figure 4.** Local comparison of estimated shuffle volume and reducer load under alternative mapper and key designs.

Figure 5 shows that the sequential implementation remained faster at all three local input sizes. From 10,000 to 150,000 rows, sequential time grew from 0.0091 to 0.1522 s, while process-based MapReduce stayed near 1 s (1.0051 to 1.0173 s). The small-input results are consistent with fixed process overhead. A larger repeated experiment is needed to locate a crossover point. [Local ablation data](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/blob/development/docs/figures/ablation_results.json).

![Figure 5. Local sequential and parallel scaling](figures/ablation_scaling.png)

**Figure 5.** Wall time and throughput for the sequential and local process-based runs.

### 4.3 Why a raw average is unsafe in a combiner

For one key, suppose mapper A sees values 10 and 20 and mapper B sees 90. Averaging the two partial means gives (15 + 90) / 2 = 52.5. The correct answer is (10 + 20 + 90) / 3 = 40. The partial means lost their different group sizes.

Emit (sum, count) from each mapper. A emits (30, 2) and B emits (90, 1). The merge adds the two coordinates, giving (120, 3), and the final reducer divides 120 by 3. Coordinate-wise addition is associative and commutative, and (0, 0) is its identity. Each record starts as (value, 1), so every regrouping increments the count once per record and carries the sum of the same inputs. The result is valid even when Hadoop skips the combiner or runs it more than once. The reducer divides only when the final count is positive. Floating-point summation can differ in the last bits, so output comparisons should account for rounding.

## 5. State estimation experiments

The published estimator benchmark and the four deterministic regression checks use different fixtures. Figures 6 and 7 reproduce the published benchmark plots. Figure 8 shows prefix-by-prefix estimates from the waste regression fixture. [Published metrics](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/blob/development/docs/figures/state_estimation_metrics.json) · [Regression fixtures](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/blob/development/analytics/tests/test_state_estimation.py).

### 5.1 Energy

Weighted least squares fits feeder loads to the substation total, downstream meters and voltage-implied loads, weighting observations by inverse noise variance. In the published benchmark, WLS flagged Makola and Madina and estimated a 17.85% system loss (Figure 6). In the four-feeder regression fixture, Makola reports 11.0 kW against a 22.0 kW synthetic reference. The estimator returns 15.79 kW and flags Makola with a normalized residual of 3.19 (threshold 2.5). The global residual statistic for that fixture was 23.587. Recall, false positives and attribution of technical and non-technical losses require a broader evaluation.

![Figure 6. WLS feeder loads and anomaly flags](figures/state_estimation_energy_wls.png)

**Figure 6.** Reference, metered and estimated load by feeder, with flagged anomalies marked.

### 5.2 Traffic

The traffic Kalman filter tracks count and trend and predicts forward through missing packets. In the published benchmark (Figure 7), the raw and filtered count RMSEs were 7.081 and 5.431 vehicles, respectively, a reported 23.31% reduction. That benchmark fell short of the 30% target in issue #7. In the seeded regression fixture, 23 of 120 packets were missing. Raw and filtered RMSE on the same 97 timestamps were 7.361 and 4.657 vehicles (36.7% lower). The two fixtures show that improvement depends on the input series. The published signal simulation estimated 23.06 versus 52.38 seconds of delay under adaptive versus fixed timing. The model assumes different base delays for the two policies.

![Figure 7. Traffic Kalman filter with missing observations](figures/state_estimation_traffic_kalman.png)

**Figure 7.** Published traffic benchmark with the synthetic reference, received readings and Kalman estimates.

### 5.3 Waste

The waste filter estimates fill and fill velocity. In the eight-reading Makola fixture it estimated **75.08% fill**, **5.01 percentage points per hour**, and **1.98 hours to 85%**, triggering dispatch under the four-hour rule (Figure 8). The published 12-bin route comparison selected five eligible bins and reduced modeled distance from 27.76 to 23.11 km (16.74%). The comparison uses straight-line segment distances and the routes serve different numbers of bins. Estimating fleet savings requires road-network and field validation.

![Figure 8. Waste Kalman fill estimate and threshold forecast](figures/state_estimation_waste_kalman.png)

**Figure 8.** The last filter state projected to the 85% target under a constant fill-rate assumption.

### 5.4 Traffic forecast

The published gradient-boosted forecast used 2,137 training and 535 test samples. It achieved a mean absolute error of 0.659 vehicles against 2.821 for a persistence baseline, a 76.64% reduction on this synthetic test split (Figure 9). [Forecast metrics](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/blob/development/docs/figures/ml_forecast_metrics.json).

![Figure 9. Traffic forecast versus persistence](figures/ml_traffic_forecast_vs_baseline.png)

**Figure 9.** Mean absolute error and root mean squared error for the forecast and baseline.

## 6. Operating cost, sustainability and governance

The baseline covers the app and NAT EC2 hosts, RDS PostgreSQL, always-on telemetry and 30 transient EMR runs. The fallback reduces the telemetry and app window to 120 hours per month and schedules four EMR runs. The 50% cut caps spend at $37.57/month against the modeled $34.35. In the associated electricity model, reducing batch frequency from 30 to four runs lowers batch-compute emissions from 0.434 to 0.058 kg CO₂e/month. The cost appendix gives the service breakdown, assumptions, scheduling tradeoffs and reconciliation process. [Cost and sustainability appendix](COST_AND_SUSTAINABILITY.md).

A field pilot should publish aggregated zone-level outputs and keep identifiable subscriber and location data in restricted operational systems. Role-based access and human review of routing and feeder alerts support accountability. Evaluate dispatch coverage and service equity across neighborhoods, including areas with intermittent connectivity. [Governance and ethics](GOVERNANCE_AND_ETHICS.md).

## 7. Evidence and release status

The repository contains the EMR step summary, shuffle counters and sample outputs. The report's AWS console screenshots are tracked in issue #34. Add the cluster summary, completed steps, counter comparison and S3 output views when they are available. The pilot still needs release QA and field validation before any claims about municipal outcomes. [Report issue #14](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/14) · [Console evidence issue #34](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/issues/34).
