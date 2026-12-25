-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Ninguna consulta los usa: por dueño ya sirven los índices de sync, y el orden por fecha lo pone el dispositivo.
DROP INDEX training_sessions_owner_idx;
DROP INDEX training_deload_periods_owner_idx;
DROP INDEX training_pause_periods_owner_idx;
