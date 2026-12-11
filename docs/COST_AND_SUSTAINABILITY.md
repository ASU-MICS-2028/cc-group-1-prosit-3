# SmartCity Accra cost and sustainability

ICS 534 Cloud Computing · Prosit 3 · Group 1 · 10 December 2026

## Monthly AWS budget

The continuous pilot models **$75.14 per month** before taxes and credits. The scheduled pilot models **$34.35 per month**, a **54.3% reduction**. These are planning estimates using the team's 9 December 2026 AWS Price List snapshot. Most infrastructure is in Cape Town (af-south-1), with IoT Core in Ireland (eu-west-1). The model assumes a 730-hour month, one shared production/staging app host, eight simulated gateways, and current pilot traffic. The baseline includes 30 nightly EMR runs. [Team rate card and deployment assumptions](https://github.com/ASU-MICS-2028/cc-group-1-prosit-3/blob/development/docs/finops/COST_MODEL.md).

| AWS component | Rate or basis | Continuous USD/mo | Scheduled USD/mo |
| --- | --- | ---: | ---: |
| EC2 app, t4g.small | $0.0217/h × 730 or 120 h | 15.84 | 2.60 |
| App gp3 disk | 30 GB × $0.1047/GB-month | 3.14 | 3.14 |
| EC2 NAT, t4g.nano | $0.0054/h × 730 or 120 h | 3.94 | 0.65 |
| NAT gp3 disk and public IPv4 | 8 GB × $0.1047 + 730 h × $0.005 | 4.49 | 4.49 |
| RDS PostgreSQL, Single-AZ db.t4g.micro | $0.021/h × 730 h | 15.33 | 15.33 |
| RDS gp3 and managed secret | 20 GB × $0.151 + $0.40 | 3.42 | 3.42 |
| Kinesis provisioned capacity | 1 shard × $0.024/h × 730 or 120 h | 17.52 | 2.88 |
| IoT Core | Messages, connections and rules at baseline volume or part time | 4.86 | 0.82 |
| Kinesis PUTs and Firehose | Reading volume and compressed ingest allowance | 0.45 | 0.08 |
| S3 Standard | Up to 2 GB × $0.0274/GB-month plus a request allowance | 0.10 | 0.10 |
| Transfer and Athena | Low-volume allowances | 0.10 | 0.02 |
| CloudWatch Logs | Pilot ingestion allowance | 0.50 | 0.09 |
| Ephemeral EMR on EC2 | 3 × 0.25 h × ($0.2032 EC2 + $0.039 EMR) per run | 5.45 | 0.73 |
| **Total** | Rounding applied after totaling underlying values | **75.14** | **34.35** |

The EMR line covers instance and EMR service charges. Verify actual cluster lifetime, attached volume charges, and request and transfer costs in billing. The team expects CloudFront, dashboards, alarms, Lambda and standard backups to stay within allowances at pilot traffic. RDS storage growth from 20 to 50 GB would add $4.53/month and consume the fallback margin. Use the activated `Project=smartcity-accra` cost allocation tag and group unblended costs by service and day in Cost Explorer. Check untagged shared charges separately. [AWS EMR pricing](https://aws.amazon.com/emr/pricing/) · [AWS cost allocation tags](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/activating-tags.html).

## Operating under a 50% budget cut

Half the continuous baseline is **$37.57/month**, leaving **$3.22/month** above the scheduled estimate. Limit application, NAT and ingestion windows to 120 billed hours per month, including startup and shutdown. Run four weekly EMR batches, keep RDS online, and retain existing S3 data and databases. Freeze simulator writes, drain the Firehose delivery stream, and verify its S3 checkpoint before deleting the provisioned Kinesis stream outside the scheduled windows. Recreate the stream and verify the IoT rule and Firehose bindings before admitting new telemetry. Keeping the shard provisioned all month would add $14.64 and break the target.

The fallback provides a scheduled demonstration or supervised pilot. Live reporting and dispatch are unavailable outside the windows, and historical aggregates may be up to a week old. Keep an existing manual waste dispatch channel during offline hours. Reconcile tagged spend after the first operating window and after the first EMR run. Confirm the schedule restores the application, ingestion and the latest published batch before relying on it.

## Carbon estimate and measurement plan

Use billed node-hours as a first proxy for the electricity consumed by EMR instances. The modeled boundary is the Cape Town batch compute and its share of facility overhead. Use 20 W of attributed IT power per node, AWS PUE of 1.135 as a fleet-level modeling proxy, and 0.85 kg CO₂e/kWh as an illustrative grid intensity. The power and grid intensity are assumptions for sensitivity analysis. [Cloud Carbon Footprint methodology](https://www.cloudcarbonfootprint.org/docs/methodology/).

| Batch scenario | Billed node-hours | Facility electricity | Modeled operational emissions |
| --- | ---: | ---: | ---: |
| One three-node, 15-minute EMR run | 0.75 | 0.017 kWh | 0.014 kg CO₂e |
| 30 nightly runs | 22.50 | 0.511 kWh | 0.434 kg CO₂e/month |
| Four weekly runs | 3.00 | 0.068 kWh | 0.058 kg CO₂e/month |

The calculation multiplies node-hours by 0.020 kW, then by PUE and the grid factor. Varying node power from 10 to 30 W and intensity from 0.70 to 1.00 kg CO₂e/kWh gives **0.18–0.77 kg CO₂e/month** for nightly batches. The four-run schedule reduces modeled batch emissions by **86.7%** at constant runtime and power assumptions. The model covers batch compute only. Application and database hosting, storage, network traffic, edge equipment, embodied emissions and municipal fleet fuel require their own estimates.

Cloud-side sustainability priorities are to auto-terminate EMR, retain raw telemetry for 90 days, batch gateway messages, and monitor whether lower shuffle volume translates into less billed compute time. For reporting, use the monthly AWS Sustainability export once available. Match the usage month and account, check service and region coverage, and record the location-based and market-based figures separately. A shared account requires a documented allocation method before treating account-level figures as project emissions. Use odometer and fuel records to measure waste collection emissions in a field pilot. [AWS Sustainability reporting](https://docs.aws.amazon.com/sustainability/latest/userguide/csv-reports.html) · [AWS reporting boundary](https://docs.aws.amazon.com/sustainability/latest/userguide/methodology-system-boundary.html).
