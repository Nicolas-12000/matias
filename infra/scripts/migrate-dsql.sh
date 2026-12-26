#!/usr/bin/env bash
# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño
#
# Aplica las migraciones de DSQL que falten y deja a la API solo con permiso de leer y escribir filas
# (ADR-004, ADR-015). Con psql cada sentencia es su propia transacción, que es lo que DSQL pide.
# Uso: infra/scripts/migrate-dsql.sh <host del clúster> <arn del rol>...
set -euo pipefail
die() { echo "migrate: $*" >&2; exit 1; }

host="${1:-}"
[[ "$host" =~ ^[a-z0-9]+\.dsql\.([a-z0-9-]+)\.on\.aws$ ]] || die "usage: migrate-dsql.sh <id>.dsql.<region>.on.aws <role arn>..."
region="${BASH_REMATCH[1]}"
shift
for arn in "$@"; do
  [[ "$arn" =~ ^arn:aws:iam::[0-9]{12}:role/[A-Za-z0-9_-]+$ ]] || die "not a role: $arn"
done
for tool in aws psql; do command -v "$tool" >/dev/null || die "$tool is not installed"; done

PGPASSWORD="$(aws dsql generate-db-connect-admin-auth-token --hostname "$host" --region "$region" --expires-in 900)"
export PGPASSWORD PGHOST="$host" PGUSER=admin PGDATABASE=postgres PGSSLMODE=verify-full PGSSLROOTCERT=system
sql() { psql -X -q -A -t -v ON_ERROR_STOP=1 "$@"; }

sql -c "CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
applied=" $(sql -c "SELECT version FROM schema_migrations" | tr '\n' ' ') "

# Los índices se crean en segundo plano. Se esperan tras cada archivo: el siguiente puede insertar filas,
# y ON CONFLICT no admite un índice único a medio crear.
wait_for_indexes() {
  local pending i
  for ((i = 0; i < 60; i++)); do
    pending="$(sql -c "SELECT count(*) FROM sys.jobs WHERE status IN ('submitted', 'processing')")"
    [ "$pending" = 0 ] && return
    sleep 5
  done
  die "$pending indexes are still being built"
}

cd "$(dirname "$0")/../../api/src/main/resources/db/migration"
for file in $(ls */dsql/V*.sql | awk -F/ '{print $3 " " $0}' | sort -V | cut -d' ' -f2); do
  version="$(basename "$file" .sql)"
  [[ "$applied" == *" $version "* ]] && continue
  echo "migrate: $version"
  # DSQL falla con OC001 (40001) si un índice en segundo plano cambió el catálogo. Cada archivo se puede repetir.
  for try in 1 2 3; do
    sql -f "$file" >/dev/null && break
    [ "$try" = 3 ] && die "$version failed"
    sleep 10
  done
  wait_for_indexes
  sql -c "INSERT INTO schema_migrations (version) VALUES ('$version')"
done

# Una corrida anterior pudo dejar alguno en camino; la API no se publica con uno a medias.
wait_for_indexes
broken="$(sql -c "SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid")"
[ -z "$broken" ] || die "these indexes failed, drop them and run again: $broken"

[ -n "$(sql -c "SELECT 1 FROM pg_roles WHERE rolname = 'matias_app'")" ] || sql -c "CREATE ROLE matias_app WITH LOGIN"
# USAGE sobre public ya la tiene todo rol, y DSQL no deja concederla.
sql -c "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO matias_app"
sql -c "REVOKE ALL ON schema_migrations FROM matias_app"
for arn in "$@"; do sql -c "AWS IAM GRANT matias_app TO '$arn'"; done
echo "migrate: up to date"
