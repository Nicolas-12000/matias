// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { WeightUnit } from "@matias/engine";
import { deleteEntity, newId, openSession, TYPICAL_BARBELL, writeEntity, type MatiasDatabase } from "@matias/local-db";
import { es } from "@matias/i18n";

export type Gym = { id: string; name: string; unit: WeightUnit; isDefault: boolean };
type Kind = "BARBELL" | "DUMBBELL";
type ProfileRow = { id: string; gymId: string; equipmentType: Kind; unit: WeightUnit; barWeight: number | null; bars?: number[]; plates: number[]; rack: number[]; addedLoads: number[] };
export type GymView = { gym: Gym | null; gyms: Gym[]; unit: WeightUnit; barWeight: number; /** Las que hay, con la habitual entre ellas. */ bars: number[]; plates: number[]; rack: number[] };

/** Opciones que se muestran para marcar; las típicas ya vienen marcadas (AGENTS.md §6). */
export const PLATE_OPTIONS: Record<WeightUnit, number[]> = { KG: [1.25, 2.5, 5, 10, 15, 20, 25], LB: [2.5, 5, 10, 25, 35, 45, 100] };
export const RACK_STEPS: Record<WeightUnit, number[]> = { KG: [2, 2.5], LB: [5] };
const RACK_LIMIT: Record<WeightUnit, number> = { KG: 60, LB: 100 };

export const rackOf = (step: number, unit: WeightUnit): number[] => Array.from({ length: Math.floor(RACK_LIMIT[unit] / step) }, (_, i) => step * (i + 1));
/** El salto con que se generó el estante, o `null` si es una lista propia o está vacío. */
export const rackStepOf = (rack: number[], unit: WeightUnit): number | null => RACK_STEPS[unit].find((s) => rackOf(s, unit).join() === rack.join()) ?? null;

export async function loadGym(db: MatiasDatabase): Promise<GymView> {
  const [gyms, current] = await Promise.all([db.table<Gym>("gym").toArray(), db.meta.get("currentGym")]);
  const gym = gyms.find((g) => g.id === current?.value) ?? gyms.find((g) => g.isDefault) ?? null;
  const unit = gym?.unit ?? "KG";
  const rows = gym ? await db.table<ProfileRow>("equipmentProfile").where("gymId").equals(gym.id).filter((p) => p.unit === unit).toArray() : [];
  const barbell = rows.find((r) => r.equipmentType === "BARBELL");
  const typical = TYPICAL_BARBELL[unit];
  const barWeight = barbell?.barWeight ?? typical.barWeight;
  return {
    gym, unit, gyms: gyms.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || (a.id < b.id ? -1 : 1)),
    barWeight, bars: [...new Set([...(barbell?.bars ?? []), barWeight])], plates: barbell?.plates ?? typical.plates,
    rack: rows.find((r) => r.equipmentType === "DUMBBELL")?.rack ?? [],
  };
}

const put = (db: MatiasDatabase, entity: "gym" | "equipmentProfile", entityId: string, data: Record<string, unknown>) =>
  writeEntity(db, { opId: newId(), entity, entityId, data, now: new Date().toISOString() });
const gymFields = ({ name, unit, isDefault }: Gym) => ({ name, unit, isDefault });

const inGym = <T>(db: MatiasDatabase, action: () => Promise<T>): Promise<T> =>
  db.transaction("rw", [db.table("gym"), db.table("equipmentProfile"), db.meta, db.outbox], action);

/** «Mi gimnasio» se crea con el primer cambio, no al abrir la pantalla. */
async function ensureGym(db: MatiasDatabase): Promise<GymView & { gym: Gym }> {
  const view = await loadGym(db);
  if (view.gym) return { ...view, gym: view.gym };
  const gym: Gym = { id: newId(), name: es.today.defaultGym, unit: "KG", isDefault: true };
  await put(db, "gym", gym.id, gymFields(gym));
  return { ...view, gym };
}

export const setGymUnit = (db: MatiasDatabase, unit: WeightUnit) => inGym(db, async () => {
  const { gym } = await ensureGym(db);
  await put(db, "gym", gym.id, { ...gymFields(gym), unit });
});

/** Lee y escribe en la misma transacción: marcar varios discos rápido no pierde ninguno. */
export const updateEquipment = (db: MatiasDatabase, kind: Kind, change: (view: GymView) => Partial<Pick<GymView, "barWeight" | "bars" | "plates" | "rack">>) => inGym(db, async () => {
  const view = await ensureGym(db);
  const changes = change(view);
  const next = { ...view, ...changes };
  const existing = await db.table<ProfileRow>("equipmentProfile").where("naturalKey").equals(`${view.gym.id}|${kind}|${view.unit}`).first();
  await put(db, "equipmentProfile", existing?.id ?? newId(), {
    gymId: view.gym.id, equipmentType: kind, unit: view.unit, addedLoads: [],
    barWeight: kind === "BARBELL" ? next.barWeight : null, bars: changes.bars ?? existing?.bars ?? [], plates: kind === "BARBELL" ? next.plates : [], rack: kind === "DUMBBELL" ? next.rack : [],
  });
});

export const createGym = (db: MatiasDatabase, name: string) => inGym(db, async () => {
  const { gym } = await ensureGym(db);
  const id = newId();
  await put(db, "gym", id, { name, unit: gym.unit, isDefault: false });
  await db.meta.put({ key: "currentGym", value: id });
});

export const renameGym = (db: MatiasDatabase, name: string) => inGym(db, async () => {
  const { gym } = await ensureGym(db);
  await put(db, "gym", gym.id, { ...gymFields(gym), name });
});

/** Los entrenos hechos ahí se quedan. No se puede con uno abierto en ese gimnasio. */
export async function removeGym(db: MatiasDatabase, gym: Gym): Promise<boolean> {
  if (gym.isDefault || (await openSession(db))?.gymId === gym.id) return false;
  await inGym(db, async () => {
    const now = new Date().toISOString();
    for (const id of await db.table("equipmentProfile").where("gymId").equals(gym.id).primaryKeys()) {
      await deleteEntity(db, { opId: newId(), entity: "equipmentProfile", entityId: String(id), now });
    }
    await deleteEntity(db, { opId: newId(), entity: "gym", entityId: gym.id, now });
    if ((await db.meta.get("currentGym"))?.value === gym.id) await db.meta.delete("currentGym");
  });
  return true;
}

export const sameName = (a: string, b: string) => a.trim().localeCompare(b.trim(), "es", { sensitivity: "base" }) === 0;
