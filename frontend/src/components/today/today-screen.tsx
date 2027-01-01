// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ArrowLeft } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { loadKind, type Fatigue, type WeightUnit } from "@matias/engine";
import { PauseSheet } from "@/components/profile/pause-sheet";
import { PeriodSheet } from "@/components/profile/profile-sheets";
import { LogWeightSheet } from "@/components/progress/weight-sheet";
import { SavedWhere } from "@/components/account/saved-where";
import { es, interpolate } from "@matias/i18n";
import {
  acceptOffer, discardSession, finishSession, logSet, newId, planWorkWeight, removeSet, reopenSession, saveCheckIn, skipWarmups,
  type MatiasDatabase, type WorkoutExercise, type WorkoutRow,
} from "@matias/local-db";
import { Link } from "@/components/ui/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Braid } from "@/components/ui/braid";
import { Button, IconButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { EmptyState } from "@/components/ui/empty-state";
import { Sheet } from "@/components/ui/sheet";
import { getDb, keepStorage, useLive, write } from "@/lib/db";
import { loadToday, type TodayData } from "@/lib/today-data";
import { ACCOUNTS_ENABLED } from "@/lib/auth/provider";
import { useSyncState } from "@/lib/sync-state";
import { useViewState } from "@/lib/use-view-state";
import { skipDeload } from "@/lib/deload";
import { skipWeighIn } from "@/lib/weigh-in";
import { dayOfWeek, formatDate, localDate } from "@/lib/workout-text";
import { useBusy } from "@/lib/use-busy";
import { loadLabel, loadText } from "@/lib/load-text";
import { currentRest } from "@/lib/rest";
import { watchRest } from "@/lib/rest-notice";
import { useToday } from "@/lib/use-today";
import { useIdleClose, useWakeLock } from "@/lib/use-idle-close";
import { RecordNote, withRecord } from "./record";
import { DayPicker, UnfinishedSheet } from "./day-picker";
import { ExerciseCard, nextRow, type CardActions } from "./exercise-card";
import { isPausedToday, PausedDay, SkipToday } from "./paused-day";
import { IncompleteSheet, type IncompleteReason } from "./session-sheets";
import { SessionSummary } from "./session-summary";
import { WeekOverview } from "./week-overview";
import { RestTimer } from "./rest-timer";
import { SetSheet } from "./set-sheet";
import { Support } from "./support";

const t = es.today;
const CHECK_IN = (Object.keys(t.checkIn.options) as Fatigue[]).map((value) => ({ value, label: t.checkIn.options[value] }));
const SWIPE_MIN_PX = 64;
const linkButton = "braided inline-flex min-h-touch items-center justify-center rounded-card bg-accent px-24 text-label text-accent-contrast";

const isDone = (e: WorkoutExercise) => e.rows.every((r) => r.saved);
type OpenSheet = { kind: "set"; row: WorkoutRow } | { kind: "work" } | { kind: "days" } | { kind: "weight" } | { kind: "deload" } | { kind: "pauses" } | { kind: "incomplete" } | { kind: "unfinished" } | { kind: "pending" } | null;

/** El día elegido a mano aguanta cambiar de pantalla. Al abrir la app, o al otro día, manda el calendario. */
let chosenDay: { date: string; id: string } | null = null;

export function TodayScreen() {
  const { account } = useSyncState();
  useIdleClose();
  const today = useToday();
  const [stored, setStored] = useState(chosenDay);
  const selectedDay = stored?.date === today ? stored.id : null;
  const setSelectedDay = (id: string | null) => setStored(chosenDay = id === null ? null : { date: today, id });
  const data = useLive((db) => loadToday(db, selectedDay), [today, selectedDay, account?.birthDate]);
  if (data === undefined) return <TodaySkeleton />;
  if (data === null) {
    return <><h1 className="sr-only">{t.title}</h1><EmptyState title={t.noRoutine.title} body={t.noRoutine.body}><Link href="/app/routines" className={linkButton}>{t.noRoutine.action}</Link>{ACCOUNTS_ENABLED && account === null && <Link href="/app/sign-in" className="inline-flex min-h-touch items-center justify-center text-label text-accent underline underline-offset-4">{es.account.signIn}</Link>}</EmptyState></>;
  }
  // El día es la llave: al cambiarlo se olvida en qué ejercicio se estaba.
  return <Day key={data.day?.id} data={data} chosen={selectedDay !== null} onPickDay={setSelectedDay} />;
}

function Day({ data, chosen, onPickDay }: { data: TodayData; chosen: boolean; onPickDay: (id: string | null) => void }) {
  const { day, session, exercises, finished } = data;
  const [picked, setPicked] = useState<number | null>(null);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [again, setAgain] = useState(false);
  const [notes, setNotes] = useState<WorkoutExercise[]>([]);
  // La serie recién guardada: solo ella celebra, no la que ya estaba al abrir la pantalla.
  const [justSaved, setJustSaved] = useState<string | null>(null);
  const { account } = useSyncState();
  const [busy, run] = useBusy();
  const [skippedRest, setSkippedRest] = useViewState("today-rest", { inUrl: false });
  const touch = useRef<{ x: number; y: number } | null>(null);
  useWakeLock(session !== null);

  const firstPending = exercises.findIndex((e) => !isDone(e));
  const index = Math.min(picked ?? Math.max(firstPending, 0), Math.max(exercises.length - 1, 0));
  const exercise = exercises[index];
  const act = (action: (db: MatiasDatabase, now: string) => Promise<unknown>) => run(async () => action(await getDb(), new Date().toISOString()));

  const goTo = (target: number) => {
    if (target === index || !exercises[target]) return;
    const change = () => flushSync(() => { setPicked(target); setJustSaved(null); });
    document.documentElement.style.setProperty("--direction", target > index ? "1" : "-1");
    if (document.startViewTransition) document.startViewTransition(change);
    else change();
    window.scrollTo({ top: 0 });
  };

  const save = (row: WorkoutRow, weight: number, amount: number) => {
    if (!exercise) return;
    // Las llaves nacen en el toque; el ejercicio queda fijo: nunca se cambia solo al completar.
    const ids = { opId: newId(), sessionOpId: newId(), sessionId: newId(), setId: row.saved?.id ?? newId() };
    setPicked(index);
    setJustSaved(ids.setId);
    navigator.vibrate?.(10);
    // Sin cuenta no hay copia en el servidor. Con cuenta ya se pidió al entrar.
    if (!session && !account) void keepStorage();
    void act(async (db, now) => {
      await logSet(db, {
        ...ids, now, localDate: data.date, routineDayId: day?.id ?? null, gymId: data.gymId, exerciseId: exercise.exerciseId, setNumber: row.setNumber, side: row.side,
        weight, unit: exercise.unit, amount, measure: exercise.config.measure, isWarmup: row.isWarmup, ...(row.saved && { performedAt: row.saved.performedAt }),
      });
      setSheet(null);
      setAgain(false);
    });
  };

  const saveSettings = (changes: { unit?: WeightUnit; increment?: number | null; barWeight?: number }) => act(async (db) => {
    if (!exercise) return;
    const existing = await db.table("exerciseSettings").where("naturalKey").equals(`${exercise.exerciseId}|${data.gymId ?? "-"}`).first();
    await write("exerciseSettings", existing?.id ?? newId(), {
      exerciseId: exercise.exerciseId, gymId: data.gymId, unit: exercise.unit,
      // El salto y la barra están en la unidad anterior: al cambiarla dejan de valer.
      increment: changes.unit ? null : (existing?.increment ?? null), barWeight: changes.unit ? null : (existing?.barWeight ?? null), ...changes,
    });
  });

  const finish = (incomplete: boolean, reason?: IncompleteReason) => {
    if (!session) return;
    const opId = newId();
    setNotes(exercises);
    void act(async (db, now) => {
      if (!(await discardSession(db, session.id, now, opId))) await finishSession(db, session.id, { incomplete, reason }, now, opId);
      setSheet(null);
    });
  };
  const tryFinish = () => (exercises.every(isDone) ? finish(false) : setSheet({ kind: "incomplete" }));

  const actions: CardActions = {
    save: (row) => row.weight !== null && save(row, row.weight, row.goal),
    edit: (row) => setSheet(exercise?.asksWorkWeight ? { kind: "work" } : { kind: "set", row }),
    skipWarmups: (skip) => exercise && void act((db) => skipWarmups(db, data.date, exercise.exerciseId, skip)),
    chooseWork: () => setSheet({ kind: "work" }),
    acceptOffer: () => exercise && void act((db) => acceptOffer(db, data.date, exercise.exerciseId)),
    setUnit: (unit) => void saveSettings({ unit }),
    setBar: (barWeight) => void saveSettings({ barWeight }),
    logBodyWeight: () => setSheet({ kind: "weight" }),
    setIncrement: (increment) => void saveSettings({ increment }),
  };

  const rest = session ? currentRest(exercises) : null;
  // Vive fuera de la pantalla: quien sale desde Progreso también recibe el aviso.
  const restUntil = rest && rest.setId !== skippedRest ? rest.until : null;
  useEffect(() => watchRest(restUntil), [restUntil]);
  const [marked] = exercise ? withRecord([exercise]) : [];
  // Mientras se vuelve a entrenar, el récord del entreno ya terminado no es de esta tabla.
  const recordSet = marked?.rows.find((row) => row.saved && marked.record.setIds.includes(row.saved.id));
  const total = exercises.flatMap((e) => e.rows);
  const doneCount = total.filter((r) => r.saved).length;
  // Un descanso sin ejercicios no pide agregarlos: se descansa, aunque se haya elegido a mano.
  const resting = day?.kind === "REST" && !session && (!chosen || exercises.length === 0);
  const summary = finished !== null && !again;
  const paused = !summary && isPausedToday(data, chosen);
  const training = !resting && !summary && !paused && exercise !== undefined;
  const skipToday = <SkipToday data={data} onSkipped={() => onPickDay(null)} />;

  return (
    <div className="flex flex-1 flex-col gap-24">
      <header className="flex flex-col gap-12">
        <div className="flex items-center justify-between gap-12">
          <h1 className="min-w-0">
            <button type="button" aria-haspopup="dialog" onClick={() => setSheet({ kind: session ? "unfinished" : "days" })} className="flex min-h-touch max-w-full items-center gap-8 rounded-field text-left font-serif text-title-2">
              <span className="truncate">{day?.title || (day && es.app.days[day.dayOfWeek - 1]) || t.title}</span>
              <CaretDown size={16} aria-label={t.changeDay} className="shrink-0 text-text-muted" />
            </button>
          </h1>
          {session && training && <Button variant="ghost" onClick={tryFinish} className="outlined shrink-0 border border-accent"><Check size={16} aria-hidden />{t.finishShort}</Button>}
          {/* En el computador está en la barra lateral. Con un entreno abierto manda «Terminar». */}
          {!session && ACCOUNTS_ENABLED && account === null && <Link href="/app/sign-in" className="outlined inline-flex min-h-touch shrink-0 items-center rounded-card border border-accent px-16 text-label text-accent medium:hidden">{es.account.signIn}</Link>}
        </div>
        {!session && !summary && <WeekOverview data={data} onPick={onPickDay} />}
        {session && training && (
          <div className="flex flex-col gap-8">
            <Braid groups={exercises.map((e) => ({ id: e.exerciseId, done: e.rows.map((r) => r.saved !== null) }))} label={interpolate(t.progress, { done: doneCount, total: total.length })} />
            <div className="flex items-center justify-between gap-12 text-caption text-text-muted">
              <button type="button" aria-haspopup="dialog" onClick={() => setSheet({ kind: "pending" })} className="-my-12 flex min-h-touch items-center gap-4 underline underline-offset-4">
                {interpolate(t.progress, { done: doneCount, total: total.length })}<CaretDown size={12} aria-label={t.pendingList} />
              </button>
              <SavedWhere />
            </div>
          </div>
        )}
      </header>

      {data.autoClosed && <AutoClosedNotice sessionId={data.autoClosed} />}
      {data.weighIn && <Notice text={t.weighIn} action={es.progress.body.log} onAccept={() => setSheet({ kind: "weight" })} onSkip={(db) => skipWeighIn(db, localDate())} />}
      {data.deloadUntil && !resting && !summary && <p className="text-label font-normal text-text-muted">{interpolate(t.deload.running, { date: formatDate(data.deloadUntil) })}</p>}
      {data.deload && <Notice text={t.deload} action={t.deload.action} onAccept={() => setSheet({ kind: "deload" })} onSkip={(db) => skipDeload(db, localDate())} />}

      {/* Solo antes de la primera serie: después ya se sabe cómo va. */}
      {data.checkIn && training && doneCount === 0 && (
        <section aria-label={t.checkIn.title} className="flex flex-col gap-8 expanded:flex-row expanded:items-center expanded:gap-16">
          <p className="text-label text-text-muted">{t.checkIn.title}</p>
          <div className="expanded:w-[360px]"><Segmented label={t.checkIn.title} options={CHECK_IN} value={data.checkIn.answer} onChange={(value) => void getDb().then((db) => saveCheckIn(db, data.date, value))} /></div>
          {data.checkIn.answer === "TIRED" && <p role="status" className="text-label font-normal text-text-muted">{t.checkIn.tired}</p>}
        </section>
      )}
      {summary && !resting && (
        <SessionSummary
          data={data} finished={finished} notes={notes} fresh={notes.length > 0} busy={busy} onPickDay={onPickDay} onAgain={() => { setAgain(true); setPicked(null); }}
          onReopen={() => { const opId = newId(); void act((db, now) => reopenSession(db, finished.session.id, now, opId)); }}
        />
      )}

      {!training && (!summary || resting) && (
        <div className="flex flex-1 flex-col gap-24 large:flex-row">
          <div className="flex min-w-0 flex-1 flex-col medium:rounded-card medium:border medium:border-border medium:bg-surface medium:p-24">
            {resting && <EmptyState title={day.dayOfWeek === dayOfWeek() ? t.restDay.title : t.restDay.otherTitle} body={t.restDay.body} asleep><Button variant="secondary" onClick={() => setSheet({ kind: "days" })}>{t.restDay.action}</Button><Link href="/app/routines" className="inline-flex min-h-touch items-center text-label text-accent underline underline-offset-4">{t.restDay.edit}</Link></EmptyState>}
            {paused && <PausedDay pauses={data.pausesToday} onTrain={() => onPickDay(day?.id ?? null)} onList={() => setSheet({ kind: "pauses" })} />}
            {!resting && !paused && !exercise && <EmptyState title={t.emptyDay.title} body={t.emptyDay.body}><Link href="/app/routines" className={linkButton}>{t.emptyDay.action}</Link>{skipToday}</EmptyState>}
          </div>
          <Support exercise={null} />
        </div>
      )}

      {training && (
        <div className="flex flex-1 flex-col gap-24 large:flex-row large:items-start">
          <div className="flex min-w-0 flex-1 gap-24 medium:flex-none expanded:items-start large:flex-1">
          {exercises.length > 1 && <ExerciseList exercises={exercises} current={index} onPick={goTo} />}
          <div
            className="flex min-w-0 flex-1 flex-col gap-24 self-stretch medium:rounded-card medium:border medium:border-border medium:bg-surface medium:p-24 expanded:self-start"
            onTouchStart={(e) => { const p = e.touches[0]; touch.current = p ? { x: p.clientX, y: p.clientY } : null; }}
            onTouchEnd={(e) => {
              const p = e.changedTouches[0];
              if (!p || !touch.current || sheet) return;
              const dx = p.clientX - touch.current.x;
              // Solo un gesto claramente horizontal: desplazarse hacia abajo nunca cambia de ejercicio.
              if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > 2 * Math.abs(p.clientY - touch.current.y)) goTo(index + (dx < 0 ? 1 : -1));
            }}
          >
            {exercises.length > 1 && (
              <div className="-mb-16 flex items-center justify-between expanded:hidden">
                <IconButton label={t.previousExercise} className="-ml-12" disabled={index === 0} onClick={() => goTo(index - 1)}><ArrowLeft size={20} /></IconButton>
                <span className="text-label text-text-muted">{interpolate(t.exercisePosition, { n: index + 1, total: exercises.length })}</span>
                <IconButton label={t.nextExercise} className="-mr-12" disabled={index === exercises.length - 1} onClick={() => goTo(index + 1)}><ArrowRight size={20} /></IconButton>
              </div>
            )}
            <div className="exercise-panel"><ExerciseCard key={exercise.exerciseId} exercise={exercise} busy={busy} actions={actions} /></div>
            {/* En pantallas anchas va debajo del botón: al aparecer no lo corre de lugar. */}
            {marked && recordSet && <RecordNote key={marked.record.setIds.join()} exercise={marked} fresh={justSaved !== null && marked.record.setIds.includes(justSaved)} className="medium:order-last" />}
            {skipToday}
            <PrimaryAction exercises={exercises} index={index} busy={busy} actions={actions} onGo={goTo} onFinish={tryFinish}>
              {rest && rest.setId !== skippedRest && <RestTimer key={rest.setId} rest={rest} onSkip={() => setSkippedRest(rest.setId)} />}
            </PrimaryAction>
          </div>
          </div>
          <Support exercise={{ id: exercise.exerciseId, name: exercise.name }} />
        </div>
      )}

      {sheet?.kind === "set" && exercise && (
        <SetSheet
          exercise={exercise} row={sheet.row} busy={busy} onClose={() => setSheet(null)} onSave={(weight, amount) => save(sheet.row, weight, amount)}
          onRemove={() => { const { saved } = sheet.row; const opId = newId(); setPicked(index); if (saved) void act(async (db, now) => { await removeSet(db, saved.id, now, opId); setSheet(null); }); }}
        />
      )}
      {sheet?.kind === "work" && exercise && (
        <SetSheet
          exercise={exercise} row={exercise.rows[0]!} work busy={busy} onClose={() => setSheet(null)}
          onSave={(weight) => { setPicked(index); void act(async (db) => { await planWorkWeight(db, data.date, exercise.exerciseId, weight, exercise.unit); setSheet(null); }); }}
        />
      )}
      {sheet?.kind === "pending" && (
        <Sheet title={t.exercises} onClose={() => setSheet(null)}>
          <ol className="flex flex-col"><ExerciseRows exercises={exercises} current={index} onPick={(i) => { setSheet(null); goTo(i); }} /></ol>
        </Sheet>
      )}
      {sheet?.kind === "incomplete" && <IncompleteSheet exercises={exercises} busy={busy} onClose={() => setSheet(null)} onFinish={(reason) => finish(true, reason)} />}
      {sheet?.kind === "weight" && <LogWeightSheet latest={data.weighIn?.latest ?? exercise?.bodyWeightKg ?? null} today={localDate()} onClose={() => setSheet(null)} />}
      {sheet?.kind === "deload" && <PeriodSheet kind="deloadPeriod" period={null} today={localDate()} onClose={() => setSheet(null)} />}
      {sheet?.kind === "pauses" && <PauseSheet today={localDate()} onClose={() => setSheet(null)} />}
      {sheet?.kind === "days" && <DayPicker data={data} onClose={() => setSheet(null)} onPick={(id) => { setSheet(null); onPickDay(id); }} />}
      {sheet?.kind === "unfinished" && session && (
        <UnfinishedSheet
          title={day?.title || (day && es.app.days[day.dayOfWeek - 1]) || t.title} startedAt={session.startedAt} canDiscard={doneCount === 0 && exercises.every((e) => e.warmups.every((w) => !w.saved))}
          busy={busy} onClose={() => setSheet(null)} onFinish={tryFinish} onDiscard={() => finish(true)}
        />
      )}
    </div>
  );
}

/** El botón del pulgar: dice exactamente qué va a hacer (DESIGN.md §6.1.1). El margen negativo lo deja quieto: igual al final de la página que fijo. */
function PrimaryAction({ exercises, index, busy, actions, onGo, onFinish, children }: {
  exercises: WorkoutExercise[]; index: number; busy: boolean; actions: CardActions; onGo: (index: number) => void; onFinish: () => void; /** El descanso: crece hacia arriba en el celular y va debajo en lo demás, para no mover el botón. */ children: ReactNode;
}) {
  const exercise = exercises[index]!;
  const row = nextRow(exercise);
  // Primero hacia adelante y luego lo que quedó atrás.
  const next = [...exercises.keys()].map((i) => (index + 1 + i) % exercises.length).find((i) => i !== index && !isDone(exercises[i]!));
  const kind = loadKind(exercise.config);
  const params = row && { n: row.setNumber, side: row.side ? es.app.sides[row.side] : "", load: loadText(kind, row.weight ?? 0, exercise.unit), what: loadLabel(kind).toLowerCase(), amount: row.goal };

  let label: string;
  let onClick: () => void;
  if (exercise.asksWorkWeight) {
    label = t.work.choose;
    onClick = actions.chooseWork;
  } else if (row && params) {
    label = interpolate(row.weight === null ? t.chooseFirst : row.isWarmup ? t.warmup.save : row.side ? t.saveSetSide : t.saveSet, params);
    onClick = () => (row.weight === null ? actions.edit(row) : actions.save(row));
  } else if (next !== undefined) {
    label = interpolate(t.goNext, { name: exercises[next]!.name });
    onClick = () => onGo(next);
  } else {
    label = t.finish;
    onClick = onFinish;
  }
  return (
    <div className="sticky flex flex-col gap-8 medium:flex-col-reverse bottom-[calc(56px+env(safe-area-inset-bottom))] z-10 -mx-margin -mb-24 mt-auto bg-bg px-margin py-12 medium:static medium:m-0 medium:bg-transparent medium:p-0">
      {children}
      <Button busy={busy} onClick={onClick} className="min-h-[56px] w-full text-body!">{label}</Button>
    </div>
  );
}

/** Desde 840 px, la lista de ejercicios acompaña al detalle (DESIGN.md §4.3). */
function ExerciseList({ exercises, current, onPick }: { exercises: WorkoutExercise[]; current: number; onPick: (index: number) => void }) {
  const pane = useRef<HTMLOListElement>(null);
  // El ejercicio actual siempre a la vista. Se mueve solo la lista: `scrollIntoView` también movería la página.
  useEffect(() => {
    const row = pane.current?.children[current] as HTMLElement | undefined;
    if (row) pane.current!.scrollTop = row.offsetTop - (pane.current!.clientHeight - row.offsetHeight) / 2;
  }, [current]);
  return (
    <nav aria-label={t.exercises} className="hidden w-[240px] shrink-0 expanded:block">
      <ol ref={pane} className="scroll-pane sticky top-[88px] large:top-32 flex max-h-[min(560px,calc(100dvh-64px))] flex-col rounded-card border border-border bg-surface p-8">
        <ExerciseRows exercises={exercises} current={current} onPick={onPick} />
      </ol>
    </nav>
  );
}

/** Cada ejercicio con las series que lleva. */
function ExerciseRows({ exercises, current, onPick }: { exercises: WorkoutExercise[]; current: number; onPick: (index: number) => void }) {
  return exercises.map((e, i) => {
    const saved = e.rows.filter((r) => r.saved).length;
    return (
      <li key={e.exerciseId}>
        <button
          type="button" aria-current={i === current ? "true" : undefined} onClick={() => onPick(i)}
          className={`flex min-h-[56px] w-full items-center justify-between gap-12 rounded-card px-12 py-8 text-left ${i === current ? "bg-surface-2" : "text-text-muted"}`}
        >
          <span>{e.name}</span>
          {saved === e.rows.length ? <Check size={16} weight="bold" className="shrink-0 text-success" aria-label={t.columns.done} /> : <span className="shrink-0 text-label">{saved}/{e.rows.length}</span>}
        </button>
      </li>
    );
  });
}

function AutoClosedNotice({ sessionId }: { sessionId: string }) {
  const [busy, run] = useBusy();
  const [expired, setExpired] = useState(false);
  const dismiss = async () => { await (await getDb()).meta.delete("autoClosed"); };
  return (
    <section role="status" className="flex flex-col gap-12 rounded-card border border-border bg-surface p-16">
      <p className="max-w-[65ch]">{expired ? t.autoClosed.expired : t.autoClosed.text}</p>
      <div className="flex gap-8">
        {!expired && (
          <Button variant="secondary" busy={busy} onClick={() => { const opId = newId(); void run(async () => ((await reopenSession(await getDb(), sessionId, new Date().toISOString(), opId)) ? dismiss() : setExpired(true))); }}>
            {t.autoClosed.reopen}
          </Button>
        )}
        <Button variant="ghost" onClick={() => void dismiss()}>{t.autoClosed.dismiss}</Button>
      </div>
    </section>
  );
}

/** Una línea y dos salidas: nunca estorba al que solo viene a entrenar. */
const Notice = ({ text, action, onAccept, onSkip }: { text: { title: string; body: string; skip: string }; action: string; onAccept: () => void; onSkip: (db: MatiasDatabase) => Promise<unknown> }) => (
  <section aria-label={text.title} className="flex flex-wrap items-center justify-between gap-x-24 gap-y-12 rounded-card border border-border bg-surface p-16">
    <div className="flex min-w-0 flex-col">
      <h2 className="font-medium">{text.title}</h2>
      <p className="text-label font-normal text-text-muted">{text.body}</p>
    </div>
    <div className="flex gap-8">
      <Button variant="secondary" onClick={onAccept}>{action}</Button>
      <Button variant="ghost" onClick={() => void getDb().then(onSkip)}>{text.skip}</Button>
    </div>
  </section>
);

/** Misma forma que la pantalla real; el retraso evita un parpadeo cuando IndexedDB responde al instante. */
function TodaySkeleton() {
  return (
    <div role="status" aria-label={es.app.loading} className="skeleton flex flex-col gap-24">
      <div className="h-touch w-1/2 rounded-field bg-surface-2" />
      <div className="h-12 rounded-field bg-surface-2" />
      <div className="h-32 w-2/3 rounded-field bg-surface-2" />
      <div className="h-[256px] rounded-card bg-surface-2" />
    </div>
  );
}
