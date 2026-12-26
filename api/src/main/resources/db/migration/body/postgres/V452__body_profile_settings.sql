-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Lo que la persona cuenta de sí para calcular su plan (REQ-SETTINGS). Una fila por persona.
CREATE TABLE body_profile_settings (
    owner_id uuid PRIMARY KEY,
    sex text CHECK (sex IN ('MALE', 'FEMALE')),
    level text CHECK (level IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
    training_since text CHECK (training_since ~ '^[0-9]{4}-[0-9]{2}$'),
    warmups text NOT NULL CHECK (warmups IN ('ALWAYS', 'FIRST', 'NEVER')),
    cut_kg numeric(4, 2) CHECK (cut_kg > 0 AND cut_kg <= 5),
    maintain_kg numeric(4, 2) CHECK (maintain_kg > 0 AND maintain_kg <= 5),
    bulk_from_kg numeric(4, 2) CHECK (bulk_from_kg > 0 AND bulk_from_kg <= 5),
    bulk_to_kg numeric(4, 2) CHECK (bulk_to_kg <= 5),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    client_updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CHECK ((bulk_from_kg IS NULL) = (bulk_to_kg IS NULL)),
    CHECK (bulk_from_kg IS NULL OR bulk_from_kg <= bulk_to_kg)
);
