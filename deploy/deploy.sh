#!/usr/bin/env bash
# Rebuilds the app and installs it on the server over SSH.
#
#   ./deploy/deploy.sh ubuntu@16.179.94.230
#
# Needs Node 22.13+ and key-based SSH access on the machine you run it from.
# Extra SSH options can be passed through SSH_OPTS, e.g.
#   SSH_OPTS="-i ~/.ssh/texflow_deploy" ./deploy/deploy.sh ubuntu@16.179.94.230
#
# The server itself is prepared once, following deploy/README.md.
set -euo pipefail

HOST="${1:?usage: deploy.sh user@server}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEPS="$(mktemp -d)"
trap 'rm -rf "$DEPS"' EXIT
SSH=(ssh)
[ -n "${SSH_OPTS:-}" ] && read -r -a SSH <<< "ssh ${SSH_OPTS}"

echo "== front-end =="
cd "$ROOT"
npm ci --no-audit --no-fund
SINGLE_FILE=0 npm run build
node docs/build-api-docs.mjs

echo "== back-end =="
cd "$ROOT/server"
npm ci --no-audit --no-fund
npm run build
cp package.json package-lock.json "$DEPS"/
(cd "$DEPS" && npm ci --omit=dev --no-audit --no-fund)

echo "== upload =="
tar -C "$ROOT/dist" -czf - . | "${SSH[@]}" "$HOST" 'sudo tar -xzf - -C /srv/texflow/public'
tar -C "$ROOT/server" -czf - dist package.json package-lock.json | "${SSH[@]}" "$HOST" 'sudo tar -xzf - -C /srv/texflow/server'
(cd "$DEPS" && tar -czf - node_modules) |
  "${SSH[@]}" "$HOST" 'sudo rm -rf /srv/texflow/server/node_modules && sudo tar -xzf - -C /srv/texflow/server'

echo "== restart =="
"${SSH[@]}" "$HOST" 'sudo chown -R root:root /srv/texflow && sudo chmod -R go-w /srv/texflow && sudo systemctl restart texflow-api && systemctl is-active texflow-api'
echo "deployed"
