-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

CREATE INDEX routines_days_sync_idx ON routines_days (owner_id, updated_at, id);
CREATE INDEX routines_exercises_sync_idx ON routines_exercises (owner_id, updated_at, id);
