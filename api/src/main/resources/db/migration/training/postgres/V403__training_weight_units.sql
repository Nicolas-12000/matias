-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Unidad por serie (tal como se registró) y su peso derivado en kg, solo para estadísticas.
ALTER TABLE training_set_entries ADD COLUMN unit text NOT NULL DEFAULT 'KG' CHECK (unit IN ('KG', 'LB'));
ALTER TABLE training_set_entries ADD COLUMN weight_kg numeric(10, 4);
UPDATE training_set_entries SET weight_kg = weight;
ALTER TABLE training_set_entries ALTER COLUMN weight_kg SET NOT NULL;

-- Ajustes por (dueño, gimnasio, ejercicio): unidad del ejercicio; el salto pasa a ser opcional.
ALTER TABLE training_exercise_settings ADD COLUMN gym_id uuid;
ALTER TABLE training_exercise_settings ADD COLUMN unit text NOT NULL DEFAULT 'KG' CHECK (unit IN ('KG', 'LB'));
ALTER TABLE training_exercise_settings ALTER COLUMN increment DROP NOT NULL;
DROP INDEX training_exercise_settings_key;
CREATE UNIQUE INDEX training_exercise_settings_key
    ON training_exercise_settings (owner_id, exercise_id, COALESCE(gym_id, '00000000-0000-0000-0000-000000000000'::uuid))
    WHERE deleted_at IS NULL;

-- Un gimnasio guarda un perfil por tipo de equipo y unidad (kg y lb a la vez).
DROP INDEX training_equipment_profiles_key;
CREATE UNIQUE INDEX training_equipment_profiles_key
    ON training_equipment_profiles (gym_id, equipment_type, unit) WHERE deleted_at IS NULL;
