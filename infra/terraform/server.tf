# One Lightsail server runs the whole shop with Docker Compose
# (infra/production/compose.yml): Cloudflare -> Caddy (HTTPS) -> web + api -> Postgres.
# Right size for 1-5 orders a day; see README "Scaling up" for the next steps.

resource "aws_lightsail_key_pair" "deploy" {
  name       = "rosseti-deploy"
  public_key = var.ssh_public_key
}

resource "aws_lightsail_instance" "shop" {
  name              = "rosseti-shop"
  availability_zone = "${var.region}a"
  blueprint_id      = "ubuntu_24_04"
  bundle_id         = var.instance_bundle
  key_pair_name     = aws_lightsail_key_pair.deploy.name
  user_data         = file("${path.module}/cloud-init.sh")

  add_on {
    type          = "AutoSnapshot"
    snapshot_time = var.snapshot_time_utc
    status        = "Enabled"
  }

  lifecycle {
    # Changing the boot script must never rebuild the live server (and its database).
    ignore_changes = [user_data]
  }
}

resource "aws_lightsail_static_ip" "shop" {
  name = "rosseti-shop-ip"
}

resource "aws_lightsail_static_ip_attachment" "shop" {
  static_ip_name = aws_lightsail_static_ip.shop.name
  instance_name  = aws_lightsail_instance.shop.name
}

# Lightsail firewall: HTTPS only from Cloudflare (nobody can skip the CDN/WAF
# by hitting the IP), plus SSH. Postgres is never exposed.
resource "aws_lightsail_instance_public_ports" "shop" {
  instance_name = aws_lightsail_instance.shop.name

  port_info {
    protocol   = "tcp"
    from_port  = 443
    to_port    = 443
    cidrs      = data.cloudflare_ip_ranges.edge.ipv4_cidrs
    ipv6_cidrs = data.cloudflare_ip_ranges.edge.ipv6_cidrs
  }

  port_info {
    protocol  = "tcp"
    from_port = 22
    to_port   = 22
    cidrs     = var.ssh_allowed_cidrs
  }
}
