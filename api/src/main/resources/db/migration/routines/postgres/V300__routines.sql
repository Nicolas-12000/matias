-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

CREATE TABLE routines (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    visibility text NOT NULL DEFAULT 'PRIVATE' CHECK (visibility IN ('PRIVATE', 'PUBLIC')),
    copied_from_id uuid,
    is_active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE TABLE routines_days (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    routine_id uuid NOT NULL REFERENCES routines (id),
    day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    kind text NOT NULL CHECK (kind IN ('WORKOUT', 'REST')),
    title text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE TABLE routines_exercises (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    routine_day_id uuid NOT NULL REFERENCES routines_days (id),
    exercise_id uuid NOT NULL, -- sin FK: es de otro módulo (catalog)
    position integer NOT NULL,
    sets smallint NOT NULL CHECK (sets BETWEEN 1 AND 10),
    rep_min smallint NOT NULL CHECK (rep_min >= 1),
    rep_max smallint NOT NULL,
    set_scheme text NOT NULL CHECK (set_scheme IN ('STRAIGHT', 'TOP_SET_BACKOFF')),
    backoff_percent smallint NOT NULL DEFAULT 10 CHECK (backoff_percent BETWEEN 5 AND 30),
    warmup_enabled boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CHECK (rep_max >= rep_min),
    CHECK (set_scheme <> 'TOP_SET_BACKOFF' OR sets >= 2)
);

CREATE INDEX routines_public_idx ON routines (updated_at DESC, id DESC)
    WHERE visibility = 'PUBLIC' AND deleted_at IS NULL;
CREATE INDEX routines_owner_idx ON routines (owner_id, updated_at, id);
CREATE INDEX routines_days_routine_idx ON routines_days (routine_id);
CREATE INDEX routines_exercises_day_idx ON routines_exercises (routine_day_id);
