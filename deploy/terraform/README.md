# SmartCity Accra infrastructure (Terraform)

Owner: Mubarak. AWS account 659500703236, profile `agroconnect`. Main region af-south-1; IoT Core in eu-west-1 (see `docs/adr/0001-iot-core-in-ireland.md`).

| File | What it creates |
|---|---|
| `bootstrap/` | State bucket `smartcity-tfstate-659500703236` (run once, local state) |
| `datalake.tf` | S3 data lake: `raw/`, `scripts/`, `output/`, `curated/`, `open-data/`, `logs/` |
| `stream.tf` | Kinesis `smartcity-accra-telemetry` and Firehose to `raw/telemetry/dt=…/hour=…/` |
| `iot.tf` | 8 edge gateways (one per zone) with certificates and a policy, the IoT rule, the forwarder Lambda |
| `budget.tf` | Monthly budget alerts (emails in `terraform.tfvars`, not committed) |
| `network.tf` | VPC over 2 AZs, private app/db subnets, fck-nat, CloudFront-only security groups |
| `database.tf` | PostgreSQL 17 (`smartcity` for production, `smartcity_staging` for staging), TLS forced |
| `compute.tf` | ECR repos, the Graviton app server (production :80, staging :8081) built from `deploy/server/` |
| `cloudfront.tf` | One distribution per environment through a private VPC origin |
| `ingest.tf` | Kinesis -> Lambda -> API telemetry ingest (speed layer) |
| `github.tf` | OIDC deploy role for GitHub Actions |
| `emr.tf` | EMR roles and the S3 gateway endpoint; jobs run with `deploy/emr/run_pipeline.sh` |
| `opendata.tf` | Glue table, Athena workgroup, daily open-data export Lambda |
| `monitoring.tf` | SNS alerts, alarms, EC2 auto-recovery, CloudWatch dashboard `smartcity-accra` |

## URLs
- Production: https://d3vufu5ydz0umg.cloudfront.net (deploys from `main` after approval)
- Staging: https://d1gea2hkrsc6ge.cloudfront.net (deploys from `development`)

## Day to day
- Release: merge to `development` (staging), then PR `development` -> `main` (production, Mubarak approves).
- Batch layer: `./deploy/emr/run_pipeline.sh` (needs `analytics/data/raw`, generate with `--scale large`).
- Gateways: `python -m generator.edge_gateway --endpoint $(terraform output -raw iot_endpoint) --certs ../deploy/terraform/.certs`.
- Server shell: `aws ssm start-session --target $(terraform output -raw app_instance_id)`.
- Logs: CloudWatch `/smartcity/app`; dashboard `smartcity-accra`.

## First time
```bash
export AWS_PROFILE=agroconnect
cd deploy/terraform/bootstrap && terraform init && terraform apply
cd .. && terraform init && terraform plan -out tfplan
terraform apply tfplan
```
Gateway certificates are written to `deploy/terraform/.certs/` (git-ignored, mode 600).

## Cost (rough, at the simulator's rate)
Kinesis 1 shard about $0.45 a day, Firehose and S3 cents, IoT Core and Lambda cents. About $15 a month for ingestion. Hosting: t4g.small ~$15, t4g.nano NAT ~$4, db.t4g.micro ~$16, CloudFront and VPC origins free at this traffic. EMR is about $1 a run. Total about $50-55 a month; budget alert at $60.

## Tear down
`terraform destroy`. The data lake has `force_destroy` on, so it empties itself.
