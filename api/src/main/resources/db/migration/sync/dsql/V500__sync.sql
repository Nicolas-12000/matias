-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Punto de partida en DSQL: el mismo esquema que dejan las migraciones de ../postgres (DsqlSchemaTest lo compara).
-- Una sentencia por transacción, y todas se pueden repetir si algo se corta a la mitad; los índices se crean en segundo plano (ADR-004).

CREATE TABLE IF NOT EXISTS sync_applied_operations (
    owner_id uuid NOT NULL,
    op_id uuid NOT NULL,
    result text NOT NULL,
    code text,
    error_id text,
    applied_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT sync_applied_operations_pkey PRIMARY KEY (owner_id, op_id),
    CONSTRAINT sync_applied_operations_result_check CHECK (result = ANY (ARRAY['APPLIED'::text, 'REJECTED'::text]))
);

CREATE INDEX ASYNC IF NOT EXISTS sync_applied_operations_applied_at_idx ON sync_applied_operations (applied_at);

CREATE TABLE IF NOT EXISTS sync_idempotency_keys (
    owner_id uuid NOT NULL,
    key text NOT NULL,
    request_hash text NOT NULL,
    response_status integer NOT NULL,
    response_body text NOT NULL,
    expires_at timestamptz NOT NULL,
    CONSTRAINT sync_idempotency_keys_pkey PRIMARY KEY (owner_id, key)
);
