// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { canReopen, computeWeekWithPauses } from "@matias/engine";
import type { Fatigue } from "@matias/engine";
import { asksCheckIn, loadWorkout, openSession, readCheckIns, type MatiasDatabase, type SessionRow, type WorkoutExercise } from "@matias/local-db";
import { ageBand } from "./age";
import type { Period } from "./profile-data";
import { deloadDue, runningDeload } from "./deload";
import { weighInDue } from "./weigh-in";
import { dayOfWeek, localDate, weekStart } from "./workout-text";

export type DayInfo = { id: string; dayOfWeek: number; kind: "WORKOUT" | "REST"; title: string | null; exercises: number };
export type GymInfo = { id: string; name: string; isDefault: boolean };
export type TodayData = {
  days: DayInfo[];
  day: DayInfo | null;
  session: SessionRow | null;
  date: string;
  exercises: WorkoutExercise[];
  /** Último entreno de hoy ya terminado de este día, si no hay uno abierto. */
  finished: { session: SessionRow; canReopen: boolean } | null;
  /** La meta ya va sin los entrenos en pausa; `excused` dice cuántos son. */
  week: { done: number; planned: number };
  excused: number;
  /** Días de entreno de esta semana en pausa (lunes = 1). */
  pausedDays: number[];
  /** Las pausas que cubren el día de hoy. */
  pausesToday: Period[];
  /** Días de esta semana (lunes = 1) en que se entrenó. */
  trainedDays: number[];
  gyms: GymInfo[];
  gymId: string | null;
  autoClosed: string | null;
  /** Hoy toca pesarse; nunca con un entreno abierto (REQ-WEIGH-3). */
  weighIn: { latest: number | null } | null;
  /** Conviene una semana de descarga (REQ-ENG-6). Espera a que no haya otro aviso: uno a la vez. */
  deload: boolean;
  /** Último día de la descarga en curso. */
  deloadUntil: string | null;
  /** «¿Cómo llegas hoy?»; null si la persona no lo activó (REQ-ENG-9). */
  checkIn: { answer: Fatigue | null } | null;
};

const COUNTS = new Set(["COMPLETED", "INCOMPLETE", "AUTO_CLOSED"]);

/** Todo lo que «Hoy» necesita, en una lectura. `null` si no hay rutina activa. */
export async function loadToday(db: MatiasDatabase, selectedDayId: string | null): Promise<TodayData | null> {
  const routine = await db.table<{ id: string; isActive: boolean }>("routine").filter((r) => r.isActive).first();
  if (!routine) return null;
  const session = (await openSession(db)) ?? null;
  const today = localDate();
  const monday = weekStart(today);
  const [dayRows, gyms, gymChoice, notice, recent, weighIn, asks, checkIns, resting, band, pauses] = await Promise.all([
    db.table<Omit<DayInfo, "exercises">>("routineDay").where("routineId").equals(routine.id).toArray(),
    db.table<GymInfo>("gym").toArray(),
    db.meta.get("currentGym"),
    db.meta.get("autoClosed"),
    db.table<SessionRow>("workoutSession").where("localDate").aboveOrEqual(monday).toArray(),
    session ? null : weighInDue(db, today),
    asksCheckIn(db),
    readCheckIns(db),
    runningDeload(db, today),
    ageBand(db, today),
    db.table<Period>("pausePeriod").toArray(),
  ]);
  const counts = await Promise.all(dayRows.map((d) => db.table("routineExercise").where("routineDayId").equals(d.id).count()));
  const days = dayRows.map((d, i) => ({ ...d, exercises: counts[i]! })).sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  const wanted = session ? session.routineDayId : selectedDayId;
  const day = days.find((d) => d.id === wanted) ?? days.find((d) => d.dayOfWeek === dayOfWeek()) ?? null;

  // Sin sesión, el gimnasio es el último que se eligió; el predeterminado se guarda como null.
  const chosen = gyms.find((g) => g.id === gymChoice?.value && !g.isDefault);
  const gymId = session ? session.gymId : (chosen?.id ?? null);
  const date = session?.localDate ?? today;
  const last = session ? undefined : recent
    .filter((s) => s.localDate === today && s.routineDayId === day?.id && COUNTS.has(s.status))
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0];

  const trained = recent.filter((s) => COUNTS.has(s.status)).map((s) => s.localDate);
  const { week, excused, pausedDays } = computeWeekWithPauses({ workoutDays: days.filter((d) => d.kind === "WORKOUT").map((d) => d.dayOfWeek), sessionDates: trained, pauses, weekStart: monday });
  return {
    days, day, session, date, gyms, gymId,
    exercises: day && (day.kind === "WORKOUT" || selectedDayId || session) ? await loadWorkout(db, { today: date, routineDayId: day.id, gymId, finished: last, ageBand: band }) : [],
    finished: last ? { session: last, canReopen: canReopen({ ...last, lastSetAt: last.finishedAt }, new Date().toISOString(), recent.some((s) => s.startedAt > last.startedAt)) } : null,
    week, excused, pausedDays, pausesToday: pauses.filter((p) => p.startsOn <= today && today <= p.endsOn),
    trainedDays: [...new Set(trained)].map((date) => dayOfWeek(new Date(`${date}T12:00:00`))),
    autoClosed: (notice?.value as string | undefined) ?? null,
    weighIn,
    deloadUntil: resting?.endsOn ?? null,
    deload: !session && !weighIn && (await deloadDue(db, today, gymId)),
    checkIn: asks ? { answer: checkIns[date] ?? null } : null,
  };
}
