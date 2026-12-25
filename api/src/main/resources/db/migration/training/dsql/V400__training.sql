-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Punto de partida en DSQL: el mismo esquema que dejan las migraciones de ../postgres (DsqlSchemaTest lo compara).
-- Una sentencia por transacción, y todas se pueden repetir si algo se corta a la mitad; los índices se crean en segundo plano (ADR-004).

CREATE TABLE IF NOT EXISTS training_deload_periods (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT training_deload_periods_pkey PRIMARY KEY (id),
    CONSTRAINT training_deload_periods_check CHECK (ends_on >= starts_on)
);

CREATE INDEX ASYNC IF NOT EXISTS training_deload_periods_owner_idx ON training_deload_periods (owner_id, starts_on);

CREATE INDEX ASYNC IF NOT EXISTS training_deload_periods_sync_idx ON training_deload_periods (owner_id, updated_at, id);

CREATE TABLE IF NOT EXISTS training_equipment_profiles (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    gym_id uuid NOT NULL,
    equipment_type text NOT NULL,
    unit text NOT NULL,
    bar_weight numeric(7,2),
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT training_equipment_profiles_pkey PRIMARY KEY (id),
    CONSTRAINT training_equipment_profiles_bar_weight_check CHECK (bar_weight >= 0::numeric AND bar_weight <= 50::numeric),
    CONSTRAINT training_equipment_profiles_check CHECK ((equipment_type = 'BARBELL'::text) = (bar_weight IS NOT NULL)),
    CONSTRAINT training_equipment_profiles_equipment_type_check CHECK (equipment_type = ANY (ARRAY['BARBELL'::text, 'DUMBBELL'::text, 'MACHINE'::text, 'CABLE'::text, 'BODYWEIGHT'::text])),
    CONSTRAINT training_equipment_profiles_unit_check CHECK (unit = ANY (ARRAY['KG'::text, 'LB'::text, 'MACHINE_UNITS'::text]))
);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS training_equipment_profiles_key ON training_equipment_profiles (gym_id, equipment_type, unit) WHERE (deleted_at IS NULL);

CREATE INDEX ASYNC IF NOT EXISTS training_equipment_profiles_sync_idx ON training_equipment_profiles (owner_id, updated_at, id);

CREATE TABLE IF NOT EXISTS training_equipment_profile_values (
    profile_id uuid NOT NULL,
    kind text NOT NULL,
    value numeric(7,2) NOT NULL,
    CONSTRAINT training_equipment_profile_values_pkey PRIMARY KEY (profile_id, kind, value),
    CONSTRAINT training_equipment_profile_values_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES training_equipment_profiles(id),
    CONSTRAINT training_equipment_profile_values_kind_check CHECK (kind = ANY (ARRAY['BAR'::text, 'PLATE'::text, 'RACK'::text, 'ADDED_LOAD'::text])),
    CONSTRAINT training_equipment_profile_values_value_check CHECK (value <= 1000::numeric AND (value > 0::numeric OR kind = 'BAR'::text AND value = 0::numeric))
);

CREATE TABLE IF NOT EXISTS training_exercise_settings (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    exercise_id uuid NOT NULL,
    increment numeric(7,2),
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    gym_id uuid,
    unit text DEFAULT 'KG'::text NOT NULL,
    bar_weight numeric(7,2),
    CONSTRAINT training_exercise_settings_pkey PRIMARY KEY (id),
    CONSTRAINT training_exercise_settings_increment_check CHECK (increment > 0::numeric),
    CONSTRAINT training_exercise_settings_unit_check CHECK (unit = ANY (ARRAY['KG'::text, 'LB'::text]))
);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS training_exercise_settings_key ON training_exercise_settings (owner_id, exercise_id, COALESCE(gym_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE (deleted_at IS NULL);

CREATE INDEX ASYNC IF NOT EXISTS training_exercise_settings_sync_idx ON training_exercise_settings (owner_id, updated_at, id);

CREATE TABLE IF NOT EXISTS training_gyms (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    unit text NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT training_gyms_pkey PRIMARY KEY (id),
    CONSTRAINT training_gyms_name_check CHECK (char_length(name) >= 1 AND char_length(name) <= 60),
    CONSTRAINT training_gyms_unit_check CHECK (unit = ANY (ARRAY['KG'::text, 'LB'::text]))
);

CREATE INDEX ASYNC IF NOT EXISTS training_gyms_sync_idx ON training_gyms (owner_id, updated_at, id);

CREATE TABLE IF NOT EXISTS training_pause_periods (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    reason text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT training_pause_periods_pkey PRIMARY KEY (id),
    CONSTRAINT training_pause_periods_check CHECK (ends_on >= starts_on),
    CONSTRAINT training_pause_periods_reason_check CHECK (reason = ANY (ARRAY['TRAVEL'::text, 'ILLNESS'::text, 'OTHER'::text]))
);

CREATE INDEX ASYNC IF NOT EXISTS training_pause_periods_owner_idx ON training_pause_periods (owner_id, starts_on);

CREATE INDEX ASYNC IF NOT EXISTS training_pause_periods_sync_idx ON training_pause_periods (owner_id, updated_at, id);

CREATE TABLE IF NOT EXISTS training_sessions (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    routine_day_id uuid,
    local_date date NOT NULL,
    started_at timestamptz NOT NULL,
    finished_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    gym_id uuid,
    status text DEFAULT 'COMPLETED'::text NOT NULL,
    incomplete_reason text,
    CONSTRAINT training_sessions_pkey PRIMARY KEY (id),
    CONSTRAINT training_sessions_incomplete_reason_check CHECK (incomplete_reason = ANY (ARRAY['NO_TIME'::text, 'FATIGUE'::text, 'OTHER'::text])),
    CONSTRAINT training_sessions_status_check CHECK (status = ANY (ARRAY['IN_PROGRESS'::text, 'COMPLETED'::text, 'INCOMPLETE'::text, 'AUTO_CLOSED'::text, 'DISCARDED'::text]))
);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS training_sessions_one_open ON training_sessions (owner_id) WHERE ((status = 'IN_PROGRESS'::text) AND (deleted_at IS NULL));

CREATE INDEX ASYNC IF NOT EXISTS training_sessions_owner_idx ON training_sessions (owner_id, local_date);

CREATE INDEX ASYNC IF NOT EXISTS training_sessions_sync_idx ON training_sessions (owner_id, updated_at, id);

CREATE TABLE IF NOT EXISTS training_set_entries (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    session_id uuid NOT NULL,
    exercise_id uuid NOT NULL,
    set_number smallint NOT NULL,
    side text,
    weight numeric(7,2) NOT NULL,
    reps smallint,
    duration_seconds integer,
    performed_at timestamptz NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    client_updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    is_warmup boolean DEFAULT false NOT NULL,
    unit text DEFAULT 'KG'::text NOT NULL,
    weight_kg numeric(10,4) NOT NULL,
    CONSTRAINT training_set_entries_pkey PRIMARY KEY (id),
    CONSTRAINT training_set_entries_session_id_fkey FOREIGN KEY (session_id) REFERENCES training_sessions(id),
    CONSTRAINT training_set_entries_check CHECK (num_nonnulls(reps, duration_seconds) = 1),
    CONSTRAINT training_set_entries_duration_seconds_check CHECK (duration_seconds >= 0),
    CONSTRAINT training_set_entries_reps_check CHECK (reps >= 0 AND reps <= 100),
    CONSTRAINT training_set_entries_set_number_check CHECK (set_number >= 1),
    CONSTRAINT training_set_entries_side_check CHECK (side = ANY (ARRAY['LEFT'::text, 'RIGHT'::text])),
    CONSTRAINT training_set_entries_unit_check CHECK (unit = ANY (ARRAY['KG'::text, 'LB'::text])),
    CONSTRAINT training_set_entries_weight_check CHECK (weight >= 0::numeric)
);

CREATE INDEX ASYNC IF NOT EXISTS training_set_entries_history_idx ON training_set_entries (owner_id, exercise_id, performed_at);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS training_set_entries_natural_key ON training_set_entries (session_id, exercise_id, is_warmup, set_number, COALESCE(side, ''::text)) WHERE (deleted_at IS NULL);

CREATE INDEX ASYNC IF NOT EXISTS training_set_entries_session_idx ON training_set_entries (session_id);

CREATE INDEX ASYNC IF NOT EXISTS training_set_entries_sync_idx ON training_set_entries (owner_id, updated_at, id);
