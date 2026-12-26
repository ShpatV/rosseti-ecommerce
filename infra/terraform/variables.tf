variable "account_id" {
  type        = string
  description = "12-digit AWS account ID. Terraform refuses to touch any other account."
}

variable "region" {
  type        = string
  default     = "eu-central-1"
  description = "Frankfurt: the closest full AWS region to Kosovo."
}

variable "domain" {
  type        = string
  description = "Shop domain, e.g. rosseti-ks.com."
}

variable "cloudflare_account_id" {
  type        = string
  description = "Cloudflare account ID (dashboard → domain overview, right column)."
}

variable "notify_email" {
  type        = string
  description = "Inbox that receives new-order notifications (SHOP_NOTIFY_EMAIL)."
}

variable "instance_bundle" {
  type        = string
  default     = "small_3_0"
  description = <<-EOT
    Lightsail plan. small_3_0 = 2 GB / 2 vCPU / 60 GB, $12/month (start here).
    medium_3_0 = 4 GB, $24/month (first step up). Changing it replaces the
    server: take a snapshot first and restore from it (see README).
  EOT
}

variable "ssh_public_key" {
  type        = string
  description = "Public key (ssh-ed25519 ...) for the ubuntu user. Also used by the deploy workflow."
}

variable "ssh_allowed_cidrs" {
  type        = list(string)
  default     = ["0.0.0.0/0"]
  description = "Who may reach port 22. Key-only login; narrow to your office IP if it is fixed."
}

variable "r2_location" {
  type        = string
  default     = "EEUR"
  description = "R2 location hint for product photos (EEUR = Eastern Europe)."
}

variable "snapshot_time_utc" {
  type        = string
  default     = "01:00"
  description = "Daily automatic server snapshot (Lightsail keeps the last 7)."
}

variable "backup_retention_days" {
  type        = number
  default     = 30
  description = "How long nightly database dumps stay in S3."
}

# ---------- Optional integrations (leave empty to keep them off) ----------

variable "gemini_api_key" {
  type        = string
  default     = ""
  sensitive   = true
  description = "Google Gemini key for hard chat questions (docs/assistant.md). Empty: the chat uses staff answers only."
}

variable "google_client_id" {
  type        = string
  default     = ""
  description = "Sign in with Google: OAuth client ID. Redirect URI is https://<domain>/api/v1/auth/google/callback."
}

variable "google_client_secret" {
  type        = string
  default     = ""
  sensitive   = true
  description = "Sign in with Google: OAuth client secret. Set both or neither."
}
