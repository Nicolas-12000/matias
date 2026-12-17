#!/usr/bin/env bash
# Imprime un token de acceso del emisor OIDC local (docker compose). Uso: scripts/local-token.sh [matias-user|matias-admin]
set -euo pipefail
client="${1:-matias-user}"
curl -fsS --resolve oidc:9000:127.0.0.1 -X POST "http://oidc:9000/default/token" \
  -d grant_type=client_credentials -d client_id="$client" -d client_secret=local -d scope=openid \
  | tr -d "\n " | sed -E 's/.*"access_token":"([^"]+)".*/\1/'
