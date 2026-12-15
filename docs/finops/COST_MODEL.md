# SmartCity Accra: cost model

For the FinOps section of the report (#14) and the deck (#15). These are AWS on-demand list prices for **af-south-1 (Cape Town)**, plus eu-west-1 (Ireland) for IoT Core. They were pulled from the AWS Price List API on 9 Dec 2026. A month is 730 hours. Every resource carries the tag `Project=smartcity-accra`, which is an active cost-allocation tag, so Cost Explorer can show real spend from 10 Dec onward (filter by that tag).

## 1. What runs all the time (the platform as deployed)

| Component | What we run | Unit price | Per month |
|---|---|---|---|
| App server (production + staging) | 1 × EC2 t4g.small (Graviton) | $0.0217 / h | $15.84 |
| App server disk | 30 GB gp3 | $0.1047 / GB-month | $3.14 |
| Outbound internet (NAT) | 1 × t4g.nano fck-nat instance | $0.0054 / h | $3.94 |
| NAT disk and public IP | 8 GB gp3 + 1 public IPv4 | $0.1047 / GB-month, $0.005 / h | $4.49 |
| Database | RDS PostgreSQL 17, db.t4g.micro, Single-AZ | $0.021 / h | $15.33 |
| Database storage | 20 GB gp3 (autoscaling to 50 GB) | $0.151 / GB-month | $3.02 |
| Database password | Secrets Manager (RDS-managed secret) | $0.40 / secret-month | $0.40 |
| Telemetry stream | Kinesis Data Streams, 1 provisioned shard | $0.024 / shard-hour | $17.52 |
| **Fixed total** | | | **≈ $63.70** |

Backups (3 days) and Performance Insights (7 days) fall within the free allowance. CloudFront, its VPC origins, 10 alarms, 3 dashboards, Lambda and the budget are all within the free tier at our traffic.

### Production auto scaling (once `autoscaling.tf` is applied)

Prices from the AWS Price List API for af-south-1, 15 Dec 2026. Staging keeps the original server above.

| Component | What we run | Unit price | Per month |
|---|---|---|---|
| Load balancer | 1 internal Application Load Balancer | $0.03 / h + $0.0095 / LCU-hour | ≈ $21.90 + LCUs |
| Production server (always 1) | EC2 t4g.small | $0.0217 / h | $15.84 |
| Its disk | 30 GB gp3 | $0.1047 / GB-month | $3.14 |
| Detailed monitoring | 1-minute EC2 metrics, about 7 per server | $0.30 / metric-month | ≈ $2.10 |
| **Added, always on** | | | **≈ $43** |
| Each extra server while scaled out (up to 3) | t4g.small + disk + monitoring | ≈ $0.029 / h | ≈ $21 if kept all month |

Servers run in unlimited credit mode, so a long burst above the t4g baseline costs $0.04 per vCPU-hour on top.

## 2. What we pay for only when it's used

| Component | Unit price | Our usage | Per month |
|---|---|---|---|
| IoT Core messages (eu-west-1) | $1.00 per million | 8 gateways × 1 batch / 5 s, 24/7 = 4.2 M | $4.20 (24/7) / cents (demo only) |
| IoT Core connectivity | $0.08 per million connection-minutes | 8 × 43,800 min = 0.35 M | $0.03 |
| IoT rule actions | $0.15 per million | 4.2 M | $0.63 |
| Kinesis PUT payload units | $0.014 per million | ~25 M readings | $0.35 |
| Firehose to S3 | per GB ingested | < 2 GB (gzip) | < $0.10 |
| S3 data lake | ~$0.0274 / GB-month (Cape Town Standard) | < 2 GB; raw telemetry expires after 90 days | < $0.10 |
| Cross-region transfer, Ireland → Cape Town | ~$0.02 / GB | < 1 GB | < $0.05 |
| Athena (open-data export, ad-hoc queries) | $5 per TB scanned | MBs per day | < $0.05 |
| CloudWatch Logs | ~$0.50+ / GB ingested | < 0.5 GB | < $0.50 |
| **EMR batch run** | m6g.xlarge: EC2 $0.2032 / h + EMR $0.039 / h, billed per second | 3 nodes × ~15 min per run (start-up + 5 steps) | **≈ $0.20 per run** |

The measured run on 9 Dec (cluster `j-02484431LMMU84R8PV4Y`, 3.5M rows) took 34–41 s per step. Start-up time dominates. A nightly run would cost about $6 a month.

## 3. Total

| Scenario | Per month |
|---|---|
| Platform idle (no simulator), no EMR | ≈ $64 |
| Demo period: simulator a few hours a day, a few EMR runs | ≈ $65 |
| Simulator 24/7 + nightly EMR | ≈ $75 |
| Production auto scaling on, idle (1 server) | ≈ $107 |
| Group credit budget in the brief | $500 |

The course runs to mid-December, so the real bill will be a fraction of one month. The AWS Budget alert (50 / 80 / 100% of $60, plus a forecast alert) emails Mubarak.

## 4. Design choices that cut the bill

| Choice | Instead of | Saving per month |
|---|---|---|
| CloudFront VPC origins straight to the EC2 instance | Application Load Balancer (~$0.03 / h + LCUs in Cape Town) | ≈ $20–25 |
| fck-nat on a t4g.nano | Managed NAT Gateway ($0.06 / h + $0.06 / GB in Cape Town) | ≈ $40 |
| Production and staging on one server (Docker Compose, ports 80 / 8081) | Two servers or ECS services | ≈ $16–20 |
| Graviton (arm64) for EC2, RDS, EMR and Lambda | x86 equivalents | ~20% on compute |
| Transient EMR cluster that terminates itself | Long-running cluster (3 × $0.24 / h = $530 / month) | ≈ $520 |
| S3 gateway endpoint for EMR and the server | S3 traffic through the NAT | data-processing charges |
| Lifecycle rules (raw telemetry 90 days, logs 30 days) | Keep everything | storage grows slowly |
| Postgres for live state | Timestream (not offered in Cape Town anyway) | n/a |

## 5. At city scale (estimate, for the scaling discussion)

These numbers assume Accra at a realistic first phase: 10,000 sensors behind 100 edge gateways, each gateway sending one batch every 10 s.

| Component | Change | Per month |
|---|---|---|
| IoT Core | 100 gateways × 8,640 batches/day ≈ 26 M messages | ≈ $26 + rules $4 |
| Kinesis | 2–4 shards (≈ 100k readings/min) | $35–70 |
| API | 2 × t4g.medium behind CloudFront, or ECS Fargate | ≈ $60–90 |
| Database | db.t4g.medium Multi-AZ, 100 GB | ≈ $130 |
| S3 + Athena | ~150 GB raw / month (gzip), Glacier after 90 days | ≈ $10 |
| EMR | nightly, 5 nodes × 30 min | ≈ $35 |
| **Total** | | **≈ $300–370 / month** |

That's about GH₵ 4,500–5,500 a month at roughly GH₵ 15 to the dollar. The revenue model (24/7 waste subscriptions) can be set against this figure.

## 6. Sustainability notes

- **Graviton:** AWS says Graviton uses up to 60% less energy than comparable x86 instances for the same work. Every compute layer here uses it.
- **Short-lived batch:** EMR exists only while jobs run, about 15 minutes per run, so nothing idles overnight.
- **Edge batching:** gateways send one MQTT message per zone per tick instead of one per sensor, which means fewer messages and less radio time for battery sensors.
- **Data minimisation:** raw readings expire after 90 days, and open data is published only as zone-level hourly aggregates.

## 7. How to get the real numbers for the report

Cost Explorer → filter by tag `Project = smartcity-accra` → group by Service, daily, from 9 Dec. Tag data appears about 24 hours after activation, so it's available from 10 Dec.
