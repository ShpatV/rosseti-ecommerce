# Rosseti on AWS (low-cost start)

Sized for the launch, about 1–5 orders a day, for about **$15–20 a month**.
It scales up in place (see [Scaling up](#scaling-up)).

```
Customers ──HTTPS──> Lightsail server (Frankfurt, static IP, firewall 80/443/22)
                      └─ Docker Compose (infra/production/compose.yml)
                          Caddy (Let's Encrypt) ─> web (Next.js) ─> api (Fastify) ─> Postgres 16
Product photos ──────> S3 bucket rosseti-media-<account>  (public read, API writes)
Order emails <──────── SES (SMTP)  ·  Backups ─> S3 rosseti-backups-<account> + daily snapshots
```

| What                                             | Monthly          |
| ------------------------------------------------ | ---------------- |
| Lightsail Small 2 GB / 2 vCPU / 60 GB, static IP | $12              |
| Automatic snapshots (7 kept, incremental)        | ~$2–4            |
| S3 photos + backups (a few GB)                   | < $1             |
| SES (~1,500 emails at $0.10 / 1,000)             | ~$0.15           |
| **Total**                                        | **about $15–20** |

## What Terraform creates

| File            | Resources                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------- |
| `bootstrap/`    | S3 bucket for Terraform state (versioned, encrypted, private). Run once.                       |
| `server.tf`     | Lightsail instance (Ubuntu 24.04), SSH key, static IP, firewall, daily auto-snapshots          |
| `storage.tf`    | Photo bucket (public read via policy only), backup bucket (private, 30-day expiry)             |
| `email.tf`      | SES domain identity with DKIM and a custom MAIL FROM domain                                    |
| `iam.tf`        | One IAM user for the server: put photos, put backups, send mail from `@<domain>`. Nothing else |
| `secrets.tf`    | Random DB passwords, JWT secret, tokens, and the server's `.env`                               |
| `cloud-init.sh` | First boot: Docker, 2 GB swap, automatic security updates, log rotation                        |

## Before you start

Do the AWS account setup first (root MFA, budget alerts, IAM Identity Center, `aws configure sso`
with profile `rosseti`, SES production access request). Then you need:

- Terraform ≥ 1.10 and AWS CLI v2.
- An SSH key just for this server: `ssh-keygen -t ed25519 -f ~/.ssh/rosseti -C rosseti-deploy`.

```sh
export AWS_PROFILE=rosseti
aws sso login
```

## 1. State bucket (once)

```sh
cd infra/terraform/bootstrap
terraform init
terraform apply -var account_id=<12-digit id>
```

## 2. The stack

```sh
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars   # fill in account_id, domain, notify_email, ssh_public_key
terraform init -backend-config="bucket=rosseti-tfstate-<12-digit id>"
terraform plan
terraform apply
```

If `apply` rejects the bundle id, list the current ones and set `instance_bundle`:
`aws lightsail get-bundles --query "bundles[?ramSizeInGb==\`2\`].[bundleId,price]" --output table`.

## 3. DNS

`terraform output dns_records` prints everything to add at your DNS host: the A records
for the shop, plus the SES records (3 DKIM CNAMEs, MAIL FROM MX and SPF, DMARC).
If the DNS is on Cloudflare, set the A records to **DNS only** (grey cloud) for the first
deploy so Caddy can get its certificate. You can turn the proxy on afterwards with SSL mode
**Full (strict)**.

## 4. Put the secrets on the server

```sh
IP=$(terraform output -raw server_ip)
terraform output -raw server_env | ssh -i ~/.ssh/rosseti ubuntu@$IP 'umask 077; cat > /opt/rosseti/.env'
```

Run it again after any change to secrets (for example after rotating the key with
`terraform apply -replace=aws_iam_access_key.app`), then redeploy.

## 5. GitHub deploy settings

In GitHub → Settings → Environments → **production**:

- **Variables**: everything from `terraform output github_variables`.
- **Secrets**:
  - `DEPLOY_SSH_KEY`: the contents of `~/.ssh/rosseti` (the private key).
  - `DEPLOY_KNOWN_HOSTS`: the output of `ssh-keyscan -t ed25519 <server_ip>`. Before you
    paste it, compare its fingerprint with the one from your first manual `ssh` login.
- Add yourself as a required reviewer, so nothing reaches production without your OK.

Then go to Actions → **Deploy** → Run workflow → `production`. It builds the images, copies
`infra/production/*` to the server, runs migrations, restarts the containers, and checks
`/api/health`.

## 6. Backups

There are two layers of backup:

- **Daily Lightsail snapshot** of the whole disk at 01:00 UTC (7 kept). To restore, create a new
  instance from the snapshot and move the static IP to it.
- **Nightly `pg_dump`** to the backup bucket. Turn it on once over SSH:

  ```sh
  (crontab -l 2>/dev/null; echo '30 2 * * * /opt/rosseti/backup.sh >> /opt/rosseti/backup.log 2>&1') | crontab -
  /opt/rosseti/backup.sh   # run it once now to test
  ```

  The server can write backups but cannot read or delete them. To restore, use your
  admin login:

  ```sh
  aws s3 cp s3://rosseti-backups-<id>/postgres/<file>.dump ./restore.dump
  scp restore.dump ubuntu@$IP:/tmp/ && ssh ubuntu@$IP
  cd /opt/rosseti && docker compose exec -T postgres pg_restore -U rosseti -d rosseti --clean --if-exists < /tmp/restore.dump
  ```

## Day-to-day on the server

```sh
ssh -i ~/.ssh/rosseti ubuntu@$IP
cd /opt/rosseti
docker compose ps
docker compose logs -f api
docker compose restart web
```

## Scaling up

Take each step only when the numbers call for it: steady CPU above 60%, memory full, or
slow pages. Watch these in the Lightsail metrics tab.

1. **Bigger server (4 GB, $24)**: set `instance_bundle = "medium_3_0"`. Lightsail cannot
   resize in place, so take a manual snapshot, create the new instance from it, then move
   the static IP over. Downtime is a few minutes.
2. **Cloudflare in front (free)**: adds caching, WAF and DDoS protection. Set
   `NEXT_PUBLIC_IMAGE_CDN` to use its image resizing, which takes image work off the server.
3. **Managed database**: move Postgres to Lightsail Managed DB ($15–30) or RDS, then point
   `DATABASE_URL` at it. You get backups and failover, and the server becomes stateless.
4. **Two or more app servers**: once the database is managed, put a load balancer in front
   (Lightsail LB, $18) or move to ECS Fargate + ALB. This is the multi-replica setup in
   `docs/architecture.md`.
