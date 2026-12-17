// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Tipos generados desde contracts/openapi.yaml. Nunca se edita schema.d.ts a mano.
import type { components, paths } from "./schema";

export type { components, paths };
export type Schemas = components["schemas"];
export type SyncChange = Schemas["SyncChange"];
export type SyncOperation = Schemas["SyncOperation"];
export type SyncEntity = SyncOperation["entity"];
export type ErrorCode = Schemas["ErrorCode"];
