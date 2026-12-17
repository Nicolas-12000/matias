-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Pull: filas propias y globales (owner_id nulo) por (updated_at, id).
CREATE INDEX catalog_exercises_sync_idx ON catalog_exercises (owner_id, updated_at, id);
