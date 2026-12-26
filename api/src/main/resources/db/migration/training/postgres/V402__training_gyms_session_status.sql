-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Gimnasios, perfiles de equipo, estado de la sesión y aproximaciones (AGENTS.md §2 y §5).

CREATE TABLE training_gyms (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
    unit text NOT NULL CHECK (unit IN ('KG', 'LB')),
    is_default boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE TABLE training_equipment_profiles (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    gym_id uuid NOT NULL,
    equipment_type text NOT NULL
        CHECK (equipment_type IN ('BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT')),
    unit text NOT NULL CHECK (unit IN ('KG', 'LB', 'MACHINE_UNITS')),
    bar_weight numeric(7, 2) CHECK (bar_weight BETWEEN 0 AND 50),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CHECK ((equipment_type = 'BARBELL') = (bar_weight IS NOT NULL))
);

-- Discos, estante de mancuernas y lastres: filas hijas, no listas en una columna (portable a DSQL).
CREATE TABLE training_equipment_profile_values (
    profile_id uuid NOT NULL REFERENCES training_equipment_profiles (id),
    kind text NOT NULL CHECK (kind IN ('PLATE', 'RACK', 'ADDED_LOAD')),
    value numeric(7, 2) NOT NULL CHECK (value > 0 AND value <= 1000),
    PRIMARY KEY (profile_id, kind, value)
);

-- Un perfil por gimnasio y tipo de equipo (llave natural de "crear perfil").
CREATE UNIQUE INDEX training_equipment_profiles_key
    ON training_equipment_profiles (gym_id, equipment_type) WHERE deleted_at IS NULL;
CREATE INDEX training_gyms_sync_idx ON training_gyms (owner_id, updated_at, id);
CREATE INDEX training_equipment_profiles_sync_idx
    ON training_equipment_profiles (owner_id, updated_at, id);

-- Sesión: gimnasio opcional (null = "Mi gimnasio"), estado y motivo de una sesión incompleta.
ALTER TABLE training_sessions
    ADD COLUMN gym_id uuid,
    ADD COLUMN status text NOT NULL DEFAULT 'COMPLETED'
        CHECK (status IN ('IN_PROGRESS', 'COMPLETED', 'INCOMPLETE', 'AUTO_CLOSED', 'DISCARDED')),
    ADD COLUMN incomplete_reason text CHECK (incomplete_reason IN ('NO_TIME', 'FATIGUE', 'OTHER'));

-- Como máximo una sesión abierta por persona (AGENTS.md §2, regla 1).
CREATE UNIQUE INDEX training_sessions_one_open
    ON training_sessions (owner_id) WHERE status = 'IN_PROGRESS' AND deleted_at IS NULL;

-- Aproximaciones: se guardan aparte de las series de trabajo y entran en la llave natural.
ALTER TABLE training_set_entries ADD COLUMN is_warmup boolean NOT NULL DEFAULT false;
DROP INDEX training_set_entries_natural_key;
CREATE UNIQUE INDEX training_set_entries_natural_key
    ON training_set_entries (session_id, exercise_id, is_warmup, set_number, COALESCE(side, ''))
    WHERE deleted_at IS NULL;
