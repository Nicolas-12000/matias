-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Cuenta desactivada por el admin: sus tokens vigentes se rechazan aunque no hayan vencido.
ALTER TABLE identity_users ADD COLUMN disabled_at timestamptz;
