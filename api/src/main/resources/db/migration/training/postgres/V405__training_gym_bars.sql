-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Las barras de cada gimnasio, junto a sus discos. Una barra puede pesar 0: máquinas guiadas que se registran sin barra.
ALTER TABLE training_equipment_profile_values
    DROP CONSTRAINT training_equipment_profile_values_kind_check,
    DROP CONSTRAINT training_equipment_profile_values_value_check,
    ADD CONSTRAINT training_equipment_profile_values_kind_check
        CHECK (kind IN ('BAR', 'PLATE', 'RACK', 'ADDED_LOAD')),
    ADD CONSTRAINT training_equipment_profile_values_value_check
        CHECK (value <= 1000 AND (value > 0 OR (kind = 'BAR' AND value = 0)));
