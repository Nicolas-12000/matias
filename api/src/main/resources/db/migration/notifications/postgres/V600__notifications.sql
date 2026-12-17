-- SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
-- Copyright (c) 2026 Nicolás Alejandro García Pasmiño

CREATE TABLE notifications_preferences (
    owner_id uuid PRIMARY KEY,
    local_time time NOT NULL DEFAULT '06:00',
    time_zone text NOT NULL DEFAULT 'America/Bogota',
    enabled boolean NOT NULL DEFAULT true,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications_subscriptions (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Una suscripción por navegador y persona; el job diario lee por dueño.
CREATE UNIQUE INDEX notifications_subscriptions_endpoint_key ON notifications_subscriptions (owner_id, endpoint);
-- El job busca a quienes están activos; son pocas filas, pero el filtro queda con índice.
CREATE INDEX notifications_preferences_enabled_idx ON notifications_preferences (enabled) WHERE enabled;
