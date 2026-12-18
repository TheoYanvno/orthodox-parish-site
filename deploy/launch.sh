#!/bin/bash
# The same as launch.ps1, for macOS or Linux. Usage: deploy/launch.sh api.parishsites.org
# Optional environment: DATABASE_URL SMTP_HOST SMTP_USER SMTP_PASSWORD MAIL_FROM TURNSTILE_SECRET REGION ZONE NAME
set -euo pipefail
API_DOMAIN="${1:?Give the server address, like api.parishsites.org}"
NAME="${NAME:-parish-server}"; REGION="${REGION:-us-east-1}"; ZONE="${ZONE:-us-east-1a}"
REPO="${REPO:-https://github.com/TheoYanvno/orthodox-parish-site.git}"; BRANCH="${BRANCH:-main}"
command -v aws >/dev/null || { echo "Install the AWS CLI and run 'aws configure' first."; exit 1; }
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp)"
API_DOMAIN="$API_DOMAIN" REPO="$REPO" BRANCH="$BRANCH" python3 - "$here/cloud-init.sh" "$tmp" <<'PY'
import os, sys
s = open(sys.argv[1]).read()
for key in ["API_DOMAIN", "REPO", "BRANCH", "DATABASE_URL", "SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "MAIL_FROM", "TURNSTILE_SECRET"]:
    s = s.replace(f"__{key}__", os.environ.get(key, ""))
open(sys.argv[2], "w").write(s)
PY
aws lightsail create-instances --region "$REGION" --instance-names "$NAME" --availability-zone "$ZONE" \
  --blueprint-id ubuntu_24_04 --bundle-id nano_3_0 --user-data "file://$tmp" >/dev/null
rm -f "$tmp"
until [ "$(aws lightsail get-instance-state --region "$REGION" --instance-name "$NAME" --query state.name --output text)" = running ]; do sleep 10; done
aws lightsail allocate-static-ip --region "$REGION" --static-ip-name "$NAME-ip" >/dev/null
aws lightsail attach-static-ip --region "$REGION" --static-ip-name "$NAME-ip" --instance-name "$NAME" >/dev/null
for port in 80 443; do aws lightsail open-instance-public-ports --region "$REGION" --instance-name "$NAME" --port-info "fromPort=$port,toPort=$port,protocol=TCP" >/dev/null; done
aws lightsail enable-add-on --region "$REGION" --resource-name "$NAME" --add-on-request "addOnType=AutoSnapshot,autoSnapshotAddOnRequest={snapshotTimeOfDay=07:00}" >/dev/null
ip="$(aws lightsail get-static-ip --region "$REGION" --static-ip-name "$NAME-ip" --query staticIp.ipAddress --output text)"
echo "Done. Point $API_DOMAIN (an A record) at $ip, then check https://$API_DOMAIN/api/health"
echo "Then, in the Lightsail browser terminal: sudo parish-admin add-parish SLUG \"Full name\" \"Short name\" https://parish-site.org"
