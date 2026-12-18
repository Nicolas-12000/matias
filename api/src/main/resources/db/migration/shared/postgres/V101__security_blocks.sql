-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Expulsiones temporales por ráfaga (AGENTS.md 10.3). La llave es "sub:<uuid>" o "ip:<hash>", nunca la IP en claro.
CREATE TABLE security_blocks (
    block_key text PRIMARY KEY,
    blocked_until timestamptz NOT NULL
);

CREATE INDEX security_blocks_until_idx ON security_blocks (blocked_until);
