-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- La limpieza diaria borra por antigüedad: sin índice sería un barrido completo de una tabla que crece.
CREATE INDEX sync_applied_operations_applied_at_idx ON sync_applied_operations (applied_at);
