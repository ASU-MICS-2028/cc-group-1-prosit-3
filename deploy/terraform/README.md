# SmartCity Accra infrastructure (Terraform)

Owner: Mubarak. AWS account 659500703236, profile `agroconnect`. Main region af-south-1; IoT Core in eu-west-1 (see `docs/adr/0001-iot-core-in-ireland.md`).

| File | What it creates |
|---|---|
| `bootstrap/` | State bucket `smartcity-tfstate-659500703236` (run once, local state) |
| `datalake.tf` | S3 data lake: `raw/`, `scripts/`, `output/`, `curated/`, `open-data/`, `logs/` |
| `stream.tf` | Kinesis `smartcity-accra-telemetry` and Firehose to `raw/telemetry/dt=…/hour=…/` |
| `iot.tf` | 8 edge gateways (one per zone) with certificates and a policy, the IoT rule, the forwarder Lambda |
| `budget.tf` | Monthly budget alerts (emails in `terraform.tfvars`, not committed) |

## First time
```bash
export AWS_PROFILE=agroconnect
cd deploy/terraform/bootstrap && terraform init && terraform apply
cd .. && terraform init && terraform plan -out tfplan
terraform apply tfplan
```
Gateway certificates are written to `deploy/terraform/.certs/` (git-ignored, mode 600).

## Cost (rough, at the simulator's rate)
Kinesis 1 shard about $0.45 a day, Firehose and S3 cents, IoT Core and Lambda cents. About $15 a month for this layer.

## Tear down
`terraform destroy`. The data lake has `force_destroy` on, so it empties itself.
