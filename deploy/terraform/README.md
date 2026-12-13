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

## Payments (Paystack, BorlaPass bills)
Off until each environment has a secret `smartcity-accra/<env>/paystack` in Secrets Manager, holding
`{"secretKey":"sk_test_...","publicKey":"pk_test_..."}` (the same shape as HealthConnect's `healthconnect/<env>/paystack`).
The API reads it at start-up with the server's role (`compute.tf` allows `smartcity-accra/*/paystack-*`), so no key
is ever in the repo, an image or GitHub. Apply `compute.tf` once, then create the secrets; the next deploy switches payments on.
```bash
# Copy the HealthConnect test keys across without printing them
for env in staging production; do
  aws secretsmanager create-secret --region af-south-1 --name "smartcity-accra/$env/paystack" \
    --secret-string "$(aws secretsmanager get-secret-value --region af-south-1 --secret-id "healthconnect/$env/paystack" --query SecretString --output text)"
done
```
Optional: set the Paystack webhook to `https://<cloudfront>/api/v1/payments/webhook`. Without it the payment page still
confirms each payment with Paystack when the phone comes back.

## Air quality
`/api/v1/air/*` takes readings from Open-Meteo's free air-quality and weather APIs (no key) through the NAT, cached for
30 minutes. AQ sensors can post to `POST /api/v1/air/readings` (role `sensor_gateway`). Set `AirQuality__Feed=off` to stop the outbound calls.

## Cost (rough, at the simulator's rate)
About $64 a month always-on (Kinesis shard $17.50, app server $19, database $18.75, NAT $8.40), plus usage. EMR is about $0.20 a run. Full breakdown: `docs/finops/COST_MODEL.md`.

## Tear down
`terraform destroy`. The data lake has `force_destroy` on, so it empties itself.
