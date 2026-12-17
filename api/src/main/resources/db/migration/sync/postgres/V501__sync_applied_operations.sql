-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- La llave es (owner_id, op_id): un usuario no puede reusar el opId de otro para ver su resultado.
CREATE TABLE sync_applied_operations (
    owner_id uuid NOT NULL,
    op_id uuid NOT NULL,
    result text NOT NULL CHECK (result IN ('APPLIED', 'REJECTED')),
    code text,
    error_id text,
    applied_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (owner_id, op_id)
);
