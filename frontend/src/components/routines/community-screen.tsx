// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import type { Schemas } from "@matias/api-client";
import { es, interpolate } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { notFound } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { panelClass } from "@/components/ui/panel";
import { Sheet } from "@/components/ui/sheet";
import { errorText } from "@/lib/error-text";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";

const t = es.routines.community;
const MUSCLES = 4;
const api = () => import("@/lib/auth/community");
type Summary = Schemas["PublicRoutineSummary"];

export function CommunityScreen() {
  const { account } = useSyncState();
  if (account === undefined) return null;
  if (account === null) notFound();
  return <Community />;
}

function Community() {
  const [items, setItems] = useState<Summary[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [open, setOpen] = useState<Summary | null>(null);
  const [busy, run] = useBusy();
  const load = useCallback((from: string | null) => api().then((a) => a.listPublic(from)).then(
    (page) => { setItems((had) => (from ? [...(had ?? []), ...page.items] : page.items)); setCursor(page.nextCursor ?? null); setFailure(null); },
    (e) => setFailure(errorText(e, t.failed))), []);
  useEffect(() => { void load(null); }, [load]);
  return (
    <div className="flex w-full max-w-[1120px] flex-col gap-24">
      <BackLink href="/app/routines" name={es.routines.title} />
      <header className="flex flex-col gap-8">
        <h1 className="text-title-1">{t.title}</h1>
        <p className="max-w-[60ch] text-text-muted">{t.help}</p>
      </header>
      {failure && <div role="alert" className="flex flex-col items-start gap-8"><p className="text-danger">{failure}</p><Button variant="secondary" busy={busy} onClick={() => void run(() => load(null))}>{t.retry}</Button></div>}
      {items === null && !failure && <p role="status" className="text-text-muted">{t.loading}</p>}
      {items?.length === 0 && <p className={`${panelClass} text-text-muted`}>{t.empty}</p>}
      {items && items.length > 0 && (
        <ul className="grid gap-16 medium:grid-cols-2 large:grid-cols-3">
          {items.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => setOpen(r)} className={`${panelClass} flex group size-full flex-col gap-16 text-left transition-colors duration-[120ms] hover:border-text-muted`}>
                <span className="break-words font-serif text-title-2">{r.name}</span>
                <Outline routine={r} />
                <span className="mt-auto flex items-center gap-8 border-t border-border pt-12 text-label">{t.see}<ArrowRight size={16} className="transition-transform duration-[120ms] motion-safe:group-hover:translate-x-4" aria-hidden /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {cursor && <Button variant="secondary" className="self-center" busy={busy} onClick={() => void run(() => load(cursor))}>{t.more}</Button>}
      {open && <Detail routine={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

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

function Detail({ routine, onClose }: { routine: Summary; onClose: () => void }) {
  const [detail, setDetail] = useState<Schemas["RoutineDetail"] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, run] = useBusy();
  // La llave nace una vez: reintentar no deja dos copias (REQ-ROUTINE-7).
  const key = useRef("");
  useEffect(() => { void api().then((a) => a.getPublic(routine.id)).then(setDetail, (e) => setFailure(errorText(e, t.failed))); }, [routine.id]);
  const copy = () => void run(async () => {
    key.current ||= newId();
    try { await (await api()).copyPublic(routine.id, key.current); setCopied(true); setFailure(null); } catch (e) { setFailure(errorText(e, t.failed)); }
  });
  return (
    <Sheet title={routine.name} onClose={onClose}>
      <Outline routine={routine} />
      {detail && (copied
        ? <div role="status" className="flex flex-col items-start gap-8"><p>{t.copied}</p><Link href="/app/routines" className="outlined inline-flex min-h-touch items-center rounded-card border border-border px-16 text-label">{t.goMine}</Link></div>
        : <Button busy={busy} onClick={copy}>{t.copy}</Button>)}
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
                <span className="shrink-0 tabular-nums text-text-muted">{interpolate(t.line, { sets: e.sets, min: e.repMin, max: e.repMax })}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
