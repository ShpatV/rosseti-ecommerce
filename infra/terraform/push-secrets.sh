#!/usr/bin/env bash
# Copies the Terraform-generated .env, api.env and the Cloudflare origin certificate to
# the server. Run from infra/terraform after `terraform apply`, and again after
# any secret change (then redeploy, or `docker compose up -d` on the server).
set -euo pipefail
cd "$(dirname "$0")"
key="${SSH_KEY:-$HOME/.ssh/rosseti}"
ip="$(terraform output -raw server_ip)"
target="ubuntu@$ip"

terraform output -raw server_env |
  ssh -i "$key" "$target" 'umask 077; cat > /opt/rosseti/.env'
terraform output -raw api_env |
  ssh -i "$key" "$target" 'umask 077; cat > /opt/rosseti/api.env'
ssh -i "$key" "$target" 'install -d -m 750 /opt/rosseti/certs'
terraform output -raw origin_certificate |
  ssh -i "$key" "$target" 'umask 022; cat > /opt/rosseti/certs/origin.pem'
terraform output -raw origin_private_key |
  ssh -i "$key" "$target" 'umask 077; cat > /opt/rosseti/certs/origin.key'
echo "Secrets and certificate are on $ip."
