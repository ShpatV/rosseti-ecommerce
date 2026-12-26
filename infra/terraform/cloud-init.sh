#!/bin/bash
# First boot only (Terraform ignores later edits; re-run by hand if needed).
set -euxo pipefail

# 2 GB swap: headroom for Next.js + API + Postgres on the 2 GB plan.
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf
  sysctl -p /etc/sysctl.d/99-swap.conf
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y docker.io docker-compose-v2 unattended-upgrades
systemctl enable --now docker
usermod -aG docker ubuntu

# Security updates install themselves; reboots stay manual.
dpkg-reconfigure -f noninteractive unattended-upgrades

# Keep container logs from filling the disk.
cat > /etc/docker/daemon.json <<'JSON'
{ "log-driver": "json-file", "log-opts": { "max-size": "20m", "max-file": "5" } }
JSON
systemctl restart docker

install -d -o ubuntu -g ubuntu -m 750 /opt/rosseti
# Manual `docker compose ...` in /opt/rosseti picks up secrets and the deployed tag.
echo 'export COMPOSE_ENV_FILES=.env,.deployed' >> /home/ubuntu/.bashrc
