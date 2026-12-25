-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Punto de partida en DSQL: el mismo esquema que dejan las migraciones de ../postgres (DsqlSchemaTest lo compara).
-- Una sentencia por transacción, y todas se pueden repetir si algo se corta a la mitad; los índices se crean en segundo plano (ADR-004).

CREATE TABLE IF NOT EXISTS body_entries (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    local_date date NOT NULL,
    weight_kg numeric(5,2) NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT body_entries_pkey PRIMARY KEY (id),
    CONSTRAINT body_entries_weight_kg_check CHECK (weight_kg > 0::numeric AND weight_kg <= 1000::numeric)
);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS body_entries_day_key ON body_entries (owner_id, local_date) WHERE (deleted_at IS NULL);

CREATE INDEX ASYNC IF NOT EXISTS body_entries_sync_idx ON body_entries (owner_id, updated_at, id);

CREATE TABLE IF NOT EXISTS body_goals (
    owner_id uuid NOT NULL,
    target_kg numeric(5,2) NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT body_goals_pkey PRIMARY KEY (owner_id),
    CONSTRAINT body_goals_target_kg_check CHECK (target_kg > 0::numeric AND target_kg <= 1000::numeric)
);

CREATE TABLE IF NOT EXISTS body_phases (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    phase text NOT NULL,
    started_on date NOT NULL,
    ended_on date,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT body_phases_pkey PRIMARY KEY (id),
    CONSTRAINT body_phases_check CHECK (ended_on IS NULL OR ended_on >= started_on),
    CONSTRAINT body_phases_phase_check CHECK (phase = ANY (ARRAY['CUT'::text, 'MAINTAIN'::text, 'BULK'::text]))
);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS body_phases_one_open ON body_phases (owner_id) WHERE ((ended_on IS NULL) AND (deleted_at IS NULL));

CREATE INDEX ASYNC IF NOT EXISTS body_phases_owner_idx ON body_phases (owner_id, started_on);

CREATE INDEX ASYNC IF NOT EXISTS body_phases_sync_idx ON body_phases (owner_id, updated_at, id);

CREATE TABLE IF NOT EXISTS body_profile_settings (
    owner_id uuid NOT NULL,
    sex text,
    level text,
    training_since text,
    cut_kg numeric(4,2),
    maintain_kg numeric(4,2),
    bulk_from_kg numeric(4,2),
    bulk_to_kg numeric(4,2),
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT body_profile_settings_pkey PRIMARY KEY (owner_id),
    CONSTRAINT body_profile_settings_bulk_from_kg_check CHECK (bulk_from_kg > 0::numeric AND bulk_from_kg <= 5::numeric),
    CONSTRAINT body_profile_settings_bulk_to_kg_check CHECK (bulk_to_kg <= 5::numeric),
    CONSTRAINT body_profile_settings_check CHECK ((bulk_from_kg IS NULL) = (bulk_to_kg IS NULL)),
    CONSTRAINT body_profile_settings_check1 CHECK (bulk_from_kg IS NULL OR bulk_from_kg <= bulk_to_kg),
    CONSTRAINT body_profile_settings_cut_kg_check CHECK (cut_kg > 0::numeric AND cut_kg <= 5::numeric),
    CONSTRAINT body_profile_settings_level_check CHECK (level = ANY (ARRAY['BEGINNER'::text, 'INTERMEDIATE'::text, 'ADVANCED'::text])),
    CONSTRAINT body_profile_settings_maintain_kg_check CHECK (maintain_kg > 0::numeric AND maintain_kg <= 5::numeric),
    CONSTRAINT body_profile_settings_sex_check CHECK (sex = ANY (ARRAY['MALE'::text, 'FEMALE'::text])),
    CONSTRAINT body_profile_settings_training_since_check CHECK (training_since ~ '^[0-9]{4}-[0-9]{2}$'::text)
);
