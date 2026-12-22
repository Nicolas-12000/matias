// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import { newId, type ExerciseRow } from "@matias/local-db";
import { notFound } from "next/navigation";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Link as NavLink } from "@/components/ui/link";
import { Panel } from "@/components/ui/panel";
import { Sheet } from "@/components/ui/sheet";
import type { Change, Link } from "@/lib/auth/coaching";
import { errorText } from "@/lib/error-text";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { useLive } from "@/lib/db";
import { formatDate } from "@/lib/workout-text";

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

  return (
    <div className="flex w-full max-w-[720px] flex-col gap-24">
      <BackLink href="/app/profile" name={es.profile.title} />
      <h1 className="text-title-1">{t.title}</h1>
      {failure && <p role="alert" className="text-danger">{failure}</p>}

      <Panel about={t.mine} title={t.mine}>
        <p className="max-w-[60ch] text-text-muted">{t.mineHelp}</p>
        <People links={coaches} empty={t.noCoaches} action={(link) => (
          <>
            {link.status === "PENDING" && <Button onClick={() => setAccepting(link)}>{t.accept}</Button>}
            <Button variant="ghost" onClick={() => setEnding(link)}>{link.status === "PENDING" ? t.reject : t.end}</Button>
          </>
        )} />
        {code ? (
          <div role="status" className="flex flex-col gap-4">
            <p className="text-display tabular-nums tracking-widest select-all">{code.code.slice(0, 4)}-{code.code.slice(4)}</p>
            <p className="text-label font-normal text-text-muted">{interpolate(t.codeHelp, { date: formatDate(code.expiresAt.slice(0, 10)) })}</p>
          </div>
        ) : <Button variant="secondary" className="self-start" busy={busy} onClick={() => act(async (a) => setCode(await a.createCode(newId())))}>{t.createCode}</Button>}
      </Panel>

      <Panel about={t.athletes} title={t.athletes}>
        <People links={athletes} empty={t.noAthletes} action={(link) => (
          <>
            {link.status === "ACTIVE" && <NavLink href={`/app/coaches/athlete?athlete=${link.personId}`} aria-label={interpolate(t.openOf, { name: nameOf(link.personName) })} className="outlined inline-flex min-h-touch items-center rounded-card border border-border px-16 text-label">{t.open}</NavLink>}
            <Button variant="ghost" onClick={() => setEnding(link)}>{t.end}</Button>
          </>
        )} />
        <form className="flex flex-col gap-8" onSubmit={redeem}>
          <label htmlFor={inputId} className="text-label text-text-muted">{t.enterCode}</label>
          <div className="flex gap-8">
            <input id={inputId} required maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false} value={typed}
              onChange={(e) => { setTyped(e.target.value); setKey(newId()); }} className="min-h-touch w-full min-w-0 rounded-field border border-border bg-surface px-12 uppercase" />
            <Button type="submit" variant="secondary" busy={busy}>{t.redeem}</Button>
          </div>
        </form>
      </Panel>

      {changes.items.length > 0 && (
        <Panel about={t.changes} title={t.changes}>
          <ul className="flex flex-col">
            {changes.items.map((change) => (
              <li key={change.id} className="flex flex-col border-t border-border py-12 first:border-t-0">
                <span>{describe(change, nameOfExercise)}</span>
                <span className="text-label font-normal text-text-muted">{nameOf(change.coachName)} · {formatDate(change.changedAt.slice(0, 10))}</span>
              </li>
            ))}
          </ul>
          {changes.nextCursor && <Button variant="ghost" className="self-start" busy={busy} onClick={() => void run(async () => {
            const page = await (await api()).listChanges(changes.nextCursor);
            setChanges({ items: [...changes.items, ...page.items], nextCursor: page.nextCursor });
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

function People({ links, empty, action }: { links: Link[]; empty: string; action: (link: Link) => React.ReactNode }) {
  if (links.length === 0) return <p className="text-text-muted">{empty}</p>;
  return (
    <ul className="flex flex-col">
      {links.map((link) => (
        <li key={link.id} className="flex flex-wrap items-center justify-between gap-12 border-t border-border py-12 first:border-t-0">
          <span className="flex flex-col"><span>{nameOf(link.personName)}</span><span className="text-label font-normal text-text-muted">{t.status[link.role][link.status]}</span></span>
          <span className="flex gap-8">{action(link)}</span>
        </li>
      ))}
    </ul>
  );
}

type Row = Record<string, unknown>;
const plan = (row: Row) => `${formatNumber(Number(row.sets))} × ${row.repMin}–${row.repMax}`;

/** Qué cambió, en palabras: para un ejercicio se ve el antes y el después del plan. */
function describe({ entity, before, after }: Change, exercise: (id: unknown) => string): string {
  const kind = !before ? "created" : !after ? "deleted" : "changed";
  if (entity !== "routineExercise") return t.change[entity][kind];
  const row = (after ?? before) as Row;
  const name = exercise(row.exerciseId);
  const detail = before && after && plan(before as Row) !== plan(after as Row) ? `${plan(before as Row)} → ${plan(after as Row)}` : plan(row);
  return `${interpolate(t.change.routineExercise[kind], { name })} · ${detail}`;
}
