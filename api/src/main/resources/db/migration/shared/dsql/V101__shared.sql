-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Punto de partida en DSQL: el mismo esquema que dejan las migraciones de ../postgres (DsqlSchemaTest lo compara).
-- Una sentencia por transacción, y todas se pueden repetir si algo se corta a la mitad; los índices se crean en segundo plano (ADR-004).

CREATE TABLE IF NOT EXISTS security_blocks (
    block_key text NOT NULL,
    blocked_until timestamptz NOT NULL,
    CONSTRAINT security_blocks_pkey PRIMARY KEY (block_key)
);

CREATE INDEX ASYNC IF NOT EXISTS security_blocks_until_idx ON security_blocks (blocked_until);
