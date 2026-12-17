-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

CREATE TABLE training_sessions (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    routine_day_id uuid, -- sin FK: es de otro módulo (routines)
    local_date date NOT NULL,
    started_at timestamptz NOT NULL,
    finished_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE TABLE training_set_entries (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    session_id uuid NOT NULL REFERENCES training_sessions (id),
    exercise_id uuid NOT NULL, -- sin FK: es de otro módulo (catalog)
    set_number smallint NOT NULL CHECK (set_number >= 1),
    side text CHECK (side IN ('LEFT', 'RIGHT')),
    weight numeric(7, 2) NOT NULL CHECK (weight >= 0),
    reps smallint CHECK (reps BETWEEN 0 AND 100),
    duration_seconds integer CHECK (duration_seconds >= 0),
    performed_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    -- exactamente uno de reps o duration_seconds, según la medida del ejercicio
    CHECK (num_nonnulls(reps, duration_seconds) = 1)
);

CREATE TABLE training_deload_periods (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CHECK (ends_on >= starts_on)
);

CREATE TABLE training_pause_periods (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    reason text NOT NULL CHECK (reason IN ('TRAVEL', 'ILLNESS', 'OTHER')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CHECK (ends_on >= starts_on)
);

CREATE TABLE training_exercise_settings (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    exercise_id uuid NOT NULL,
    increment numeric(7, 2) NOT NULL CHECK (increment > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

-- Llave natural de "registrar serie" (AGENTS.md §7, categoría A): el segundo toque es un UPSERT.
CREATE UNIQUE INDEX training_set_entries_natural_key
    ON training_set_entries (session_id, exercise_id, set_number, COALESCE(side, ''))
    WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX training_exercise_settings_key
    ON training_exercise_settings (owner_id, exercise_id) WHERE deleted_at IS NULL;
CREATE INDEX training_sessions_owner_idx ON training_sessions (owner_id, local_date);
CREATE INDEX training_sessions_sync_idx ON training_sessions (owner_id, updated_at, id);
CREATE INDEX training_set_entries_session_idx ON training_set_entries (session_id);
CREATE INDEX training_set_entries_history_idx
    ON training_set_entries (owner_id, exercise_id, performed_at);
CREATE INDEX training_set_entries_sync_idx ON training_set_entries (owner_id, updated_at, id);
CREATE INDEX training_deload_periods_owner_idx ON training_deload_periods (owner_id, starts_on);
CREATE INDEX training_pause_periods_owner_idx ON training_pause_periods (owner_id, starts_on);
