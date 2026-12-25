-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Punto de partida en DSQL: el mismo esquema que dejan las migraciones de ../postgres (DsqlSchemaTest lo compara).
-- Una sentencia por transacción, y todas se pueden repetir si algo se corta a la mitad; los índices se crean en segundo plano (ADR-004).

CREATE TABLE IF NOT EXISTS coaching_failed_redeems (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    failed_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT coaching_failed_redeems_pkey PRIMARY KEY (id)
);

CREATE INDEX ASYNC IF NOT EXISTS coaching_failed_redeems_user_idx ON coaching_failed_redeems (user_id, failed_at);

CREATE TABLE IF NOT EXISTS coaching_invite_codes (
    athlete_id uuid NOT NULL,
    code text NOT NULL,
    expires_at timestamptz NOT NULL,
    CONSTRAINT coaching_invite_codes_pkey PRIMARY KEY (athlete_id),
    CONSTRAINT coaching_invite_codes_code_key UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS coaching_links (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    coach_id uuid NOT NULL,
    status text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    accepted_at timestamptz,
    authorization_version text,
    ended_at timestamptz,
    ended_by uuid,
    CONSTRAINT coaching_links_pkey PRIMARY KEY (id),
    CONSTRAINT coaching_links_check CHECK (athlete_id <> coach_id),
    CONSTRAINT coaching_links_check1 CHECK (status <> 'ACTIVE'::text OR accepted_at IS NOT NULL AND authorization_version IS NOT NULL),
    CONSTRAINT coaching_links_status_check CHECK (status = ANY (ARRAY['PENDING'::text, 'ACTIVE'::text, 'REVOKED'::text]))
);

CREATE INDEX ASYNC IF NOT EXISTS coaching_links_coach_idx ON coaching_links (coach_id);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS coaching_links_open_key ON coaching_links (athlete_id, coach_id) WHERE (status <> 'REVOKED'::text);

CREATE TABLE IF NOT EXISTS coaching_routine_changes (
    id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    coach_id uuid NOT NULL,
    entity text NOT NULL,
    entity_id uuid NOT NULL,
    state_before text,
    state_after text,
    changed_at timestamptz NOT NULL,
    CONSTRAINT coaching_routine_changes_pkey PRIMARY KEY (id)
);

CREATE INDEX ASYNC IF NOT EXISTS coaching_routine_changes_athlete_idx ON coaching_routine_changes (athlete_id, changed_at DESC, id DESC);
