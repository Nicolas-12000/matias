// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, interpolate } from "@matias/i18n";
import { weighInDue, type Tables } from "./weigh-in";
import { dayOfWeek, localDate } from "./workout-text";

const t = es.push;
export type Reminder = { title: string; body: string; icon: string };
const icon = (name: "workout" | "rest" | "weigh-in") => `/brand/notice-${name}.png`;
export const GENERIC: Reminder = { title: t.generic, body: t.genericBody, icon: icon("workout") };
/** Una frase distinta cada día, siempre la misma ese día. */
const ofDay = (phrases: readonly string[], now: Date) => phrases[Math.floor(Date.parse(localDate(now)) / 86_400_000) % phrases.length]!;

/** Lo que dice el aviso diario, con los datos de este dispositivo: el push llega vacío (ADR-008). */
export async function reminderText(db: Tables, now = new Date()): Promise<Reminder> {
  const routine = await db.table<{ id: string; isActive: boolean }>("routine").filter((r) => r.isActive).first();
  if (!routine) return GENERIC;
  const days = await db.table<{ dayOfWeek: number; kind: "WORKOUT" | "REST"; title: string | null }>("routineDay").where("routineId").equals(routine.id).toArray();
  const day = days.find((d) => d.dayOfWeek === dayOfWeek(now));
  if (!day) return GENERIC;
  const rest = day.kind === "REST";
  const title = rest ? t.rest : day.title ? interpolate(t.workout, { title: day.title }) : t.untitled;
  if (await weighInDue(db, localDate(now))) return { title: t.weighIn, body: interpolate(t.weighInBody, { plan: title }), icon: icon("weigh-in") };
  return { title, body: ofDay(rest ? t.restBody : t.workoutBody, now), icon: icon(rest ? "rest" : "workout") };
}
