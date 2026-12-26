-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Mes desde el que se sigue la rutina (REQ-ROUTINE-10). Null: no se dijo.
ALTER TABLE routines ADD COLUMN started_on text;
