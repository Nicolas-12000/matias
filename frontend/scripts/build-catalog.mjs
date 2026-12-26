// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Sin cuenta no hay servidor: el catálogo global viaja con la app, sacado de la misma migración que usa la API.
import { readFileSync, writeFileSync } from "node:fs";
import { globSync } from "node:fs";

const MIGRATIONS = "../api/src/main/resources/db/migration";
const read = (module) => globSync(`${MIGRATIONS}/${module}/postgres/*.sql`).sort().map((file) => readFileSync(file, "utf8")).join("\n");
const value = (raw) => (raw === "NULL" ? null : raw.startsWith("'") ? raw.slice(1, -1).replaceAll("''", "'") : Number(raw));

function* inserts(sql, table) {
  const pattern = new RegExp(`INSERT INTO ${table} \\(([^)]+)\\) VALUES \\((.*)\\);`, "g");
  for (const [, columns, values] of sql.matchAll(pattern)) {
    const cells = values.match(/'(?:[^']|'')*'|[^,\s]+/g).map(value);
    yield Object.fromEntries(columns.split(",").map((c, i) => [c.trim(), cells[i]]));
  }
}

export function readCatalog() {
  const sql = read("catalog");
  const muscles = [...inserts(sql, "catalog_exercise_muscles")];
  return [...inserts(sql, "catalog_exercises")].map((e) => ({
    id: e.id, scope: e.scope, name: e.name, equipmentType: e.equipment_type, measure: e.measure, loadDirection: e.load_direction,
    laterality: e.laterality, bodyweightFactor: e.bodyweight_factor, defaultIncrement: e.default_increment ?? null, archivedAt: null,
    muscles: muscles.filter((m) => m.exercise_id === e.id).map(({ muscle, role }) => ({ muscle, role })),
  }));
}

/** Las rutinas de la app para quien aún no tiene una (REQ-ROUTINE-15): siete días cada una, del lunes al domingo. */
export function readStarters() {
  const sql = read("routines");
  const days = [...inserts(sql, "routines_days")];
  const plans = [...inserts(sql, "routines_exercises")];
  return [...inserts(sql, "routines")].map((r) => ({
    name: r.name,
    days: days.filter((d) => d.routine_id === r.id).sort((a, b) => a.day_of_week - b.day_of_week).map((d) => ({
      title: d.title,
      exercises: plans.filter((p) => p.routine_day_id === d.id).sort((a, b) => a.position - b.position)
        .map((p) => ({ exerciseId: p.exercise_id, sets: p.sets, repMin: p.rep_min, repMax: p.rep_max })),
    })),
  }));
}

const json = (rows) => `[\n${rows.map((e) => `  ${JSON.stringify(e)}`).join(",\n")}\n]\n`;
export const catalogJson = () => json(readCatalog());
export const startersJson = () => json(readStarters());

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync("src/data/catalog.json", catalogJson());
  writeFileSync("src/data/starter-routines.json", startersJson());
}
