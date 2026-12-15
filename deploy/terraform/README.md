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
| `compute.tf` | ECR repos, the original Graviton app server (staging :8081, and production until auto scaling is on) built from `deploy/server/` |
| `autoscaling.tf` | Production on 1 to 4 servers: launch template, Auto Scaling group, internal load balancer, CPU scaling |
| `cloudfront.tf` | One distribution per environment through a private VPC origin (production to the load balancer, staging to the app server) |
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
is ever in the repo, an image or GitHub.

1. Once, with admin credentials, run `terraform apply` here. It lets the server read the secret (`compute.tf`) and
   lets the GitHub deploy role copy HealthConnect's keys across (`github.tf`). GitHub can't grant itself these rights.
2. In GitHub, Actions tab, workflow **Paystack keys**, **Run workflow**, pick `staging`, then again for `production`
   (production waits for approval like a deploy). It copies the keys without printing them, restarts the API and
   checks `/api/v1/payments/config` says payments are on. Run it again whenever HealthConnect's keys change.

Or by hand, from the same terminal as step 1 (also without printing the keys):
```bash
for env in staging production; do
  aws secretsmanager create-secret --region af-south-1 --name "smartcity-accra/$env/paystack" \
    --secret-string "$(aws secretsmanager get-secret-value --region af-south-1 --secret-id "healthconnect/$env/paystack" --query SecretString --output text)"
done
```
then redeploy (or restart the API) so it reads them.

Optional: set the Paystack webhook to `https://<cloudfront>/api/v1/payments/webhook`. Without it the payment page still
confirms each payment with Paystack when the phone comes back.

## Alert texts (SMS through a phone, like HealthConnect)
Residents sign up on Me, Text alerts (number, area, language). Staff send from Overview, Alerts, Text residents, and
each resident gets the text in their own language (English, or Twi, Ga, Ewe and Hausa drafts that still need a native
speaker's check). Until a phone is connected the API only logs texts, and both screens say so.

Texts go out through **httpSMS**: an Android phone running the httpSMS app sends them from its own SIM.
1. On the phone, install httpSMS from the Play Store, sign in at httpsms.com with the same account, and allow it to send SMS.
2. In the app's settings set an encryption key (any passphrase). Texts are then end-to-end encrypted.
3. Copy the API key from httpsms.com, Settings.
4. Create the secret (once per environment, typed by you, never committed):
   `smartcity-accra/staging/sms` and `smartcity-accra/production/sms`, holding
   `{"provider":"httpsms","apiKey":"...","from":"+233...","encryptionKey":"..."}` (`from` is the phone's own number).
5. `terraform apply` once (`compute.tf` lets the server read `smartcity-accra/*/sms-*`), then redeploy or restart the API.
`GET /api/v1/sms/status` shows `"live": true` once texts really go out. The phone has to stay on, charged and online.

## Staff sign-in (who may sign in as city staff)

Residents and businesses sign themselves up with any Ghanaian number. The five staff roles (City Executive,
sanitation officer, driver, ECG engineer, roads officer) only work for numbers on the staff list, and the
API checks that list when it sends a code, when it checks the code and on every call after. Only a City
Executive who signed in with SMS can add or switch off staff, on the **Staff sign-ins** page.

The first City Executive comes from the server, so no phone number is ever in the repo:

1. Add a `bootstrapExecutives` key to the same secret the alert texts use, `smartcity-accra/<env>/sms`,
   with one or more numbers separated by commas, for example `"bootstrapExecutives": "024 000 0000"`.
   (Or set the environment variable `Auth__BootstrapExecutives` on the API instead.)
2. Optionally add `"signingKey"` (a long random string) to the same secret, so sign-ins survive an API
   restart. Without it every restart signs everyone out.
3. Redeploy or restart the API. It adds those numbers as City Executives once; taking a number out of the
   secret later does not remove it, so switch people off on the Staff sign-ins page.

Staff codes are only sent by real SMS. On a server with no SMS secret, staff can't sign in (residents still
see an on-screen code there). The **Read-only demo preview** on the sign-in page opens any role's screens
without SMS but can't change anything; set `Auth__DemoPreview=off` on the API to switch it off.

## Air quality
`/api/v1/air/*` takes readings from Open-Meteo's free air-quality and weather APIs (no key) through the NAT, cached for
30 minutes. AQ sensors can post to `POST /api/v1/air/readings` (role `sensor_gateway`). Set `AirQuality__Feed=off` to stop the outbound calls.

## Cost (rough, at the simulator's rate)
About $64 a month always-on (Kinesis shard $17.50, app server $19, database $18.75, NAT $8.40), plus usage. EMR is about $0.20 a run. Full breakdown: `docs/finops/COST_MODEL.md`.

## Tear down
`terraform destroy`. The data lake has `force_destroy` on, so it empties itself.

## Auto scaling (production)
`autoscaling.tf` runs production on 1 to 4 servers behind an internal load balancer. Staging stays on the
original server. Merging the Terraform changes nothing in AWS until someone runs `terraform apply`.

**How it works**
- CloudFront production -> internal load balancer (checks `/health`) -> Auto Scaling group across both app subnets.
- Target tracking keeps average CPU near 50% (`asg_cpu_target`), between `asg_min_size` 1 and `asg_max_size` 4.
- A new server boots from the launch template, reads the current release tag from SSM parameter
  `/smartcity-accra/production/image-tag` and runs `deploy.sh production <tag>`. It joins the load balancer once
  `/health` answers.
- Deploys use SSM Run Command on every instance tagged `SmartCityEnv=production`, one at a time
  (`.github/scripts/ssm-run.sh`), then record the tag in that parameter. This starts once the repo variable
  `PRODUCTION_ASG` is set. Until then deploys go to the original server as before.
- Sign-ins: each server must sign session tokens with the same key. Production's SMS secret already holds a
  `signingKey`, and every server reads it. If it is ever removed, put one in `smartcity-accra/production/auth`
  (`{"signingKey":"..."}`), which `deploy.sh` also reads.
- The city simulator lives in each API's memory, so the load balancer keeps a browser on the same server
  (sticky cookie, `production_sticky_sessions`). Readings the ingest Lambda posts back can land on any server.
- Database connections: each production server opens at most 20 (`DB_POOL`), so 4 servers use at most 80.
  Staging keeps .NET's default of 100. db.t4g.micro allows roughly 80 to 110 in total
  (`SHOW max_connections;`), so the database, not the servers, is the next limit. A bigger instance or
  RDS Proxy is the fix if the load test shows connection errors.

**Cost (af-south-1 list prices, Dec 2026)**
- Load balancer about $22 a month plus about $0.0095 per LCU-hour.
- Each production server (t4g.small, 30 GB gp3, detailed monitoring) about $21 a month, about $0.03 an hour.
- Always on, 1 server plus the load balancer: about $43 a month more than today. Each extra server while scaled out
  adds about $0.03 an hour. The `budget_limit_usd` of $60 will alert, so raise it in `terraform.tfvars` if wanted.

**Turning it on** (from a Mac with the `bernard` profile, after the PR is merged into `development`)
```bash
export AWS_PROFILE=bernard
cd deploy/terraform
git checkout development && git pull
TAG=$(gh run list --repo ASU-MICS-2028/cc-group-1-prosit-3 --workflow deploy.yml --branch main \
  --status success --limit 1 --json headSha --jq '.[0].headSha')   # the release production runs now
terraform init
terraform plan -var "production_image_tag=$TAG" -out tfplan     # read it before applying
terraform apply tfplan
gh variable set PRODUCTION_ASG --repo ASU-MICS-2028/cc-group-1-prosit-3 --body smartcity-accra-production
```
Then check https://d3vufu5ydz0umg.cloudfront.net/health and sign in once. CloudFront takes a few minutes to switch.
The old production containers keep running on the original server until stopped
(`docker compose -p sc-production down` there), which is only worth doing once the new setup is proven.

**Turning it off**: set `asg_min_size` and `asg_max_size` to 0, or revert the PR and apply, then
`gh variable delete PRODUCTION_ASG`.
