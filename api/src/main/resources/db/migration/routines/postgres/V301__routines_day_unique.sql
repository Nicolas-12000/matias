-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Una rutina tiene como máximo un día por día de la semana (AGENTS.md §2: semana fija de 7 días).
CREATE UNIQUE INDEX routines_days_unique_day ON routines_days (routine_id, day_of_week)
    WHERE deleted_at IS NULL;
