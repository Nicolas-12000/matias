-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

CREATE TABLE body_entries (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    local_date date NOT NULL,
    weight_kg numeric(5, 2) NOT NULL CHECK (weight_kg > 0 AND weight_kg <= 1000),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE TABLE body_goals (
    owner_id uuid PRIMARY KEY,
    target_kg numeric(5, 2) NOT NULL CHECK (target_kg > 0 AND target_kg <= 1000),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE TABLE body_phases (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    phase text NOT NULL CHECK (phase IN ('CUT', 'MAINTAIN', 'BULK')),
    started_on date NOT NULL,
    ended_on date,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CHECK (ended_on IS NULL OR ended_on >= started_on)
);

-- Un peso por día y por usuario (categoría A) y como máximo una fase abierta por usuario.
CREATE UNIQUE INDEX body_entries_day_key ON body_entries (owner_id, local_date) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX body_phases_one_open ON body_phases (owner_id)
    WHERE ended_on IS NULL AND deleted_at IS NULL;
CREATE INDEX body_entries_sync_idx ON body_entries (owner_id, updated_at, id);
CREATE INDEX body_phases_owner_idx ON body_phases (owner_id, started_on);
