-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

CREATE TABLE identity_users (
    id uuid PRIMARY KEY,
    auth_subject text NOT NULL UNIQUE,
    display_name text,
    time_zone text NOT NULL DEFAULT 'America/Bogota',
    consent_version text,
    consent_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);
