// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Sirve `.amplify/` y corre Playwright contra él; al terminar apaga solo el servidor que levantó.
import { spawn } from "node:child_process";
import { once } from "node:events";

const server = spawn(process.execPath, ["scripts/serve.mjs"], { stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, PORT: "4173" } });
await once(server.stdout, "data");
const tests = spawn("pnpm", ["exec", "playwright", "test", ...process.argv.slice(2)], { stdio: "inherit" });
const [code] = await once(tests, "exit");
server.kill();
process.exit(code ?? 1);
