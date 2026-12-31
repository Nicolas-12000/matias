// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import {
  adaptedOn, alertsFromTarget, buildWeightLadder, calibrateNextSet, chooseWarmupScheme, computeBackoffWeight, computeWarmupSets,
  convertWorkingWeight, effectiveLoad, evaluateExercise, findRecord, isLongRoutine, KG_PER_LB, nextLadderStep, possibleWeights, restAfterSet, RETURN_BREAK_DAYS, routineStart, suggestNextTarget, toKg,
  fatigueSignals, progressionContextKey, type AgeBand, type Alert, type AlertCode, type ContextHistory, type BodyPhase, type EquipmentProfile, type RoutineExerciseConfig, type SessionResult,
  type SetTarget, type Target, type TargetContext, type TargetReason, type WarmupScheme, type WeightLadder, type WeightUnit,
} from "@matias/engine";
import Dexie from "dexie";
import type { Schemas } from "@matias/api-client";
import { readCheckIns, type CheckIns } from "./check-in";
import type { EntityRow, MatiasDatabase } from "./db";
import { rowData } from "./db";
import { startSession, updateSession } from "./sessions";
import { deleteEntity, writeEntity } from "./store";
import { TYPICAL_BARBELL } from "./weights";

type Row<T> = T & { id: string };
export type ExerciseRow = Row<Schemas["SyncDataExercise"]>;
export type PlannedRow = Row<Schemas["SyncDataRoutineExercise"]>;
export type SessionRow = Row<Schemas["SyncDataWorkoutSession"]>;
type SetRow = Row<Schemas["SyncDataSetEntry"]>;
type ProfileRow = Row<Schemas["SyncDataEquipmentProfile"]>;
type GymRow = Row<Schemas["SyncDataGym"]>;
type SettingsRow = Row<Schemas["SyncDataExerciseSettings"]>;
type Side = "LEFT" | "RIGHT";

/** `amount` son reps, o segundos si el ejercicio va por tiempo. */
export type LoggedSet = { weight: number; unit: WeightUnit; amount: number };
export type WorkoutRow = {
  setNumber: number;
  /** Aproximación: prepara, no cuenta para nada más (REQ-WARM-5). */
  isWarmup: boolean;
  side: Side | null;
  weight: number | null;
  goal: number;
  previous: LoggedSet | null;
  saved: (LoggedSet & { id: string; performedAt: string }) | null;
};
export type WorkoutExercise = {
  exerciseId: string;
  name: string;
  config: RoutineExerciseConfig;
  unit: WeightUnit;
  profile: EquipmentProfile | null;
  /** Último pesaje, en kg; null si nunca se ha pesado. */
  bodyWeightKg: number | null;
  /** Salto de los botones − y + cuando el equipo no tiene una lista de pesos. */
  step: number;
  target: Target;
  /** Motivo que se muestra: el del motor, o CALIBRATING dentro de una primera sesión. */
  reason: TargetReason;
  offerAccepted: boolean;
  rows: WorkoutRow[];
  /** Lo primero que se hace; después van las series de trabajo. */
  warmups: WorkoutRow[];
  /** Sin peso no hay aproximaciones que calcular: se pregunta antes de empezar (REQ-WARM-6). */
  asksWorkWeight: boolean;
  /** Hoy no se hacen (REQ-WARM-9). Lleva aproximaciones, o las llevaría con un peso. */
  warmupsSkipped: boolean;
  /** Segundos de descanso tras una serie de trabajo y tras una aproximación (REQ-REST-2); 0 es sin descanso. */
  rest: { work: number; warmup: number };
  /** El peso elegido hoy para calcularlas; se puede cambiar hasta la primera serie de trabajo. */
  chosenWeight: number | null;
  /** Cómo está en la rutina, para editarlo sin salir del entreno. */
  plan: PlannedRow;
  exercise: ExerciseRow;
  /** El más importante primero; durante el entreno solo se muestra ese (DESIGN.md §6.1). */
  alerts: Alert[];
  /** Último peso en otro gimnasio; `gymName` null es "Mi gimnasio". */
  elsewhere: { weight: number; gymName: string | null } | null;
  /** Barras que hay en este gimnasio; vacío si nadie las ha marcado. */
  bars: number[];
  /** Toca subir y no se conoce el siguiente peso: la pantalla pide el salto una vez. */
  needsIncrement: boolean;
  /** Récord de la sesión abierta, o de la que se acaba de terminar (REQ-RECORD). */
  record: { setIds: string[]; setNumber: number; best: LoggedSet; previous: LoggedSet } | null;
  /** Lo hecho antes en este contexto de progresión, lo más reciente primero. */
  context: ContextHistory;
};

const DEFAULT_STEP: Record<WeightUnit, number> = { KG: 2.5, LB: 5 };
/** Lo no listado va al final, en el orden del motor. */
const ALERT_PRIORITY: readonly AlertCode[] = ["FAILED_JUMP", "BELOW_RANGE", "ABOVE_RANGE", "STALL", "STRENGTH_HELD"];

const perGym = (type: string) => type === "MACHINE" || type === "CABLE";
const amountOf = (set: SetRow) => set.reps ?? set.durationSeconds ?? 0;
const logged = (set: SetRow): LoggedSet => ({ weight: set.weight, unit: set.unit, amount: amountOf(set) });
const dayGap = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export const openSession = (db: MatiasDatabase): Promise<SessionRow | undefined> =>
  db.table<SessionRow, string>("workoutSession").where("status").equals("IN_PROGRESS").first();

// Decisiones de hoy (bajar un peso, con cuánto se va a trabajar): solo viven en este celular y vencen al cambiar de día.
type DayChoices = { date: string; accepted: string[]; work?: Record<string, { weight: number; unit: WeightUnit }>; noWarmups?: string[] };
async function readChoices(db: MatiasDatabase, date: string): Promise<DayChoices> {
  const stored = (await db.meta.get("dayChoices"))?.value as DayChoices | undefined;
  return stored?.date === date ? stored : { date, accepted: [] };
}
const choose = (db: MatiasDatabase, date: string, change: (choices: DayChoices) => Partial<DayChoices>): Promise<void> =>
  db.transaction("rw", db.meta, async () => {
    const choices = await readChoices(db, date);
    await db.meta.put({ key: "dayChoices", value: { ...choices, ...change(choices) } });
  });
export const acceptOffer = (db: MatiasDatabase, date: string, exerciseId: string) =>
  choose(db, date, ({ accepted }) => ({ accepted: [...new Set([...accepted, exerciseId])] }));
/** El peso con que se va a trabajar hoy. No es una serie: solo sirve para calcular las aproximaciones. */
export const planWorkWeight = (db: MatiasDatabase, date: string, exerciseId: string, weight: number, unit: WeightUnit) =>
  choose(db, date, ({ work }) => ({ work: { ...work, [exerciseId]: { weight, unit } } }));

/** Saltar las aproximaciones de un ejercicio, solo por hoy, o recuperarlas (REQ-WARM-9). */
export const skipWarmups = (db: MatiasDatabase, date: string, exerciseId: string, skip: boolean) =>
  choose(db, date, ({ noWarmups = [] }) => ({ noWarmups: [...noWarmups.filter((id) => id !== exerciseId), ...(skip ? [exerciseId] : [])] }));

function configOf(planned: PlannedRow, exercise: ExerciseRow): RoutineExerciseConfig {
  return {
    exerciseId: exercise.id, sets: planned.sets, repRange: { min: planned.repMin, max: planned.repMax }, setScheme: planned.setScheme,
    backoffPercent: planned.backoffPercent, warmupEnabled: planned.warmupEnabled, warmupSets: planned.warmupSets ?? null, equipmentType: exercise.equipmentType,
    measure: exercise.measure, loadDirection: exercise.loadDirection, laterality: exercise.laterality, bodyweightFactor: exercise.bodyweightFactor,
  };
}

function toEngineProfile(type: string, unit: WeightUnit, row: ProfileRow | undefined): EquipmentProfile | null {
  switch (type) {
    case "BARBELL":
      return row && row.plates.length > 0 ? { equipment: "BARBELL", unit, barWeight: row.barWeight ?? 0, plates: row.plates } : TYPICAL_BARBELL[unit];
    case "DUMBBELL":
      return row && row.rack.length > 0 ? { equipment: "DUMBBELL", unit, rack: row.rack } : null;
    case "BODYWEIGHT":
      return row && row.addedLoads.length > 0 ? { equipment: "BODYWEIGHT", unit, addedLoads: row.addedLoads } : null;
    case "MACHINE":
    case "CABLE":
      return { equipment: type, unit };
    default:
      return null;
  }
}

type Shared = {
  today: string; gymId: string | null; open: SessionRow | undefined; gyms: GymRow[]; phase: BodyPhase | null;
  deloads: Array<{ startsOn: string; endsOn: string }>; choices: DayChoices; checkIns: CheckIns;
  /** Primer día que cuenta para un estancamiento, y si la rutina ya lleva tiempo (REQ-ROUTINE-11). */
  adapted: string; longRoutine: boolean;
  ageBand: AgeBand | undefined; asDeload: boolean;
  /** Sesión de la que se buscan récords. */
  recordOf: SessionRow | undefined; bodyWeightKg: number | null;
};

async function loadExercise(db: MatiasDatabase, planned: PlannedRow, exercise: ExerciseRow, shared: Shared, firstForMuscle: boolean): Promise<WorkoutExercise> {
  const { gymId, gyms, open, today } = shared;
  const config = configOf(planned, exercise);
  const type = exercise.equipmentType;
  const profileGym = gymId ?? gyms.find((g) => g.isDefault)?.id;
  const [sets, plans, settings] = await Promise.all([
    db.table<SetRow>("setEntry").where("[exerciseId+performedAt]").between([exercise.id, Dexie.minKey], [exercise.id, Dexie.maxKey]).toArray(),
    db.table<PlannedRow>("routineExercise").where("exerciseId").equals(exercise.id).toArray(),
    db.table<SettingsRow>("exerciseSettings").where("naturalKey").equals(`${exercise.id}|${gymId ?? "-"}`).first(),
  ]);
  const unit: WeightUnit = settings?.unit ?? gyms.find((g) => g.id === profileGym)?.unit ?? "KG";
  const profileRow = profileGym === undefined ? undefined
    : await db.table<ProfileRow>("equipmentProfile").where("naturalKey").equals(`${profileGym}|${type}|${unit}`).first();
  const usual = toEngineProfile(type, unit, profileRow);
  // `??` también cubre las filas guardadas antes de que existiera la barra por ejercicio.
  const profile = usual?.equipment === "BARBELL" ? { ...usual, barWeight: settings?.barWeight ?? usual.barWeight } : usual;
  const inUnit = (weight: number, from: WeightUnit) => convertWorkingWeight(weight, from, unit, profile);

  // Sesiones anteriores, la más reciente primero, separadas por contexto de progresión.
  const bySession = new Map<string, SetRow[]>();
  for (const set of sets) {
    if (!set.isWarmup) bySession.set(set.sessionId, [...(bySession.get(set.sessionId) ?? []), set]);
  }
  const sessions = (await db.table<SessionRow, string>("workoutSession").bulkGet([...bySession.keys()]))
    .filter((s): s is SessionRow => s !== undefined && s.status !== "DISCARDED" && s.id !== open?.id)
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
  // shortcut: la serie no guarda el rango con que se hizo; editar el rango reinterpreta lo ya hecho en ese día de rutina.
  const sameContext = (s: SessionRow) =>
    plans.some((p) => p.routineDayId === s.routineDayId && p.setScheme === planned.setScheme && p.repMin === planned.repMin && p.repMax === planned.repMax);
  const inDeload = (date: string) => shared.deloads.some((d) => d.startsOn <= date && date <= d.endsOn);
  const result = (s: SessionRow, older: SessionRow | undefined): SessionResult => {
    const own = bySession.get(s.id)!;
    const unfinished = s.status !== "COMPLETED" && new Set(own.map((e) => e.setNumber)).size < config.sets;
    const afterBreak = older !== undefined && dayGap(older.localDate, s.localDate) >= RETURN_BREAK_DAYS;
    return {
      localDate: s.localDate,
      excluded: unfinished || afterBreak || inDeload(s.localDate),
      declaredFatigue: s.incompleteReason === "FATIGUE",
      tired: shared.checkIns[s.localDate] === "TIRED",
      adapting: s.localDate < shared.adapted,
      sets: own.map((e) => ({ setNumber: e.setNumber, weight: inUnit(e.weight, e.unit), reps: amountOf(e), ...(e.side && { side: e.side }) })),
    };
  };
  const here = perGym(type) ? sessions.filter((s) => s.gymId === gymId) : sessions;
  const toHistory = (list: SessionRow[]) => list.map((s, i) => result(s, list[i + 1]));
  const context = here.filter(sameContext);
  const history = toHistory(context);

  // Un gimnasio eliminado ya no tiene nombre que mostrar.
  const away = perGym(type) ? sessions.find((s) => s.gymId !== gymId && (s.gymId === null || gyms.some((g) => g.id === s.gymId))) : undefined;
  const awaySet = away && bySession.get(away.id)!.find((e) => e.setNumber === 1);
  const elsewhere = here.length === 0 && away && awaySet
    ? { weight: awaySet.weight, gymName: gyms.find((g) => g.id === away.gymId)?.name ?? null } : null;

  const ladder: WeightLadder = buildWeightLadder(history, settings?.increment ?? exercise.defaultIncrement ?? null);
  const bodyWeight = shared.bodyWeightKg === null || unit === "KG" ? shared.bodyWeightKg : shared.bodyWeightKg / KG_PER_LB;
  const targetContext: TargetContext = {
    bodyWeight,
    today, phase: shared.phase, isDeload: shared.asDeload || inDeload(today), fatigue: shared.checkIns[today], ageBand: shared.ageBand, longRoutine: shared.longRoutine,
    fallbackHistory: toHistory(here.filter((s) => !sameContext(s))),
    gymReference: elsewhere && awaySet ? { lastWorkWeight: elsewhere.weight, unit: awaySet.unit, gymName: elsewhere.gymName ?? "" } : null,
  };
  const target = suggestNextTarget(config, history, ladder, profile, targetContext);
  const offer = target.offer && "sets" in target.offer ? target.offer : undefined;
  const offerAccepted = offer !== undefined && shared.choices.accepted.includes(exercise.id);

  const current = open ? sets.filter((s) => s.sessionId === open.id) : [];
  const work = current.filter((s) => !s.isWarmup).sort((a, b) => a.setNumber - b.setNumber);
  const newHere = target.reason === "FIRST_TIME" || target.reason === "NEW_GYM_REFERENCE";
  const calibrates = newHere && config.measure === "REPS" && config.loadDirection === "ADDED" && type !== "BODYWEIGHT";
  const previousSets = here[0] ? bySession.get(here[0].id)! : [];
  const step = settings?.increment ?? exercise.defaultIncrement ?? DEFAULT_STEP[unit];
  const chosen = shared.choices.work?.[exercise.id];
  const rows = buildRows({ config, targets: offerAccepted ? offer.sets : target.sets, chosen: chosen ? inUnit(chosen.weight, chosen.unit) : null, work, previousSets, calibrates, profile, ladder, step, inUnit });

  const workWeight = rows[0]?.weight ?? 0;
  const compound = isCompound(exercise);
  const scheme = chooseWarmupScheme(config, {
    compound, isFirstForPrimaryMuscleToday: firstForMuscle, workWeight, profile,
    // Un ejercicio que se hace por primera vez no tiene nada que descargar: calienta como siempre.
    isDeload: target.reason === "DELOAD",
  });
  const skipped = scheme.length > 0 && (shared.choices.noWarmups?.includes(exercise.id) ?? false);
  const ramp = skipped ? [] : computeWarmupSets(workWeight, scheme, ladder, profile, effectiveLoad(config, 0, bodyWeight));
  const rest = (isWarmup: boolean) => restAfterSet(config, { chosen: planned.restSeconds ?? null, compound, isWarmup });
  const warmed = current.filter((s) => s.isWarmup);
  // Una ya hecha se respeta aunque el peso de trabajo cambie y la rampa quede más corta.
  const warmups = Array.from({ length: Math.max(ramp.length, ...warmed.map((s) => s.setNumber)) }, (_, i): WorkoutRow | null => {
    const saved = warmed.find((s) => s.setNumber === i + 1);
    const planned = ramp[i];
    if (!saved && !planned) return null;
    return {
      setNumber: i + 1, isWarmup: true, side: null, previous: null, goal: planned?.reps ?? amountOf(saved!),
      weight: saved ? inUnit(saved.weight, saved.unit) : planned!.weight, saved: saved ? { ...logged(saved), id: saved.id, performedAt: saved.performedAt } : null,
    };
  }).filter((row) => row !== null);

  const ownContext: ContextHistory = { key: progressionContextKey(config, type, gymId), config, history };
  // Una señal de la última vez pide repetir el peso; si ya se bajó o toca otra cosa, no agrega nada (REQ-ENG-7).
  const [last, before] = history.filter((h) => !h.excluded);
  const steady = target.reason === "HOLD" && !(last && before && workWeightOf(last) < workWeightOf(before));
  const tired = steady && work.length === 0 && fatigueSignals([ownContext], today, shared.ageBand).perContext.get(ownContext.key)!.length > 0;

  const alerts: Alert[] = [
    ...(tired ? [{ code: "HOLD_TODAY" as const, exerciseId: exercise.id, params: {} }] : []),
    ...(offerAccepted ? [] : alertsFromTarget(exercise.id, target)),
    ...evaluateExercise(config, work.map((s) => ({ setNumber: s.setNumber, weight: inUnit(s.weight, s.unit), reps: amountOf(s) })), history, targetContext),
  ];
  const rank = (a: Alert) => (ALERT_PRIORITY.indexOf(a.code) + 1 || ALERT_PRIORITY.length + 1);
  const readyLastTime = history[0] !== undefined && target.reason === "HOLD" && config.loadDirection === "ADDED"
    && evaluateExercise(config, history[0].sets, [], targetContext).some((a) => a.code === "READY_TO_INCREASE");
  const top = rows[0]?.weight ?? 0;

  return {
    record: recordIn(shared.recordOf, { config, bySession, sessions, bodyWeightKg: shared.bodyWeightKg }),
    exerciseId: exercise.id, name: exercise.name, config, unit, profile, bodyWeightKg: shared.bodyWeightKg, step, target,
    reason: calibrates && work.length > 0 ? "CALIBRATING" : target.reason,
    offerAccepted, rows, warmups, asksWorkWeight: rows[0]?.weight === null && scheme.length > 0 && !skipped, warmupsSkipped: skipped, rest: { work: rest(false), warmup: rest(true) }, chosenWeight: chosen && target.sets[0]?.weight === null && work.length === 0 ? rows[0]!.weight : null, plan: planned, exercise, elsewhere,
    bars: profileRow?.bars?.length ? [...new Set([...profileRow.bars, profileRow.barWeight ?? 0])] : [],
    alerts: alerts.sort((a, b) => rank(a) - rank(b)),
    context: ownContext,
    needsIncrement: readyLastTime && nextLadderStep(ladder, top) === null && (profile === null || possibleWeights(profile, top * 2).every((w) => w <= top)),
  };
}

const workWeightOf = (session: SessionResult): number => session.sets.find((s) => s.setNumber === 1)?.weight ?? 0;

type RecordInput = { config: RoutineExerciseConfig; bySession: Map<string, SetRow[]>; sessions: SessionRow[]; bodyWeightKg: number | null };

function recordIn(session: SessionRow | undefined, { config, bySession, sessions, bodyWeightKg }: RecordInput): WorkoutExercise["record"] {
  const own = session && bySession.get(session.id);
  if (!own) return null;
  const earlier = sessions.filter((s) => s.startedAt < session.startedAt && (!perGym(config.equipmentType) || s.gymId === session.gymId)).map((s) => bySession.get(s.id)!);
  const entries = (list: SetRow[]) => list.map((s) => ({ setNumber: s.setNumber, weight: toKg(s.weight, s.unit), reps: amountOf(s), ...(s.side && { side: s.side }) }));
  const found = findRecord(config, entries(own), earlier.map(entries), bodyWeightKg);
  if (!found) return null;
  // Con dos lados se muestra el más débil: es el que cuenta.
  const weakest = (list: SetRow[], n: number) => list.filter((s) => s.setNumber === n).sort((a, b) => amountOf(a) - amountOf(b))[0]!;
  return {
    setIds: own.filter((s) => s.setNumber === found.setNumber).map((s) => s.id), setNumber: found.setNumber,
    best: logged(weakest(own, found.setNumber)), previous: logged(weakest(earlier[found.previous.session]!, found.previous.setNumber)),
  };
}

type RowsInput = {
  config: RoutineExerciseConfig; targets: SetTarget[]; /** Peso elegido hoy cuando el motor no sugiere ninguno. */ chosen: number | null; work: SetRow[]; previousSets: SetRow[]; calibrates: boolean;
  profile: EquipmentProfile | null; ladder: WeightLadder; step: number; inUnit: (weight: number, from: WeightUnit) => number;
};

/** Series del día: lo guardado se respeta y lo pendiente se ajusta a lo que ya se hizo hoy. */
function buildRows({ config, targets, chosen, work, previousSets, calibrates, profile, ladder, step, inUnit }: RowsInput): WorkoutRow[] {
  const sides: Array<Side | null> = config.laterality === "UNILATERAL" ? ["LEFT", "RIGHT"] : [null];
  const count = Math.max(targets.length, ...work.map((s) => s.setNumber));
  const done: Array<{ setNumber: number; weight: number; reps: number }> = [];
  let changedTo: number | null = null;
  const rows: WorkoutRow[] = [];

  for (let n = 1; n <= count; n += 1) {
    const planned = targets[n - 1] ?? targets[targets.length - 1]!;
    const known = chosen !== null && config.setScheme === "TOP_SET_BACKOFF" && n > 1 ? computeBackoffWeight(chosen, config.backoffPercent, ladder, profile) : chosen;
    let weight = planned.weight ?? (config.equipmentType === "BODYWEIGHT" ? 0 : known);
    const last = done.at(-1);
    if (last && calibrates) weight = calibrateNextSet(config, done, availableWeights(profile, step, last.weight * 2));
    else if (last && weight === null) weight = last.weight;
    else if (changedTo !== null) weight = config.setScheme === "STRAIGHT" ? changedTo : computeBackoffWeight(changedTo, config.backoffPercent, ladder, profile);

    const entries = work.filter((s) => s.setNumber === n);
    for (const side of sides) {
      const matches = (s: SetRow) => s.setNumber === n && s.side === side;
      const saved = entries.find(matches);
      const previous = previousSets.find(matches);
      rows.push({
        setNumber: n, isWarmup: false, side, goal: planned.repGoal,
        weight: saved ? inUnit(saved.weight, saved.unit) : weight,
        previous: previous ? logged(previous) : null,
        saved: saved ? { ...logged(saved), id: saved.id, performedAt: saved.performedAt } : null,
      });
    }
    const first = entries[0];
    if (!first) continue;
    const used = inUnit(first.weight, first.unit);
    done.push({ setNumber: n, weight: used, reps: Math.min(...entries.map(amountOf)) });
    // En serie tope solo manda la primera: las demás ya son descargas.
    if (weight !== null && used !== weight && (config.setScheme === "STRAIGHT" || n === 1)) changedTo = used;
  }
  return rows;
}

/** Pesos entre los que se puede elegir: los del equipo o, si se aprende, múltiplos del salto. */
function availableWeights(profile: EquipmentProfile | null, step: number, upTo: number): number[] {
  const known = profile ? possibleWeights(profile, upTo) : [];
  return known.length > 0 ? known : Array.from({ length: Math.floor(upTo / step) }, (_, i) => (i + 1) * step);
}

async function startOfRoutine(db: MatiasDatabase, routineDayId: string, today: string): Promise<string> {
  const day = await db.table<{ routineId: string }, string>("routineDay").get(routineDayId);
  if (!day) return today;
  const [routine, days] = await Promise.all([
    db.table<{ startedOn?: string | null }, string>("routine").get(day.routineId),
    db.table("routineDay").where("routineId").equals(day.routineId).primaryKeys(),
  ]);
  const own = new Set<unknown>(days);
  const first = await db.table<SessionRow>("workoutSession").orderBy("localDate").filter((s) => own.has(s.routineDayId) && s.status !== "DISCARDED").first();
  return routineStart(routine?.startedOn ?? null, first?.localDate ?? null, today);
}

/** Ejercicios de un día con la sugerencia, lo guardado hoy, aproximaciones y avisos. */
export async function loadWorkout(db: MatiasDatabase, input: { today: string; routineDayId: string; gymId: string | null; finished?: SessionRow; ageBand?: AgeBand; /** Cómo quedaría en descarga, sin que la haya. */ asDeload?: boolean }): Promise<WorkoutExercise[]> {
  const planned = (await db.table<PlannedRow>("routineExercise").where("routineDayId").equals(input.routineDayId).toArray())
    .sort((a, b) => a.position - b.position);
  const [exercises, open, gyms, phases, deloads, choices, checkIns, lastWeight, start] = await Promise.all([
    db.table<ExerciseRow, string>("exercise").bulkGet(planned.map((p) => p.exerciseId)),
    openSession(db),
    db.table<GymRow>("gym").toArray(),
    db.table<{ phase: BodyPhase; endedOn: string | null }>("bodyPhase").toArray(),
    db.table<{ startsOn: string; endsOn: string }>("deloadPeriod").toArray(),
    readChoices(db, input.today),
    readCheckIns(db),
    // La llave natural del peso corporal es la fecha.
    db.table<{ localDate: string; weightKg: number }>("bodyWeightEntry").orderBy("naturalKey").last(),
    startOfRoutine(db, input.routineDayId, input.today),
  ]);
  const shared: Shared = {
    today: input.today, gymId: input.gymId, ageBand: input.ageBand, asDeload: input.asDeload ?? false, open, gyms, deloads, choices, checkIns, adapted: adaptedOn(start), longRoutine: isLongRoutine(start, input.today), phase: phases.find((p) => p.endedOn === null)?.phase ?? null,
    recordOf: open ?? input.finished, bodyWeightKg: lastWeight?.weightKg ?? null,
  };
  const items = planned.flatMap((plan, i) => (exercises[i] ? [{ plan, exercise: exercises[i] }] : []));
  const first = firstOfMuscle(items);
  return Promise.all(items.map(({ plan, exercise }, i) => loadExercise(db, plan, exercise, shared, first[i]!)));
}

/** Qué ejercicios del día, en orden, son los primeros de su músculo. */
function firstOfMuscle(items: ReadonlyArray<{ exercise: ExerciseRow }>): boolean[] {
  const seen = new Set<string>();
  return items.map(({ exercise }) => {
    const muscle = exercise.muscles.find((m) => m.role === "PRIMARY")?.muscle ?? exercise.id;
    const first = !seen.has(muscle);
    seen.add(muscle);
    return first;
  });
}
const isCompound = (exercise: ExerciseRow) => exercise.muscles.some((m) => m.role === "SECONDARY");

export type PlannedLine = { config: RoutineExerciseConfig; warmups: WarmupScheme; restSeconds: number };

/** Un día tal como está planeado, sin saber con cuánto trabaja nadie: para explicárselo a otra persona (REQ-SHARE-5). */
export function describeDay(items: ReadonlyArray<{ plan: PlannedRow; exercise: ExerciseRow }>): PlannedLine[] {
  const first = firstOfMuscle(items);
  return items.map(({ plan, exercise }, i) => {
    const config = configOf(plan, exercise);
    const compound = isCompound(exercise);
    return {
      config, restSeconds: restAfterSet(config, { chosen: plan.restSeconds ?? null, compound, isWarmup: false }),
      warmups: chooseWarmupScheme(config, { compound, isFirstForPrimaryMuscleToday: first[i]!, workWeight: 0, profile: null }),
    };
  });
}

/** ¿Buena parte de los ejercicios de la semana está estancada o empeorando? Mira toda la rutina en uso (REQ-ENG-6). */
export async function suggestsDeload(db: MatiasDatabase, input: { today: string; gymId: string | null; ageBand?: AgeBand }): Promise<boolean> {
  const routine = await db.table<{ id: string; isActive: boolean }>("routine").filter((r) => r.isActive).first();
  if (!routine) return false;
  const days = await db.table<{ id: string }>("routineDay").where("routineId").equals(routine.id).toArray();
  const exercises = (await Promise.all(days.map((d) => loadWorkout(db, { ...input, routineDayId: d.id })))).flat();
  // El mismo ejercicio con el mismo plan en dos días es un solo contexto.
  const contexts = new Map(exercises.map(({ context }) => [context.key, context]));
  return fatigueSignals([...contexts.values()], input.today, input.ageBand).suggestDeload;
}

export type LogSet = {
  opId: string; sessionOpId: string; sessionId: string; setId: string; now: string; localDate: string;
  routineDayId: string | null; gymId: string | null; exerciseId: string; setNumber: number; side: Side | null;
  weight: number; unit: WeightUnit; amount: number; measure: "REPS" | "SECONDS"; isWarmup: boolean;
  /** Al corregir una serie se conserva la hora en que se hizo. */
  performedAt?: string;
};

/** La primera serie abre la sesión. Todo en una transacción: dos toques dejan una sola serie y una sola sesión. */
export function logSet(db: MatiasDatabase, input: LogSet): Promise<string> {
  return db.transaction("rw", db.table("workoutSession"), db.table("setEntry"), db.outbox, async () => {
    const { session } = await startSession(db, {
      opId: input.sessionOpId, sessionId: input.sessionId, now: input.now, localDate: input.localDate, routineDayId: input.routineDayId, gymId: input.gymId,
    });
    await writeEntity(db, {
      opId: input.opId, entity: "setEntry", entityId: input.setId, now: input.now,
      data: {
        sessionId: session.id, exerciseId: input.exerciseId, setNumber: input.setNumber, side: input.side, weight: input.weight, unit: input.unit,
        reps: input.measure === "REPS" ? input.amount : null, durationSeconds: input.measure === "SECONDS" ? input.amount : null,
        performedAt: input.performedAt ?? input.now, isWarmup: input.isWarmup,
      },
    });
    return session.id;
  });
}

/** Corrige peso y reps de una serie ya guardada. Conserva unidad, hora y sesión: la fecha del entreno no cambia. */
export async function correctSet(db: MatiasDatabase, setId: string, values: { weight: number; amount: number }, now: string, opId: string): Promise<void> {
  const row = await db.table<EntityRow & SetRow, string>("setEntry").get(setId);
  if (!row) return;
  const amount = row.reps === null ? { durationSeconds: values.amount } : { reps: values.amount };
  await writeEntity(db, { opId, entity: "setEntry", entityId: setId, now, data: { ...rowData(row), weight: values.weight, ...amount } });
}

export const removeSet = (db: MatiasDatabase, setId: string, now: string, opId: string): Promise<void> =>
  deleteEntity(db, { opId, entity: "setEntry", entityId: setId, now });

/** Descartar solo es posible sin series registradas (AGENTS.md §2, regla 2). */
export async function discardSession(db: MatiasDatabase, sessionId: string, now: string, opId: string): Promise<boolean> {
  if ((await db.table("setEntry").where("sessionId").equals(sessionId).filter((r) => !r.isWarmup).count()) > 0) return false;
  await updateSession(db, sessionId, { status: "DISCARDED", finishedAt: now }, opId, now);
  return true;
}
