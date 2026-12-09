# SmartCity Accra — MapReduce Ablations, Combiner Safety & State Estimation Report

> **Evaluated on:** `299,960` synthetic Accra IoT records (`150,000` traffic, `74,960` waste, `75,000` energy) using Hadoop Streaming-compatible Python jobs ([`analytics/mapreduce/`](../analytics/mapreduce/)) and AWS EMR step scripts ([`deploy/emr/submit_emr_jobs.ps1`](../deploy/emr/submit_emr_jobs.ps1)).

---

## 1. Why MapReduce? Four Jobs Across Three Urban Domains

| Job | Key | Reduced Output | Role in SmartCity Accra |
| --- | --- | --- | --- |
| **Job 1 · Traffic Hotspots** | `(intersection_id, hour)` | `avg`, `max` vehicles, `min` speed + Top-10 hotspots | Feeds AMA congestion planning & ML features |
| **Job 2 · Energy Variance Mining** | `(neighbourhood_id, hour)` | `mean` kWh, `variance` kWh, `mean` voltage, anomaly flag | Flags high-loss / unmetered feeders (`15` anomaly hours detected) |
| **Job 3 · Waste Zone Readiness** | `zone_id` | Latest reading per bin + `% bins >= 80%` | Triggers zone-level driver dispatch |
| **Job 4 · Cross-Domain Join (Original)** | `(zone_id, hour)` | Reduce-side join of Traffic speed + Waste fill pressure | Recommends optimal low-congestion waste collection windows |

All 4 jobs executed locally over 299,960 rows in **0.465 seconds** (`960` traffic profiles, `15` flagged energy anomalies, `8` waste zones).

---

## 2. Combiner Safety Proof & In-Mapper Combining Ablation

### Mathematical Justification (Why Raw Average Fails)
A combiner is only safe when the aggregation function is **associative and commutative**. Computing an average directly in a combiner fails on uneven partitions:
- Partition A: `[10, 20]` → naive avg `15.0`
- Partition B: `[90]` → naive avg `90.0`
- Naive combiner-of-averages: `(15.0 + 90.0) / 2 = 52.5` (**WRONG** — true mean is `(10 + 20 + 90) / 3 = 40.0`).

Instead, our jobs emit **sufficient statistics**—`(sum, count, min_speed, max_veh)` for Job 1 and `(sum_kwh, sum_kwh_sq, sum_voltage, count)` for Job 2 (computing variance via $\text{Var}(X) = E[X^2] - (E[X])^2$). Unit test `test_combiner_associativity_proof_and_naive_avg_counterexample` enforces this in CI.

### Ablation 1: Network Shuffle Reduction (`150,000` Traffic Records)

| Configuration | Records Shuffled | Shuffle Size (KB) | Map Time (ms) | Exact Match? |
| --- | :---: | :---: | :---: | :---: |
| No Combiner | `149,284` | `4,846.81 KB` | `144.9 ms` | Baseline |
| **In-Mapper Combining** | **`3,841`** | **`135.01 KB`** | **`100.4 ms`** | **Yes (`true`)** |
| **Improvement** | **-97.43%** | **-97.21%** | **-30.7%** | — |

---

## 3. Accra Key-Skew & Partitioner Ablation (`R = 4` Reducers)

Because central Accra hubs (*Circle*, *Makola*) generate far more readings than residential zones, partitioning by `zone_id` alone overloads a single straggler reducer:

| Partitioning Strategy | Reducer Loads (`R = 4`) | Max-to-Mean Skew Ratio |
| --- | --- | :---: |
| Naive `zone_id` key | `[41,252, 60,744, 13,781, 33,507]` | `1.628×` (severe straggler) |
| **Composite `(intersection_id, hour)` key** | **`[39,666, 39,692, 37,591, 32,335]`** | **`1.064×` (balanced)** |

![MapReduce Combiner and Skew Ablation](figures/ablation_combiner_and_skew.png)

---

## 4. Honest Scaling Trade-Off (When MapReduce Is — and Isn't — Needed)

| Input Rows | Sequential Python (s) | Parallel 4-Worker MapReduce (s) | Throughput (MR rows/s) |
| :---: | :---: | :---: | :---: |
| `10,000` | `0.0091 s` | `1.0051 s` | `9,949` |
| `50,000` | `0.0535 s` | `0.9823 s` | `50,903` |
| `150,000` | `0.1522 s` | `1.0173 s` | `147,455` |

**Key Finding:** Below ~150k rows, process/cluster startup overhead (~1s locally; ~1–2 min on AWS EMR) outweighs compute time, so a single machine is faster. MapReduce becomes essential at **city-wide multi-million-row / multi-GB scale** (e.g., `3.5M+` daily readings across Accra intersections, meters, and smart bins) where horizontal HDFS/S3 scaling, fault tolerance, and -97% shuffle reduction dominate.

![MapReduce Scaling Ablation](figures/ablation_scaling.png)

---

## 5. State Estimation & ML Forecast Results

| Component | Metric | Result |
| --- | --- | --- |
| **Energy WLS State Estimation** | Flagged high-loss feeders | Correctly localized **`MAKOLA`** & **`MADINA`** (`17.85%` system loss) |
| **Traffic Kalman Filter (20% packet dropouts)** | RMSE vs. noisy raw sensor | **`5.431` vs `7.081` (-23.31% RMSE)** |
| **Adaptive Traffic Signal Control** | Mean intersection delay | **`23.06s` vs `52.38s` fixed (-55.97% delay)** |
| **Smart Waste Dispatch** | Collection route distance | **`23.11 km` vs `27.76 km` fixed (-16.74% distance)** |
| **ML Traffic Forecast (`HistGradientBoosting`)** | MAE vs. naive persistence baseline | **`0.659` vs `2.821` (-76.64% MAE; beats baseline)** |

![Energy WLS State Estimation](figures/state_estimation_energy_wls.png)
![Traffic Kalman State Estimation](figures/state_estimation_traffic_kalman.png)
![ML Forecast vs Baseline](figures/ml_traffic_forecast_vs_baseline.png)
