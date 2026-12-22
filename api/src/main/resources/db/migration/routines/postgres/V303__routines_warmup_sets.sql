-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Null: la app decide cuántas aproximaciones (REQ-WARM). El rango 0-4 lo valida el dominio.
ALTER TABLE routines_exercises ADD COLUMN warmup_sets smallint;
