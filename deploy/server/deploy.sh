#!/bin/bash
# Deploy one environment:  deploy.sh <production|staging> <image tag>
# Run by GitHub Actions through SSM Run Command. Rolls back to the previous tag if /health
# doesn't answer within about a minute.
set -euo pipefail
ENV="$1"; TAG="$2"
[[ "$ENV" =~ ^(production|staging)$ ]] || { echo "unknown environment $ENV"; exit 2; }
BASE=/opt/smartcity
source "$BASE/common.env"
source "$BASE/$ENV/settings.env"

aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$REGISTRY" >/dev/null

SECRET=$(aws secretsmanager get-secret-value --region "$AWS_REGION" --secret-id "$DB_SECRET_ARN" --query SecretString --output text)
DB_USER=$(jq -r .username <<<"$SECRET"); DB_PASS=$(jq -r .password <<<"$SECRET")
export DB_CONNECTION="Host=$DB_HOST;Port=5432;Database=$DB_NAME;Username=$DB_USER;Password=\"$DB_PASS\";SSL Mode=Require;Trust Server Certificate=true;Maximum Pool Size=${DB_POOL:-100}"

# Sign-in signing key shared by every server of this environment (README: "Sign-in key").
# Without it each API makes its own key at start-up, so sign-ins end on a restart and a sign-in
# made on one production server is refused by another.
AUTH_SIGNING_KEY=$(aws secretsmanager get-secret-value --region "$AWS_REGION" --secret-id "smartcity-accra/$ENV/auth" \
  --query SecretString --output text 2>/dev/null | jq -r '.signingKey // empty' 2>/dev/null || true)
[ -n "$AUTH_SIGNING_KEY" ] || echo "note: no smartcity-accra/$ENV/auth secret; the API uses the signingKey in the SMS secret if there is one"
export AUTH_SIGNING_KEY
export REGISTRY HOST_PORT AWS_REGION APP_ENV="$ENV" DATA_DIR="$BASE/$ENV/data"

mkdir -p "$DATA_DIR"
aws s3 sync "s3://$DATALAKE/output/api/" "$DATA_DIR/" --region "$AWS_REGION" --delete --only-show-errors || true

PREV=$(cat "$BASE/$ENV/current_tag" 2>/dev/null || true)
docker rm -f "placeholder-$HOST_PORT" >/dev/null 2>&1 || true

up() {
  TAG="$1" docker compose -p "sc-$ENV" -f "$BASE/compose.yml" pull --quiet
  TAG="$1" docker compose -p "sc-$ENV" -f "$BASE/compose.yml" up -d --remove-orphans
  # proxy.conf may have been replaced by this release; a bind-mounted file needs a restart.
  TAG="$1" docker compose -p "sc-$ENV" -f "$BASE/compose.yml" restart proxy
}

healthy() {
  for _ in $(seq 1 30); do
    curl -fsS "http://localhost:$HOST_PORT/health" >/dev/null 2>&1 && return 0
    sleep 2
  done
  return 1
}

up "$TAG"
if healthy; then
  echo "$TAG" > "$BASE/$ENV/current_tag"
  echo "deployed $ENV $TAG"
else
  echo "health check failed for $ENV $TAG"
  docker compose -p "sc-$ENV" -f "$BASE/compose.yml" logs --tail 50 api || true
  if [ -n "$PREV" ]; then
    echo "rolling back to $PREV"; up "$PREV"; healthy && echo "rolled back to $PREV"
  fi
  exit 1
fi
docker image prune -af --filter "until=72h" >/dev/null 2>&1 || true
