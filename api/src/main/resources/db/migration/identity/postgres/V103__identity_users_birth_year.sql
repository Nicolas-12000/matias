-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Solo el año, opcional y puesto por la persona. Nunca la fecha completa (REQ-ACCOUNT-12).
ALTER TABLE identity_users ADD COLUMN birth_year integer;
