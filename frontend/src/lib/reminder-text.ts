// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, interpolate } from "@matias/i18n";
import { weighInDue, type Tables } from "./weigh-in";
import { dayOfWeek, localDate } from "./workout-text";

const t = es.push;
export type Reminder = { title: string; body: string };
export const GENERIC: Reminder = { title: t.generic, body: t.genericBody };

/** Lo que dice el aviso diario, con los datos de este dispositivo: el push llega vacío (ADR-008). */
export async function reminderText(db: Tables, now = new Date()): Promise<Reminder> {
  const routine = await db.table<{ id: string; isActive: boolean }>("routine").filter((r) => r.isActive).first();
  if (!routine) return GENERIC;
  const days = await db.table<{ dayOfWeek: number; kind: "WORKOUT" | "REST"; title: string | null }>("routineDay").where("routineId").equals(routine.id).toArray();
  const day = days.find((d) => d.dayOfWeek === dayOfWeek(now));
  if (!day) return GENERIC;
  const rest = day.kind === "REST";
  const title = rest ? t.rest : day.title ? interpolate(t.workout, { title: day.title }) : t.untitled;
  return { title, body: (await weighInDue(db, localDate(now))) ? t.weighIn : rest ? t.restBody : t.workoutBody };
}
