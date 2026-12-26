output "server_ip" {
  value       = aws_lightsail_static_ip.shop.ip_address
  description = "Behind Cloudflare: browsers never see it. SSH only."
}

output "ssh" {
  value = "ssh -i ~/.ssh/rosseti ubuntu@${aws_lightsail_static_ip.shop.ip_address}"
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
  description = "Contents of /opt/rosseti/.env (compose and backups)."
  value       = local.server_env
  sensitive   = true
}

output "api_env" {
  description = "Contents of /opt/rosseti/api.env (the API container)."
  value       = local.api_env
  sensitive   = true
}

output "google_redirect_uri" {
  description = "Authorised redirect URI for the Google OAuth client."
  value       = "${local.api_url}/v1/auth/google/callback"
}

output "origin_certificate" {
  description = "Cloudflare Origin CA certificate for Caddy (/opt/rosseti/certs/origin.pem)."
  value       = cloudflare_origin_ca_certificate.origin.certificate
}

output "origin_private_key" {
  description = "Its private key (/opt/rosseti/certs/origin.key)."
  value       = tls_private_key.origin.private_key_pem
  sensitive   = true
}
