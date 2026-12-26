#!/usr/bin/env bash
# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño
#
# Borra toda la infraestructura de un ambiente (AGENTS.md §12). Es irreversible: base y cuentas incluidas.
# Uso: infra/scripts/destroy.sh <env> --confirm-users-exported [--include-bootstrap]
# Pide MATIAS_AWS_ACCOUNT_ID y las variables TF_VAR_* del stack. Nunca corre en CI.
set -euo pipefail
die() { echo "destroy: $*" >&2; exit 1; }

[ -z "${CI:-}" ] || die "never runs in CI"
env="${1:-}"
[[ "$env" =~ ^[a-z][a-z0-9-]*$ ]] || die "usage: destroy.sh <env> --confirm-users-exported [--include-bootstrap]"
shift
exported=false bootstrap=false
for arg in "$@"; do
  case "$arg" in
    --confirm-users-exported) exported=true ;;
    --include-bootstrap) bootstrap=true ;;
    *) die "unknown option: $arg" ;;
  esac
done
$exported || die "everyone must download their data first (GET /v1/me/export); then add --confirm-users-exported"
for tool in aws terraform; do command -v "$tool" >/dev/null || die "$tool is not installed"; done

export AWS_REGION="${TF_VAR_region:-us-east-1}"
: "${MATIAS_AWS_ACCOUNT_ID:?destroy: set the expected account}"
account="$(aws sts get-caller-identity --query Account --output text)"
[ "$account" = "$MATIAS_AWS_ACCOUNT_ID" ] || die "active account is $account, expected $MATIAS_AWS_ACCOUNT_ID"

root="$(cd "$(dirname "$0")/../terraform" && pwd)"
export TF_WORKSPACE="matias-$env" TF_VAR_account_id="$account"
terraform -chdir="$root/aws" init -input=false
terraform -chdir="$root/aws" plan -destroy -input=false

read -r -p "This cannot be undone. Type 'destroy $env' to continue: " answer
[ "$answer" = "destroy $env" ] || die "cancelled, nothing was deleted"

# La protección contra borrado se quita en un paso propio: destroy no aplica cambios antes de borrar.
# Solo las dos piezas protegidas: aplicar todo repetiría el error de un despliegue a medias y no dejaría borrar.
terraform -chdir="$root/aws" apply -input=false -auto-approve -var allow_destroy=true \
  -target=aws_dsql_cluster.main -target=aws_cognito_user_pool.people
terraform -chdir="$root/aws" destroy -input=false -auto-approve -var allow_destroy=true
if $bootstrap; then
  export TF_WORKSPACE=matias-bootstrap
  terraform -chdir="$root/bootstrap" init -input=false
  terraform -chdir="$root/bootstrap" destroy -input=false -auto-approve
fi

# El presupuesto vive en el bootstrap: sin --include-bootstrap es normal que siga.
$bootstrap && keep='^$' || keep=':budgets:'
left="$(aws resourcegroupstaggingapi get-resources --tag-filters Key=project,Values=matias --query 'ResourceTagMappingList[].ResourceARN' --output text | tr '\t' '\n' | grep -v "$keep" || true)"
if [ -n "$left" ]; then
  echo "$left"
  die "tagged resources remain (listed above)"
fi
echo "destroy: nothing tagged project=matias is left"
