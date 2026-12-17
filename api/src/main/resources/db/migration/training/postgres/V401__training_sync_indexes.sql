-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

CREATE INDEX training_deload_periods_sync_idx ON training_deload_periods (owner_id, updated_at, id);
CREATE INDEX training_pause_periods_sync_idx ON training_pause_periods (owner_id, updated_at, id);
CREATE INDEX training_exercise_settings_sync_idx ON training_exercise_settings (owner_id, updated_at, id);
