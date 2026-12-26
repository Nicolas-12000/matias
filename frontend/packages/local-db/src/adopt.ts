// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Table } from "dexie";
import type { EntityRow, MatiasDatabase } from "./db";
import { OLDEST, rowData, tableName } from "./db";
import type { WritableEntity } from "./schemas";
import { naturalKeyOf } from "./natural-key";
import { rowIdFor, writeEntity } from "./store";

// Los padres van antes que los hijos: el servidor aplica el lote en orden y las llaves foráneas
// de un módulo (rutina → día → ejercicio) exigen que el padre exista.
const ADOPTION_ORDER: readonly WritableEntity[] = [
  "personalExercise", "gym", "equipmentProfile", "routine", "routineDay", "routineExercise", "exerciseSettings",
  "workoutSession", "setEntry", "deloadPeriod", "pausePeriod",
  "bodyWeightEntry", "weightGoal", "bodyPhase", "profileSettings",
];

const DEVICE_CHOICES = ["weighIn", "asksCheckIn"];

async function hasOtherActiveRoutine(table: Table<EntityRow, string>, adoptingId: string): Promise<boolean> {
  return (await table.filter((r) => r.isActive === true && r.id !== adoptingId).count()) > 0;
}

// Pasa los datos de la demo a la cuenta. Mezcla, no reemplaza: si la cuenta ya tiene la misma fila
// (mismo id o misma llave natural) gana la más reciente por `clientUpdatedAt`, igual que el servidor.
// Devuelve cuántas filas se encolaron. Repetirla no duplica nada.
export async function adoptDemoData(demo: MatiasDatabase, user: MatiasDatabase, newOpId: () => string): Promise<number> {
  let adopted = 0;
  // Lo que eligió en este dispositivo sigue valiendo, si en la cuenta aún no eligió otra cosa.
  for (const key of DEVICE_CHOICES) {
    const choice = await demo.meta.get(key);
    if (choice && !(await user.meta.get(key))) await user.meta.put(choice);
  }
  for (const entity of ADOPTION_ORDER) {
    const demoTable = demo.table<EntityRow, string>(tableName(entity));
    const userTable = user.table<EntityRow, string>(tableName(entity));
    const rows = await demoTable.orderBy("id").toArray();
    for (const row of rows) {
      // El catálogo global viene del servidor; en la tabla de ejercicios solo se adoptan los personales.
      if (entity === "personalExercise" && row.scope !== "PERSONAL") continue;
      let data = rowData(row);
      // Una rutina que llega no desplaza a la que la cuenta ya usa: entra inactiva y la persona decide.
      if (entity === "routine" && (await hasOtherActiveRoutine(userTable, row.id))) data = { ...data, isActive: false };
      const key = naturalKeyOf(entity, data);
      const existing = (await userTable.get(rowIdFor(user, entity, row.id))) ?? (key ? await userTable.where("naturalKey").equals(key).first() : undefined);
      if (existing && existing.clientUpdatedAt >= row.clientUpdatedAt) continue;
      // Los ajustes van en una sola fila: los de la cuenta nunca se cambian por los de un navegador recién abierto.
      if (entity === "profileSettings" && existing) continue;
      const now = entity === "profileSettings" ? OLDEST : row.clientUpdatedAt;
      await writeEntity(user, { opId: newOpId(), entity, entityId: row.id, data, now });
      adopted++;
    }
  }
  return adopted;
}
