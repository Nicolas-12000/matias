-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Barra propia de un ejercicio (barra Z, de 15 kg...), en la unidad del ejercicio. Null = la barra del gimnasio.
ALTER TABLE training_exercise_settings ADD COLUMN bar_weight numeric(7, 2);
