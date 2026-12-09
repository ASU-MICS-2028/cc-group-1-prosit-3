# EMR run, 9 Dec 2026

Cluster `j-02484431LMMU84R8PV4Y`: EMR 7.14.0, 1 primary + 2 core m6g.xlarge (Graviton), af-south-1. The cluster terminated itself after the last step.
Input: 3.5M generated readings in `s3://smartcity-accra-datalake-659500703236/raw/batch/large/` (traffic 2M, waste 750k, energy 750k).
Run with `deploy/emr/run_pipeline.sh`.

| Step | Time | Map output records | Reduce shuffle bytes | Output records |
|---|---|---|---|---|
| Job 1 traffic hotspots (in-mapper combining + combiner) | 40.5 s | 7,680 | 163,409 | 960 |
| Job 1 ablation, plain mapper, no combiner | 38.1 s | 1,990,190 | 17,668,606 | 960 |
| Job 2 energy variance (in-mapper combining) | 34.1 s | 1,536 | 56,293 | 192 |
| Job 3 waste readiness | 34.1 s | 750,000 | 8,699,228 | 8 |
| Job 4 traffic-aware waste dispatch (reduce-side join) | 38.1 s | 2,740,190 | 17,492,305 | 192 |

**Combiner ablation:** in-mapper combining cut Job 1's shuffle from 17.7 MB to 0.16 MB, 99.1% less, with the same 960 output records. Wall time is about the same at this size, because start-up dominates each step. The saving in network traffic grows with the data.

Files: `emr_run_summary.json` (step timings), `steps-*.json` and `cluster-*.json` (raw EMR API output), `shuffle_counters.txt` (Hadoop counters from the step logs), `sample-*.tsv` (first lines of each output).
