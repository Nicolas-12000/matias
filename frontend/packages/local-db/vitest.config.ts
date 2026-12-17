// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { defineConfig } from "vitest/config";

export default defineConfig({ test: { setupFiles: ["fake-indexeddb/auto"] } });
