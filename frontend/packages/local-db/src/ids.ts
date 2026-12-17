// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { v7 } from "uuid";

// UUIDv7 generado en el cliente para todo lo que se sincroniza (AGENTS.md §4).
export const newId = (): string => v7();
