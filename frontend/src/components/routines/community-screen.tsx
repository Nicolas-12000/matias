// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import type { Schemas } from "@matias/api-client";
import { es, interpolate } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { notFound } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Initial } from "@/components/ui/initial";
import { Link } from "@/components/ui/link";
import { Emblem } from "@/components/ui/matias";
import { panelClass } from "@/components/ui/panel";
import { Sheet } from "@/components/ui/sheet";
import { errorText } from "@/lib/error-text";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { planText } from "@/lib/workout-text";
import { useViewState } from "@/lib/use-view-state";

const t = es.routines.community;
const MUSCLES = 4;
const SEARCH_WAIT_MS = 300;
const api = () => import("@/lib/auth/community");
export type Summary = Schemas["PublicRoutineSummary"];

export function CommunityScreen() {
  const { account } = useSyncState();
  if (account === undefined) return null;
  if (account === null) notFound();
  return (
    <div className="flex w-full max-w-[1120px] flex-col gap-24">
      <BackLink href="/app/routines" name={es.routines.title} />
      <header className="flex flex-col gap-8">
        <h1 className="text-title-1">{t.title}</h1>
        <p className="max-w-[60ch] text-text-muted">{t.help}</p>
      </header>
      <PublicRoutines empty={t.empty} see={t.see} last={<ShareYours />} detail={(routine, close) => <Detail routine={routine} onClose={close} />} />
    </div>
  );
}

/** La lista con buscador. `detail` decide qué se puede hacer con una: copiarla, o sacarla si se administra. */
export function PublicRoutines({ empty, see, last, detail }: { empty: string; see: string; last?: ReactNode; detail: (routine: Summary, close: () => void) => ReactNode }) {
  const [stored, setSearch] = useViewState("community-search", { inUrl: false });
  const typed = stored ?? "";
  const search = typed.trim();
  const [items, setItems] = useState<Summary[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [open, setOpen] = useState<Summary | null>(null);
  const [busy, run] = useBusy();
  // Solo vale la respuesta a lo último que se buscó: una lenta no pisa a la nueva.
  const latest = useRef(search);
  const load = useCallback((from: string | null) => api().then((a) => a.listPublic(search, from)).then(
    (page) => { if (latest.current !== search) return; setItems((had) => (from ? [...(had ?? []), ...page.items] : page.items)); setCursor(page.nextCursor ?? null); setFailure(null); },
    (e) => { if (latest.current === search) setFailure(errorText(e, t.failed)); }), [search]);
  useEffect(() => {
    latest.current = search;
    const timer = setTimeout(() => void load(null), search ? SEARCH_WAIT_MS : 0);
    return () => clearTimeout(timer);
  }, [load, search]);
  return (
    <>
      <input
        type="search" aria-label={t.search} placeholder={t.search} value={typed} maxLength={100} autoComplete="off" enterKeyHint="search" onChange={(e) => setSearch(e.target.value || null)}
        className="min-h-touch w-full rounded-field bg-surface-2 px-12 placeholder:text-text-muted medium:max-w-[480px]"
      />
      {failure && <div role="alert" className="flex flex-col items-start gap-8"><p className="text-danger">{failure}</p><Button variant="secondary" busy={busy} onClick={() => void run(() => load(null))}>{t.retry}</Button></div>}
      {items === null && !failure && <p role="status" className="text-text-muted">{t.loading}</p>}
      {items?.length === 0 && <p role="status" className="text-text-muted">{search ? interpolate(t.noMatch, { name: search }) : empty}</p>}
      {items && (items.length > 0 || last) && (
        <ul className="grid gap-16 medium:grid-cols-2 large:grid-cols-3">
          {items.map((r) => (
            <li key={r.id}>
              <button type="button" aria-haspopup="dialog" onClick={() => setOpen(r)} className={`${panelClass} group flex size-full flex-col gap-16 text-left transition-colors duration-[120ms] hover:border-text-muted`}>
                <span className="flex min-w-0 items-center gap-12">
                  <Initial name={r.author} small />
                  <span className="min-w-0 flex-1 truncate text-label font-normal text-text-muted">{r.author ? interpolate(t.by, { name: r.author }) : t.byNobody}</span>
                  {r.mine && <span className="shrink-0 rounded-full border border-border px-12 py-4 text-caption">{t.yours}</span>}
                </span>
                <span className="break-words font-serif text-title-2">{r.name} </span>
                <Outline routine={r} />
                <span className="mt-auto flex items-center gap-8 border-t border-border pt-12 text-label">{see}<ArrowRight size={16} className="transition-transform duration-[120ms] motion-safe:group-hover:translate-x-4" aria-hidden /></span>
              </button>
            </li>
          ))}
          {last && !search && <li>{last}</li>}
        </ul>
      )}
      {cursor && <Button variant="secondary" className="self-center" busy={busy} onClick={() => void run(() => load(cursor))}>{t.more}</Button>}
      {open && detail(open, () => setOpen(null))}
    </>
  );
}

/** Cierra la lista con una invitación, en vez de un hueco. */
const ShareYours = () => (
  <Link href="/app/routines" className="group flex size-full min-h-[240px] flex-col items-start justify-end gap-8 rounded-card border border-dashed border-border p-24 transition-colors duration-[120ms] hover:border-text-muted">
    <span aria-hidden className="mb-auto"><Emblem className="size-48" /></span>
    <span className="font-serif text-title-2">{t.share.title} </span>
    <span className="text-text-muted">{t.share.body} </span>
    <span className="mt-8 flex items-center gap-8 text-label">{t.share.action}<ArrowRight size={16} className="transition-transform duration-[120ms] motion-safe:group-hover:translate-x-4" aria-hidden /></span>
  </Link>
);

/** Lo que basta para elegir: qué días, cuánto trabajo y para qué músculos (REQ-ROUTINE-7). Va dentro de un botón: solo `span`. */
function Outline({ routine }: { routine: Summary }) {
  const trains = new Set(routine.days.map((d) => d.dayOfWeek));
  const titles = [...new Set(routine.days.flatMap((d) => (d.title ? [d.title] : [])))];
  const extra = routine.muscles.length - MUSCLES;
  return (
    <span className="flex flex-col gap-16">
      {titles.length > 0 && <span className="break-words text-text-muted">{titles.join(" · ")}</span>}
      <span className="sr-only">{interpolate(t.trains, { days: routine.days.map((d) => es.app.days[d.dayOfWeek - 1]).join(", ") })}. </span>
      <span aria-hidden className="flex gap-4">
        {es.app.daysShort.map((day, i) => <span key={es.app.days[i]} className={`flex h-32 min-w-0 flex-1 items-center justify-center rounded-field text-caption ${trains.has(i + 1) ? "bg-accent text-accent-contrast" : "border border-border text-text-muted"}`}>{day}</span>)}
      </span>
      <span className="grid grid-cols-3 gap-8">
        {([[es.routines.volume.days, routine.days.length], [es.routines.volume.exercises, routine.exercises], [es.routines.volume.sets, routine.sets]] as const).map(([label, value]) => (
          <span key={label} className="flex flex-col-reverse"><span className="text-label font-normal text-text-muted">{label} </span><span className="text-metric">{value} </span></span>
        ))}
      </span>
      {routine.muscles.length > 0 && (
        <span className="flex flex-wrap gap-4">
          {routine.muscles.slice(0, MUSCLES).map((m) => <span key={m} className="rounded-full bg-surface-2 px-12 py-4 text-caption">{es.routines.muscles[m]} </span>)}
          {extra > 0 && <span className="px-4 py-4 text-caption text-text-muted">{interpolate(t.moreMuscles, { n: extra })}</span>}
        </span>
      )}
    </span>
  );
}

/** Resumen, lo que se puede hacer (`children`) y cada día con sus ejercicios. */
export function RoutineDays({ routine, children }: { routine: Summary; children: ReactNode }) {
  const [detail, setDetail] = useState<Schemas["RoutineDetail"] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => { void api().then((a) => a.getPublic(routine.id)).then(setDetail, (e) => setFailure(errorText(e, t.failed))); }, [routine.id]);
  return (
    <>
      <p className="-mt-12 text-text-muted">{routine.author ? interpolate(t.by, { name: routine.author }) : t.byNobody}</p>
      <Outline routine={routine} />
      {detail && children}
      {failure && <p role="alert" className="text-danger">{failure}</p>}
      {!detail && !failure && <p role="status" className="text-text-muted">{t.loading}</p>}
      {detail?.days.filter((d) => d.kind === "WORKOUT").map((day) => (
        <section key={day.dayOfWeek} className="flex flex-col gap-4 border-t border-border pt-12">
          <h3 className="text-label">{es.app.days[day.dayOfWeek - 1]}{day.title && ` · ${day.title}`}</h3>
          {day.exercises.length === 0 && <p className="text-label font-normal text-text-muted">{t.emptyDay}</p>}
          <ul className="flex flex-col gap-4">
            {day.exercises.map((e) => (
              <li key={e.exerciseId} className="flex items-baseline justify-between gap-12">
                <span className="min-w-0">{e.name}{e.note && <span className="block text-label font-normal text-text-muted">{e.note}</span>}</span>
                <span className="shrink-0 tabular-nums text-text-muted">{planText({ sets: e.sets, repRange: { min: e.repMin, max: e.repMax }, measure: e.measure ?? "REPS" })}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Detail({ routine, onClose }: { routine: Summary; onClose: () => void }) {
  const [failure, setFailure] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, run] = useBusy();
  // La llave nace una vez: reintentar no deja dos copias (REQ-ROUTINE-7).
  const key = useRef("");
  const copy = () => void run(async () => {
    key.current ||= newId();
    try { await (await api()).copyPublic(routine.id, key.current); setCopied(true); setFailure(null); } catch (e) { setFailure(errorText(e, t.failed)); }
  });
  return (
    <Sheet title={routine.name} onClose={onClose}>
      <RoutineDays routine={routine}>
      {copied
        ? <div role="status" className="flex flex-col items-start gap-8"><p>{t.copied}</p><Link href="/app/routines" className="outlined inline-flex min-h-touch items-center rounded-card border border-border px-16 text-label">{t.goMine}</Link></div>
        : <Button busy={busy} onClick={copy}>{t.copy}</Button>}
      {failure && <p role="alert" className="text-danger">{failure}</p>}
      </RoutineDays>
    </Sheet>
  );
}
