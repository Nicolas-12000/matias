-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

CREATE TABLE catalog_exercises (
    id uuid PRIMARY KEY,
    owner_id uuid,
    scope text NOT NULL CHECK (scope IN ('GLOBAL', 'PERSONAL')),
    name text NOT NULL,
    equipment_type text NOT NULL CHECK (equipment_type IN ('BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT', 'OTHER')),
    measure text NOT NULL CHECK (measure IN ('REPS', 'SECONDS')),
    load_direction text NOT NULL CHECK (load_direction IN ('ADDED', 'ASSISTED')),
    laterality text NOT NULL CHECK (laterality IN ('BILATERAL', 'UNILATERAL')),
    bodyweight_factor numeric(4, 2),
    default_increment numeric(7, 2),
    archived_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CHECK ((scope = 'GLOBAL' AND owner_id IS NULL) OR (scope = 'PERSONAL' AND owner_id IS NOT NULL))
);

CREATE TABLE catalog_exercise_muscles (
    exercise_id uuid NOT NULL REFERENCES catalog_exercises (id),
    muscle text NOT NULL CHECK (muscle IN ('CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES', 'ABS')),
    role text NOT NULL CHECK (role IN ('PRIMARY', 'SECONDARY')),
    PRIMARY KEY (exercise_id, muscle)
);
