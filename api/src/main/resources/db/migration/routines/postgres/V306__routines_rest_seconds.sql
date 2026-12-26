-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Descanso entre series (REQ-REST). Null: lo decide la app; 0: sin descanso. El rango lo valida el dominio.
ALTER TABLE routines_exercises ADD COLUMN rest_seconds smallint;
