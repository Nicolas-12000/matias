-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Entrenadores (ADR-012). Las personas son de otro módulo (identity): sin FK.
CREATE TABLE coaching_links (
    id uuid PRIMARY KEY,
    athlete_id uuid NOT NULL,
    coach_id uuid NOT NULL,
    status text NOT NULL CHECK (status IN ('PENDING', 'ACTIVE', 'REVOKED')),
    created_at timestamptz NOT NULL DEFAULT now(),
    accepted_at timestamptz,
    authorization_version text, -- texto que leyó el entrenado al aceptar
    ended_at timestamptz,
    ended_by uuid,
    CHECK (athlete_id <> coach_id),
    CHECK (status <> 'ACTIVE' OR (accepted_at IS NOT NULL AND authorization_version IS NOT NULL))
);
-- Un solo vínculo abierto entre las mismas dos personas; los terminados quedan como constancia.
CREATE UNIQUE INDEX coaching_links_open_key ON coaching_links (athlete_id, coach_id) WHERE status <> 'REVOKED';
CREATE INDEX coaching_links_coach_idx ON coaching_links (coach_id);

-- Un código por persona: generar otro reemplaza al anterior y canjearlo lo borra.
CREATE TABLE coaching_invite_codes (
    athlete_id uuid PRIMARY KEY,
    code text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL
);

CREATE TABLE coaching_failed_redeems (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL,
    failed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX coaching_failed_redeems_user_idx ON coaching_failed_redeems (user_id, failed_at);

-- Quién cambió qué en la rutina. El estado va como texto JSON: DSQL no guarda jsonb.
CREATE TABLE coaching_routine_changes (
    id uuid PRIMARY KEY,
    athlete_id uuid NOT NULL,
    coach_id uuid NOT NULL,
    entity text NOT NULL,
    entity_id uuid NOT NULL,
    state_before text,
    state_after text,
    changed_at timestamptz NOT NULL
);
CREATE INDEX coaching_routine_changes_athlete_idx ON coaching_routine_changes (athlete_id, changed_at DESC, id DESC);
