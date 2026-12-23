-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Fecha completa, opcional y puesta por la persona: la edad cambia el día del cumpleaños (REQ-ACCOUNT-12).
-- `birth_year` (V103) ya no se usa; quitarla es una migración destructiva y va aparte.
ALTER TABLE identity_users ADD COLUMN birth_date date;
