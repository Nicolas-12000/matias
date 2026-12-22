// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Aparte de `db.ts`: el service worker solo necesita el nombre, no el esquema ni sus validaciones. */
export const databaseName = (userId: string | null): string => `matias-${userId ?? "demo"}`;
