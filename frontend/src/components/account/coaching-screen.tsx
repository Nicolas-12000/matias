// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { Copy } from "@phosphor-icons/react/dist/ssr/Copy";
import { Hourglass } from "@phosphor-icons/react/dist/ssr/Hourglass";
import { Minus } from "@phosphor-icons/react/dist/ssr/Minus";
import { PencilSimple } from "@phosphor-icons/react/dist/ssr/PencilSimple";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr/ShieldCheck";
import { User } from "@phosphor-icons/react/dist/ssr/User";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { newId, type ExerciseRow } from "@matias/local-db";
import { notFound } from "next/navigation";
import { useCallback, useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Link as NavLink } from "@/components/ui/link";
import { Panel, panelClass } from "@/components/ui/panel";
import { Sheet } from "@/components/ui/sheet";
import type { Change, Link } from "@/lib/auth/coaching";
import { errorText } from "@/lib/error-text";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { useLive } from "@/lib/db";
import { formatDate, localDate } from "@/lib/workout-text";

const t = es.coaching;
/** La que el servidor exige (`matias.coaching.authorization-version`): cambia junto con `t.consent`. */
const AUTHORIZATION_VERSION = "2026-12";
const api = () => import("@/lib/auth/coaching");
const nameOf = (name: string | null) => name ?? t.noName;

export function CoachingScreen() {
  const { account } = useSyncState();
  if (account === undefined) return null;
  if (account === null) notFound();
  return <Coaching />;
}

function Coaching() {
  const [links, setLinks] = useState<Link[] | null>(null);
  const [changes, setChanges] = useState<{ items: Change[]; nextCursor: string | null }>({ items: [], nextCursor: null });
  const [failure, setFailure] = useState<string | null>(null);
  const [accepting, setAccepting] = useState<Link | null>(null);
  const [ending, setEnding] = useState<Link | null>(null);
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [typed, setTyped] = useState("");
  const [key, setKey] = useState(newId);
  const [busy, run] = useBusy();
  const inputId = useId();
  const exercises = useLive((db) => db.table<ExerciseRow>("exercise").toArray(), []);
  const load = useCallback(() => api().then((a) => Promise.all([a.listLinks(), a.listChanges(null)])).then(
    ([list, page]) => { setLinks(list); setChanges(page); setFailure(null); }, (e) => setFailure(errorText(e, t.failed))), []);
  useEffect(() => { void load(); }, [load]);
  const act = (action: (a: Awaited<ReturnType<typeof api>>) => Promise<void>) =>
    void run(async () => {
      try { await action(await api()); setFailure(null); await load(); } catch (error) { setFailure(errorText(error, t.failed)); }
    });
  const redeem = (e: FormEvent) => {
    e.preventDefault();
    act(async (a) => { await a.redeemCode(typed.trim(), key); setTyped(""); setKey(newId()); });
  };

  const coaches = links?.filter((l) => l.role === "ATHLETE") ?? [];
  const athletes = links?.filter((l) => l.role === "COACH") ?? [];
  const nameOfExercise = (id: unknown) => exercises?.find((e) => e.id === id)?.name ?? t.anExercise;

  const loading = links === null && !failure;
  const asking = coaches.filter((l) => l.status === "PENDING");
  const active = coaches.filter((l) => l.status === "ACTIVE");

  return (
    <div className="flex w-full max-w-[1120px] flex-col gap-24">
      <BackLink href="/app/profile" name={es.profile.title} />
      <h1 className="text-title-1">{t.title}</h1>
      {failure && <p role="alert" className="text-danger">{failure}</p>}
      {loading && <p role="status" className="text-text-muted">{es.app.loading}</p>}

      {asking.map((link) => (
        <section key={link.id} aria-label={t.status.ATHLETE.PENDING} className={`${panelClass} flex flex-col gap-16 border-accent! medium:flex-row medium:items-center medium:justify-between`}>
          <Who name={link.personName} title={interpolate(t.asking, { name: nameOf(link.personName) })} detail={<><Hourglass size={16} aria-hidden />{t.status.ATHLETE.PENDING}</>} />
          <span className="flex gap-8"><Button onClick={() => setAccepting(link)}>{t.accept}</Button><Button variant="ghost" onClick={() => setEnding(link)}>{t.reject}</Button></span>
        </section>
      ))}

      {!loading && (
        <div className="grid items-start gap-24 expanded:grid-cols-2">
          <Panel about={t.mine} title={t.mine}>
            <p className="text-text-muted">{t.mineHelp}</p>
            <People links={active} action={(link) => <Button variant="ghost" className="-mr-16" onClick={() => setEnding(link)}>{t.end}<span className="sr-only">: {nameOf(link.personName)}</span></Button>} />
            {code ? <Code code={code} /> : (
              <>
                {coaches.length === 0 && (
                  <ol className="flex flex-col gap-12 border-t border-border pt-16">
                    {t.steps.map((step, n) => <li key={step} className="flex items-center gap-12"><span aria-hidden className="flex size-32 shrink-0 items-center justify-center rounded-full bg-surface-2 font-serif">{n + 1}</span>{step}</li>)}
                  </ol>
                )}
                <Button variant={coaches.length === 0 ? "primary" : "secondary"} className="self-start" busy={busy} onClick={() => act(async (a) => setCode(await a.createCode(newId())))}>{t.createCode}</Button>
              </>
            )}
          </Panel>

          <Panel about={t.athletes} title={t.athletes}>
            <p className="text-text-muted">{athletes.length === 0 ? t.noAthletes : t.athletesHelp}</p>
            <People links={athletes} action={(link) => (
              <>
                {link.status === "ACTIVE" && <NavLink href={`/app/coaches/athlete?athlete=${link.personId}`} aria-label={interpolate(t.openOf, { name: nameOf(link.personName) })} className="outlined inline-flex min-h-touch items-center rounded-card border border-border px-16 text-label">{t.open}</NavLink>}
                <Button variant="ghost" className="-mr-16" onClick={() => setEnding(link)}>{t.end}<span className="sr-only">: {nameOf(link.personName)}</span></Button>
              </>
            )} />
            <form className="flex flex-col gap-8 border-t border-border pt-16" onSubmit={redeem}>
              <label htmlFor={inputId} className="text-label text-text-muted">{t.enterCode}</label>
              <div className="flex gap-8">
                <input id={inputId} required maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false} value={typed}
                  onChange={(e) => { setTyped(e.target.value); setKey(newId()); }} className="min-h-[56px] w-full min-w-0 rounded-field border border-border bg-surface px-16 text-title-2 tracking-widest uppercase tabular-nums hover:border-text-muted focus:border-accent" />
                <Button type="submit" variant={typed.trim() ? "primary" : "secondary"} className="min-h-[56px]" busy={busy}>{t.redeem}</Button>
              </div>
            </form>
          </Panel>
        </div>
      )}

      {changes.items.length > 0 && (
        <Panel about={t.changes} title={t.changes}>
          <div className="flex flex-col gap-24">
            {byDay(changes.items).map(({ key: day, first, items }) => (
              <section key={day} aria-label={`${nameOf(first.coachName)}, ${formatDate(day.slice(0, 10))}`} className="flex flex-col gap-8">
                <h3 className="text-label text-text-muted">{formatDate(day.slice(0, 10))} · {nameOf(first.coachName)}</h3>
                <ul className="flex flex-col">
                  {items.map((change) => {
                    const { kind, title, detail } = describe(change, nameOfExercise);
                    const Icon = CHANGE_ICON[kind];
                    return (
                      <li key={change.id} className="flex items-center gap-12 border-t border-border py-12">
                        <span className="flex size-32 shrink-0 items-center justify-center rounded-full bg-surface-2"><Icon size={16} aria-hidden /></span>
                        <span className="min-w-0 flex-1">{title}</span>
                        {detail && <span className="shrink-0 tabular-nums text-text-muted">{detail}</span>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          {changes.nextCursor && <Button variant="secondary" className="self-center" busy={busy} onClick={() => void run(async () => {
            try {
              const page = await (await api()).listChanges(changes.nextCursor);
              setChanges({ items: [...changes.items, ...page.items], nextCursor: page.nextCursor });
            } catch (error) { setFailure(errorText(error, t.failed)); }
          })}>{t.more}</Button>}
        </Panel>
      )}

      {accepting && (
        <Sheet title={interpolate(t.acceptTitle, { name: nameOf(accepting.personName) })} onClose={() => setAccepting(null)}>
          <ul className="flex list-disc flex-col gap-8 pl-24">{t.consent.map((line) => <li key={line}>{line}</li>)}</ul>
          <Button busy={busy} onClick={() => act(async (a) => { await a.acceptLink(accepting.id, AUTHORIZATION_VERSION); setAccepting(null); })}>{t.authorize}</Button>
        </Sheet>
      )}
      {ending && (
        <Sheet title={interpolate(t.endTitle, { name: nameOf(ending.personName) })} onClose={() => setEnding(null)}>
          <p className="max-w-[60ch] text-text-muted">{ending.role === "ATHLETE" ? t.endMine : t.endTheirs}</p>
          <Button variant="danger" busy={busy} onClick={() => act(async (a) => { await a.endLink(ending.id); if (ending.role === "COACH") await (await import("@/lib/auth/athlete")).forgetAthletes(athletes.filter((l) => l.id !== ending.id).map((l) => l.personId)); setEnding(null); })}>{t.confirmEnd}</Button>
        </Sheet>
      )}
    </div>
  );
}

/** El código en grande: se dicta o se copia. */
function Code({ code: { code, expiresAt } }: { code: { code: string; expiresAt: string } }) {
  const [copied, setCopied] = useState(false);
  const text = `${code.slice(0, 4)}-${code.slice(4)}`;
  return (
    <div role="status" className="flex flex-col gap-12 rounded-card bg-surface-2 p-16 medium:p-24">
      <p className="text-label">{t.yourCode}</p>
      <div className="flex flex-wrap items-center justify-between gap-12">
        <p className="text-display tracking-widest tabular-nums select-all">{text}</p>
        {/* Sin permiso para copiar no pasa nada: el código se puede seleccionar. */}
        <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined)}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? t.copied : t.copy}</Button>
      </div>
      <p className="text-label font-normal text-text-muted">{interpolate(t.codeHelp, { date: formatDate(expiresAt.slice(0, 10)) })}</p>
    </div>
  );
}

const Who = ({ name, title, detail }: { name: string | null; title: string; detail: ReactNode }) => (
  <span className="flex min-w-0 items-center gap-12">
    <span aria-hidden className="flex size-48 shrink-0 items-center justify-center rounded-full bg-surface-2 font-serif text-title-2">{name?.trim() ? name.trim()[0]!.toUpperCase() : <User size={20} />}</span>
    <span className="flex min-w-0 flex-col"><span className="break-words">{title}</span><span className="flex items-center gap-4 text-label font-normal text-text-muted">{detail}</span></span>
  </span>
);

function People({ links, action }: { links: Link[]; action: (link: Link) => ReactNode }) {
  if (links.length === 0) return null;
  return (
    <ul className="flex flex-col">
      {links.map((link) => {
        const Icon = link.status === "ACTIVE" ? ShieldCheck : Hourglass;
        return (
          <li key={link.id} className="flex flex-wrap items-center justify-between gap-12 border-t border-border py-12">
            <Who name={link.personName} title={nameOf(link.personName)} detail={<><Icon size={16} aria-hidden />{t.status[link.role][link.status]}</>} />
            <span className="ml-auto flex gap-8">{action(link)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Seguidos, del mismo día y de la misma persona: un solo encabezado. */
function byDay(changes: Change[]): Array<{ key: string; first: Change; items: Change[] }> {
  const groups = new Map<string, Change[]>();
  for (const change of changes) {
    const key = `${localDate(new Date(change.changedAt))}:${change.coachName ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), change]);
  }
  return [...groups].map(([key, items]) => ({ key, first: items[0]!, items }));
}

const CHANGE_ICON = { created: Plus, changed: PencilSimple, deleted: Minus } as const;
type Row = Record<string, unknown>;
const plan = (row: Row) => `${formatNumber(Number(row.sets))} × ${row.repMin}–${row.repMax}`;

/** Qué cambió, en palabras: para un ejercicio se ve el antes y el después del plan. */
function describe({ entity, before, after }: Change, exercise: (id: unknown) => string): { kind: keyof typeof CHANGE_ICON; title: string; detail?: string } {
  const kind = !before ? "created" : !after ? "deleted" : "changed";
  if (entity !== "routineExercise") return { kind, title: t.change[entity][kind] };
  const row = (after ?? before) as Row;
  const detail = before && after && plan(before as Row) !== plan(after as Row) ? `${plan(before as Row)} → ${plan(after as Row)}` : plan(row);
  return { kind, title: interpolate(t.change.routineExercise[kind], { name: exercise(row.exerciseId) }), detail };
}
