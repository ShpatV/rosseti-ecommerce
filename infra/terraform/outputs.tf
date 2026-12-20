output "server_ip" {
  value       = aws_lightsail_static_ip.shop.ip_address
  description = "Point the domain's A records (@ and www) here."
}

output "ssh" {
  value = "ssh ubuntu@${aws_lightsail_static_ip.shop.ip_address}"
}

output "dns_records" {
  description = "Add these at your DNS host (Cloudflare, registrar, ...)."
  value = concat(
    [
      { type = "A", name = var.domain, value = aws_lightsail_static_ip.shop.ip_address },
      { type = "A", name = "www.${var.domain}", value = aws_lightsail_static_ip.shop.ip_address },
      { type = "MX", name = "mail.${var.domain}", value = "10 feedback-smtp.${var.region}.amazonses.com" },
      { type = "TXT", name = "mail.${var.domain}", value = "v=spf1 include:amazonses.com ~all" },
      { type = "TXT", name = "_dmarc.${var.domain}", value = "v=DMARC1; p=none;" },
    ],
    [
      for t in aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens : {
        type  = "CNAME"
        name  = "${t}._domainkey.${var.domain}"
        value = "${t}.dkim.amazonses.com"
      }
    ],
  )
}

output "github_variables" {
  description = "Set these as variables on the GitHub 'production' environment (baked into the web build)."
  value = {
    PUBLIC_API_URL     = "https://${var.domain}/api"
    PUBLIC_SITE_URL    = local.site_url
    IMAGE_REMOTE_HOSTS = local.media_host
    DEPLOY_HOST        = aws_lightsail_static_ip.shop.ip_address
  }
}

output "server_env" {
  description = "Contents of /opt/rosseti/.env on the server."
  value       = local.server_env
  sensitive   = true
}
