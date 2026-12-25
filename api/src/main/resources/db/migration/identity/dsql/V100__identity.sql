-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Punto de partida en DSQL: el mismo esquema que dejan las migraciones de ../postgres (DsqlSchemaTest lo compara).
-- Una sentencia por transacción, y todas se pueden repetir si algo se corta a la mitad; los índices se crean en segundo plano (ADR-004).

CREATE TABLE IF NOT EXISTS identity_users (
    id uuid NOT NULL,
    auth_subject text NOT NULL,
    display_name text,
    time_zone text DEFAULT 'America/Bogota'::text NOT NULL,
    consent_version text,
    consent_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    disabled_at timestamptz,
    birth_date date,
    CONSTRAINT identity_users_pkey PRIMARY KEY (id),
    CONSTRAINT identity_users_auth_subject_key UNIQUE (auth_subject)
);
