# Cloudflare (free plan) sits in front of everything: DNS, CDN cache, HTTPS,
# WAF/DDoS. The server only accepts web traffic from Cloudflare (server.tf),
# and Cloudflare talks to it over HTTPS with an Origin CA certificate.

data "cloudflare_zone" "shop" {
  filter = { name = var.domain }
}

locals {
  zone_id = data.cloudflare_zone.shop.zone_id
}

data "cloudflare_ip_ranges" "edge" {}

# ---------- DNS ----------

resource "cloudflare_dns_record" "apex" {
  zone_id = local.zone_id
  name    = var.domain
  type    = "A"
  content = aws_lightsail_static_ip.shop.ip_address
  proxied = true
  ttl     = 1
}

resource "cloudflare_dns_record" "www" {
  zone_id = local.zone_id
  name    = "www.${var.domain}"
  type    = "A"
  content = aws_lightsail_static_ip.shop.ip_address
  proxied = true
  ttl     = 1
}

# SES: DKIM, custom MAIL FROM, DMARC. Mail records are never proxied.
resource "cloudflare_dns_record" "ses_dkim" {
  count   = 3
  zone_id = local.zone_id
  name    = "${aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens[count.index]}._domainkey.${var.domain}"
  type    = "CNAME"
  content = "${aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens[count.index]}.dkim.amazonses.com"
  proxied = false
  ttl     = 3600
}

resource "cloudflare_dns_record" "ses_mail_from_mx" {
  zone_id  = local.zone_id
  name     = "mail.${var.domain}"
  type     = "MX"
  content  = "feedback-smtp.${var.region}.amazonses.com"
  priority = 10
  ttl      = 3600
}

resource "cloudflare_dns_record" "ses_mail_from_spf" {
  zone_id = local.zone_id
  name    = "mail.${var.domain}"
  type    = "TXT"
  content = "\"v=spf1 include:amazonses.com ~all\""
  ttl     = 3600
}

resource "cloudflare_dns_record" "dmarc" {
  zone_id = local.zone_id
  name    = "_dmarc.${var.domain}"
  type    = "TXT"
  content = "\"v=DMARC1; p=none;\""
  ttl     = 3600
}

# ---------- HTTPS ----------

resource "cloudflare_zone_setting" "ssl" {
  zone_id    = local.zone_id
  setting_id = "ssl"
  value      = "strict" # Full (strict): Cloudflare verifies the origin certificate.
}

resource "cloudflare_zone_setting" "always_use_https" {
  zone_id    = local.zone_id
  setting_id = "always_use_https"
  value      = "on"
}

resource "cloudflare_zone_setting" "min_tls_version" {
  zone_id    = local.zone_id
  setting_id = "min_tls_version"
  value      = "1.2"
}

# Origin certificate for Caddy (valid 15 years, trusted only by Cloudflare).
resource "tls_private_key" "origin" {
  algorithm   = "ECDSA"
  ecdsa_curve = "P256"
}

resource "tls_cert_request" "origin" {
  private_key_pem = tls_private_key.origin.private_key_pem
  subject { common_name = var.domain }
  dns_names = [var.domain, "*.${var.domain}"]
}

resource "cloudflare_origin_ca_certificate" "origin" {
  csr                = tls_cert_request.origin.cert_request_pem
  hostnames          = [var.domain, "*.${var.domain}"]
  request_type       = "origin-ecc"
  requested_validity = 5475
}

# ---------- Product photos on R2 (no egress fees, cached at the edge) ----------

resource "cloudflare_r2_bucket" "media" {
  account_id = var.cloudflare_account_id
  name       = "rosseti-media"
  location   = var.r2_location
  lifecycle { prevent_destroy = true }
}

resource "cloudflare_r2_custom_domain" "media" {
  account_id  = var.cloudflare_account_id
  zone_id     = local.zone_id
  bucket_name = cloudflare_r2_bucket.media.name
  domain      = "media.${var.domain}"
  enabled     = true
  min_tls     = "1.2"
}

# S3-compatible key for the API: object read/write on the media bucket only.
data "cloudflare_account_api_token_permission_groups_list" "r2_write" {
  account_id = var.cloudflare_account_id
  name       = "Workers R2 Storage Bucket Item Write"
}

resource "cloudflare_account_token" "media" {
  account_id = var.cloudflare_account_id
  name       = "rosseti-shop-media"
  policies = [{
    effect            = "allow"
    permission_groups = [{ id = data.cloudflare_account_api_token_permission_groups_list.r2_write.result[0].id }]
    resources = jsonencode({
      "com.cloudflare.edge.r2.bucket.${var.cloudflare_account_id}_default_${cloudflare_r2_bucket.media.name}" = "*"
    })
  }]
}
