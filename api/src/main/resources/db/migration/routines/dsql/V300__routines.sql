-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Punto de partida en DSQL: el mismo esquema que dejan las migraciones de ../postgres (DsqlSchemaTest lo compara).
-- Una sentencia por transacción, y todas se pueden repetir si algo se corta a la mitad; los índices se crean en segundo plano (ADR-004).

CREATE TABLE IF NOT EXISTS routines (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    visibility text DEFAULT 'PRIVATE'::text NOT NULL,
    copied_from_id uuid,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    started_on text,
    CONSTRAINT routines_pkey PRIMARY KEY (id),
    CONSTRAINT routines_visibility_check CHECK (visibility = ANY (ARRAY['PRIVATE'::text, 'PUBLIC'::text]))
);

CREATE INDEX ASYNC IF NOT EXISTS routines_owner_idx ON routines (owner_id, updated_at, id);

CREATE INDEX ASYNC IF NOT EXISTS routines_public_idx ON routines (updated_at DESC, id DESC) WHERE ((visibility = 'PUBLIC'::text) AND (deleted_at IS NULL));

CREATE TABLE IF NOT EXISTS routines_days (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    routine_id uuid NOT NULL,
    day_of_week smallint NOT NULL,
    kind text NOT NULL,
    title text,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT routines_days_pkey PRIMARY KEY (id),
    CONSTRAINT routines_days_routine_id_fkey FOREIGN KEY (routine_id) REFERENCES routines(id),
    CONSTRAINT routines_days_day_of_week_check CHECK (day_of_week >= 1 AND day_of_week <= 7),
    CONSTRAINT routines_days_kind_check CHECK (kind = ANY (ARRAY['WORKOUT'::text, 'REST'::text]))
);

CREATE INDEX ASYNC IF NOT EXISTS routines_days_routine_idx ON routines_days (routine_id);

CREATE INDEX ASYNC IF NOT EXISTS routines_days_sync_idx ON routines_days (owner_id, updated_at, id);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS routines_days_unique_day ON routines_days (routine_id, day_of_week) WHERE (deleted_at IS NULL);

CREATE TABLE IF NOT EXISTS routines_exercises (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    routine_day_id uuid NOT NULL,
    exercise_id uuid NOT NULL,
    position integer NOT NULL,
    sets smallint NOT NULL,
    rep_min smallint NOT NULL,
    rep_max smallint NOT NULL,
    set_scheme text NOT NULL,
    backoff_percent smallint DEFAULT 10 NOT NULL,
    warmup_enabled boolean DEFAULT true NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    warmup_sets smallint,
    note character varying(200),
    rest_seconds smallint,
    CONSTRAINT routines_exercises_pkey PRIMARY KEY (id),
    CONSTRAINT routines_exercises_routine_day_id_fkey FOREIGN KEY (routine_day_id) REFERENCES routines_days(id),
    CONSTRAINT routines_exercises_backoff_percent_check CHECK (backoff_percent >= 5 AND backoff_percent <= 30),
    CONSTRAINT routines_exercises_check CHECK (rep_max >= rep_min),
    CONSTRAINT routines_exercises_check1 CHECK (set_scheme <> 'TOP_SET_BACKOFF'::text OR sets >= 2),
    CONSTRAINT routines_exercises_rep_min_check CHECK (rep_min >= 1),
    CONSTRAINT routines_exercises_set_scheme_check CHECK (set_scheme = ANY (ARRAY['STRAIGHT'::text, 'TOP_SET_BACKOFF'::text])),
    CONSTRAINT routines_exercises_sets_check CHECK (sets >= 1 AND sets <= 10)
);

CREATE INDEX ASYNC IF NOT EXISTS routines_exercises_day_idx ON routines_exercises (routine_day_id);

CREATE INDEX ASYNC IF NOT EXISTS routines_exercises_sync_idx ON routines_exercises (owner_id, updated_at, id);
