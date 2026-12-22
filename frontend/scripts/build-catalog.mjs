// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Sin cuenta no hay servidor: el catálogo global viaja con la app, sacado de la misma migración que usa la API.
import { readFileSync, writeFileSync } from "node:fs";
import { globSync } from "node:fs";

const SEEDS = "../api/src/main/resources/db/migration/catalog/**/*.sql";
const value = (raw) => (raw === "NULL" ? null : raw.startsWith("'") ? raw.slice(1, -1).replaceAll("''", "'") : Number(raw));

function* inserts(sql, table) {
  const pattern = new RegExp(`INSERT INTO ${table} \\(([^)]+)\\) VALUES \\((.*)\\);`, "g");
  for (const [, columns, values] of sql.matchAll(pattern)) {
    const cells = values.match(/'(?:[^']|'')*'|[^,\s]+/g).map(value);
    yield Object.fromEntries(columns.split(",").map((c, i) => [c.trim(), cells[i]]));
  }
}

export function readCatalog() {
  const sql = globSync(SEEDS).sort().map((file) => readFileSync(file, "utf8")).join("\n");
  const muscles = [...inserts(sql, "catalog_exercise_muscles")];
  return [...inserts(sql, "catalog_exercises")].map((e) => ({
    id: e.id, scope: e.scope, name: e.name, equipmentType: e.equipment_type, measure: e.measure, loadDirection: e.load_direction,
    laterality: e.laterality, bodyweightFactor: e.bodyweight_factor, defaultIncrement: e.default_increment ?? null, archivedAt: null,
    muscles: muscles.filter((m) => m.exercise_id === e.id).map(({ muscle, role }) => ({ muscle, role })),
  }));
}

export const catalogJson = () => `[\n${readCatalog().map((e) => `  ${JSON.stringify(e)}`).join(",\n")}\n]\n`;

if (import.meta.url === `file://${process.argv[1]}`) writeFileSync("src/data/catalog.json", catalogJson());
