#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu VM on Oracle Cloud for the ASIMBV site.
# Run as the default "ubuntu" user:  bash deploy/setup-server.sh
set -euo pipefail

echo "==> System updates"
sudo apt-get update
sudo DEBIAN_FRONTEND=noninteractive apt-get -y upgrade
sudo DEBIAN_FRONTEND=noninteractive apt-get -y install unattended-upgrades fail2ban git curl

echo "==> Automatic security updates"
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Firewall: allow HTTP/HTTPS (Oracle's Ubuntu image rejects everything except SSH)"
reject_line=$(sudo iptables -L INPUT --line-numbers -n | awk '$2=="REJECT" {print $1; exit}')
allow() { # $1 = proto, $2 = port
  if ! sudo iptables -C INPUT -p "$1" --dport "$2" -j ACCEPT 2>/dev/null; then
    if [ -n "$reject_line" ]; then
      sudo iptables -I INPUT "$reject_line" -p "$1" --dport "$2" -j ACCEPT
    else
      sudo iptables -A INPUT -p "$1" --dport "$2" -j ACCEPT
    fi
  fi
}
allow tcp 80
allow tcp 443
allow udp 443
sudo netfilter-persistent save

SWAP_SIZE="${SWAP_SIZE:-2G}"   # use SWAP_SIZE=4G on the 1 GB Micro VM
echo "==> $SWAP_SIZE swap"
if ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l "$SWAP_SIZE" /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "==> Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
fi
sudo usermod -aG docker "$USER"

echo
echo "Done. Log out and back in (so the docker group applies), then continue with deploy/DEPLOY.md."
