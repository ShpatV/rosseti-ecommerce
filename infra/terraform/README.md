# Rosseti on Cloudflare + AWS (low-cost start)

This setup is sized for the launch, about 1–5 orders a day, and costs **about $15–20 a month**.
It can grow in place (see [Scaling up](#scaling-up)).

```
Customers ─HTTPS─> Cloudflare (free: DNS, CDN cache, HTTPS, WAF/DDoS)
                     ├─ rosseti-ks.com ──HTTPS (Origin CA)──> AWS Lightsail server, Frankfurt
                     │                                         └─ Docker Compose: Caddy ─> web (Next.js) ─> api ─> Postgres 16
                     └─ media.rosseti-ks.com ───────────────> Cloudflare R2 (product photos)
AWS: SES (order emails) · S3 rosseti-backups-<account> (nightly dumps) · daily server snapshots
```

The server's firewall only accepts web traffic from Cloudflare's IP ranges, so nobody can go
around the CDN and WAF by hitting the server's IP directly.

| What                                             | Monthly          |
| ------------------------------------------------ | ---------------- |
| Cloudflare Free plan                             | $0               |
| R2 product photos (free up to 10 GB, no egress)  | $0               |
| Lightsail Small 2 GB / 2 vCPU / 60 GB, static IP | $12              |
| Automatic snapshots (7 kept, incremental)        | ~$2–4            |
| S3 backups (a few GB)                            | < $1             |
| SES (~1,500 emails at $0.10 / 1,000)             | ~$0.15           |
| **Total**                                        | **about $15–20** |

## What Terraform creates

| File              | Resources                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| `bootstrap/`      | S3 bucket for Terraform state (versioned, encrypted, private). Run once.                                          |
| `cloudflare.tf`   | DNS records (site proxied, mail not), SSL Full (strict), Always HTTPS, TLS ≥ 1.2, Origin CA cert, R2 + its domain |
| `server.tf`       | Lightsail instance (Ubuntu 24.04), SSH key, static IP, firewall (443 from Cloudflare only, 22), daily snapshots   |
| `storage.tf`      | Backup bucket (private, 30-day expiry)                                                                            |
| `email.tf`        | SES domain identity with DKIM and a custom MAIL FROM domain                                                       |
| `iam.tf`          | One IAM user for the server: write backups and send mail from `@<domain>`. Nothing else                           |
| `secrets.tf`      | Random DB passwords, JWT secret and tokens, the R2 key, and the server's `.env`                                   |
| `cloud-init.sh`   | First boot: Docker, 2 GB swap, automatic security updates, log rotation                                           |
| `push-secrets.sh` | Copies `.env` and the origin certificate to the server                                                            |

## Before you start

**AWS:** finish the account setup first: root MFA, budget alerts, IAM Identity Center,
`aws configure sso` with profile `rosseti`, and the request for SES production access.

**Cloudflare:**

1. Create a free account at dash.cloudflare.com and **add the domain** (Free plan).
2. At the registrar, change the domain's nameservers to the two Cloudflare gives you. Wait until
   the domain shows **Active**. This usually takes minutes, but can take up to 24 hours.
3. Create an API token under My Profile → API Tokens → Create Token → Custom token, with these permissions:
   - Zone · DNS · Edit
   - Zone · Zone Settings · Edit
   - Zone · SSL and Certificates · Edit
   - Zone · Zone · Read
   - Account · Workers R2 Storage · Edit
   - Account · Account API Tokens · Edit

   Under Zone resources choose the shop's domain, and under Account resources choose your account.

4. Copy your **Account ID** from the domain's overview page (right column).

**Your PC (Windows):** open PowerShell and install the tools once:

```powershell
winget install -e --id Hashicorp.Terraform
winget install -e --id Amazon.AWSCLI
winget install -e --id Git.Git
```

Then close PowerShell and open **Git Bash** (installed with Git). Run every command below in Git Bash:

```sh
aws configure sso        # SSO start URL = your AWS access portal URL, region eu-central-1, profile name: rosseti
ssh-keygen -t ed25519 -f ~/.ssh/rosseti -C rosseti-deploy   # press Enter twice (no passphrase)
export AWS_PROFILE=rosseti
aws sso login
aws sts get-caller-identity   # shows the account id: it works
export CLOUDFLARE_API_TOKEN=<the token from step 3>
```

## 1. State bucket (once)

```sh
cd infra/terraform/bootstrap
terraform init
terraform apply -var account_id=<12-digit AWS id>
```

## 2. The stack

```sh
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars   # fill in both account ids, domain, notify_email, ssh_public_key
                                               # (ssh_public_key = the line in ~/.ssh/rosseti.pub)
terraform init -backend-config="bucket=rosseti-tfstate-<12-digit AWS id>"
terraform plan
terraform apply
```

If the domain already has records with the same names (for example an old A record for `@`
or `www`), delete them in the Cloudflare dashboard first, or `apply` will report duplicates.
If `apply` rejects the Lightsail bundle id, list the current ones and set `instance_bundle`:
`aws lightsail get-bundles --query "bundles[?ramSizeInGb==\`2\`].[bundleId,price]" --output table`.

## 3. Put the secrets on the server

```sh
./push-secrets.sh
```

It writes `/opt/rosseti/.env` (compose and backups), `/opt/rosseti/api.env` (the API's settings)
and the origin certificate.

Run it again after any secret change, for example after rotating a key with
`terraform apply -replace=aws_iam_access_key.app` or `-replace=cloudflare_account_token.media`.
Then redeploy.

## 4. GitHub deploy settings

In GitHub → Settings → Environments → **production**:

- **Variables**: everything from `terraform output github_variables`.
- **Secrets**:
  - `DEPLOY_SSH_KEY`: the contents of `~/.ssh/rosseti` (the private key).
  - `DEPLOY_KNOWN_HOSTS`: the output of `ssh-keyscan -t ed25519 <server_ip>`. Before you
    paste it, compare its fingerprint with the one you see on your first manual `ssh` login.
- Add yourself as a required reviewer.

Then go to Actions → **Deploy** → Run workflow → `production`. The workflow builds the images,
copies `infra/production/*` to the server, runs migrations, restarts the containers, and checks
`https://<domain>/api/health` through Cloudflare.

After the first deploy, create the first admin account on the server. The password is
typed, not stored in shell history:

```sh
ssh -i ~/.ssh/rosseti ubuntu@$(terraform output -raw server_ip)
cd /opt/rosseti && read -rs STAFF_PASSWORD && export STAFF_PASSWORD
docker compose exec -e STAFF_EMAIL=you@rosseti-ks.com -e STAFF_NAME="Your name" -e STAFF_PASSWORD api node dist/db/create-staff-cli.js
```

## 5. Backups

There are two layers:

- **Daily Lightsail snapshot** of the whole disk at 01:00 UTC (7 are kept). To restore, create an
  instance from the snapshot and move the static IP to it.
- **Nightly `pg_dump`** to the S3 backup bucket. Turn it on once over SSH:

  ```sh
  (crontab -l 2>/dev/null; echo '30 2 * * * /opt/rosseti/backup.sh >> /opt/rosseti/backup.log 2>&1') | crontab -
  /opt/rosseti/backup.sh   # run it once now to test
  ```

  The server can write backups but cannot read or delete them. To restore, use your
  admin login:

  ```sh
  aws s3 cp s3://rosseti-backups-<id>/postgres/<file>.dump ./restore.dump
  scp -i ~/.ssh/rosseti restore.dump ubuntu@$IP:/tmp/ && ssh -i ~/.ssh/rosseti ubuntu@$IP
  cd /opt/rosseti && docker compose exec -T postgres pg_restore -U rosseti -d rosseti --clean --if-exists < /tmp/restore.dump
  ```

Product photos in R2 are kept until someone deletes them, and the server cannot delete them.

## Optional features: chat with Gemini, Sign in with Google

Both are off until their keys are set. Add them to `terraform.tfvars`, then
`terraform apply`, `./push-secrets.sh` and redeploy (or `docker compose up -d api` on the server):

```hcl
gemini_api_key       = "..."   # docs/assistant.md
google_client_id     = "....apps.googleusercontent.com"
google_client_secret = "..."
```

For the Google OAuth client, use `https://<domain>` as the JavaScript origin and
`terraform output google_redirect_uri` (`https://<domain>/api/v1/auth/google/callback`)
as the redirect URI.

## Optional Cloudflare toggles (dashboard)

- **Security → Bots → Bot Fight Mode**: on. After turning it on, test that checkout still works.
- **Caching → Tiered Cache**: on.

## Day-to-day on the server

```sh
ssh -i ~/.ssh/rosseti ubuntu@$IP
cd /opt/rosseti
docker compose ps
docker compose logs -f api
docker compose restart web
```

## Scaling up

Take each step only when the numbers call for it: steady CPU above 60%, full memory, or slow
pages. Watch the Lightsail metrics tab and Cloudflare Analytics.

1. **Bigger server (4 GB, $24)**: set `instance_bundle = "medium_3_0"`. Lightsail cannot resize
   in place, so take a manual snapshot, create the new instance from it, then move the static IP
   over. Expect a few minutes of downtime.
2. **Image resizing at the edge**: set `NEXT_PUBLIC_IMAGE_CDN=https://<domain>` and turn on
   Images → Transformations for the zone. This takes image work off the server. The free plan
   includes 5,000 unique transformations a month, which is roughly 500 photos at all sizes.
   Past that limit, new sizes fail, so switch this on only with the paid Images plan or a
   small catalog.
3. **Managed database**: move Postgres to Lightsail Managed DB ($15–30) or RDS, then point
   `DATABASE_URL` at it. You get backups and failover, and the server becomes stateless.
4. **Two or more app servers**: once the database is managed, use a Cloudflare Load Balancer or a
   Lightsail LB in front, or move to ECS Fargate. This is the multi-replica setup in
   `docs/architecture.md`.
