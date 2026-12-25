-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

-- Punto de partida en DSQL: el mismo esquema que dejan las migraciones de ../postgres (DsqlSchemaTest lo compara).
-- Una sentencia por transacción, y todas se pueden repetir si algo se corta a la mitad; los índices se crean en segundo plano (ADR-004).

CREATE TABLE IF NOT EXISTS notifications_preferences (
    owner_id uuid NOT NULL,
    local_time time without time zone DEFAULT '06:00:00'::time without time zone NOT NULL,
    time_zone text DEFAULT 'America/Bogota'::text NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT notifications_preferences_pkey PRIMARY KEY (owner_id)
);

CREATE INDEX ASYNC IF NOT EXISTS notifications_preferences_enabled_idx ON notifications_preferences (enabled) WHERE enabled;

CREATE TABLE IF NOT EXISTS notifications_subscriptions (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT notifications_subscriptions_pkey PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ASYNC IF NOT EXISTS notifications_subscriptions_endpoint_key ON notifications_subscriptions (owner_id, endpoint);
