// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, interpolate } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { notFound } from "next/navigation";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import type { Invite, Person } from "@/lib/auth/admin";
import { AuthError } from "@/lib/auth/provider";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";

const t = es.people;
const ROLES = [{ value: "USER", label: t.roles.USER }, { value: "ADMIN", label: t.roles.ADMIN }] as const;
const inputClass = "min-h-touch rounded-field border border-border bg-surface px-12";
// Solo quien administra descarga esto, y solo al entrar aquí.
const api = () => import("@/lib/auth/admin");

function errorText(error: unknown): string {
  const code = error instanceof AuthError ? error.api : undefined;
  return (code && es.errors[code as keyof typeof es.errors]) || t.failed;
}

/** Quien no administra ve lo mismo que en una dirección que no existe (REQ-ACCOUNT-9). */
export function PeopleScreen() {
  const { account } = useSyncState();
  if (account === undefined) return null;
  if (account?.role !== "ADMIN") notFound();
  return <People own={account.email} />;
}

function People({ own }: { own: string }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [picked, setPicked] = useState<Person | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const load = useCallback(() => api().then((a) => a.listPeople()).then((list) => { setPeople(list); setFailure(null); }, (e) => setFailure(errorText(e))), []);
  useEffect(() => { void load(); }, [load]);
  const done = (message: string) => { setNotice(message); setInviting(false); setPicked(null); void load(); };

  return (
    <div className="flex w-full max-w-[720px] flex-col gap-24">
      <BackLink href="/app/profile" name={es.profile.title} />
      <header className="flex flex-col gap-8">
        <h1 className="text-title-1">{t.title}</h1>
        <p className="max-w-[60ch] text-text-muted">{t.intro}</p>
      </header>
      <Button className="self-start" onClick={() => setInviting(true)}><Plus size={16} aria-hidden />{t.invite}</Button>
      {notice && <p role="status" className="text-success">{notice}</p>}
      {failure && <div role="alert" className="flex flex-wrap items-center gap-16"><p className="text-danger">{failure}</p><Button variant="secondary" onClick={() => void load()}>{t.retry}</Button></div>}
      {people && (
        <ul className="flex flex-col rounded-card border border-border bg-surface">
          {people.map((person) => {
            const me = person.email === own;
            const text = (
              <span className="flex min-w-0 flex-col text-left">
                <span>{person.displayName}{me && ` (${t.you})`}</span>
                <span className="truncate text-label font-normal text-text-muted">{person.email}</span>
                <span className="text-label font-normal text-text-muted">{t.roles[person.role]} · {t.status[person.status]}</span>
              </span>
            );
            return (
              <li key={person.id} className="border-t border-border first:border-t-0">
                {me ? <div className="flex min-h-64 items-center px-16 py-12">{text}</div> : (
                  <button type="button" aria-haspopup="dialog" onClick={() => { setNotice(null); setPicked(person); }} className="flex min-h-64 w-full items-center justify-between gap-16 px-16 py-12">
                    {text}<CaretRight size={16} className="shrink-0 text-text-muted" aria-hidden />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {inviting && <InviteSheet onClose={() => setInviting(false)} onDone={done} />}
      {picked && <PersonSheet person={picked} onClose={() => setPicked(null)} onDone={done} />}
    </div>
  );
}

function InviteSheet({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void }) {
  const [person, setPerson] = useState<Invite>({ email: "", displayName: "", role: "USER" });
  // Otro contenido es otra invitación: la misma llave con otro cuerpo se rechaza.
  const [key, setKey] = useState(newId);
  const change = (changes: Partial<Invite>) => { setPerson({ ...person, ...changes }); setKey(newId()); };
  const [busy, run] = useBusy();
  const [failure, setFailure] = useState<string | null>(null);
  const emailId = useId();
  const nameId = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      try {
        await (await api()).invite({ ...person, displayName: person.displayName.trim() }, key);
        onDone(interpolate(t.sent, { email: person.email }));
      } catch (error) { setFailure(errorText(error)); }
    });
  };
  return (
    <Sheet title={t.invite} onClose={onClose}>
      <form className="flex flex-col gap-16" onSubmit={submit}>
        <p className="max-w-[60ch] text-text-muted">{t.inviteHelp}</p>
        <div className="flex flex-col gap-4">
          <label htmlFor={nameId} className="text-label text-text-muted">{t.name}</label>
          <input id={nameId} required maxLength={60} pattern=".*\S.*" autoComplete="off" value={person.displayName} onChange={(e) => change({ displayName: e.target.value })} className={inputClass} />
        </div>
        <div className="flex flex-col gap-4">
          <label htmlFor={emailId} className="text-label text-text-muted">{t.email}</label>
          <input id={emailId} type="email" required maxLength={200} autoComplete="off" autoCapitalize="none" spellCheck={false} value={person.email} onChange={(e) => change({ email: e.target.value.trim() })} className={inputClass} />
        </div>
        <Segmented label={t.role} options={ROLES} value={person.role} onChange={(role) => change({ role })} />
        {failure && <p role="alert" className="text-label font-normal text-danger">{failure}</p>}
        <Button type="submit" busy={busy}>{t.send}</Button>
      </form>
    </Sheet>
  );
}

function PersonSheet({ person, onClose, onDone }: { person: Person; onClose: () => void; onDone: (message: string) => void }) {
  const [busy, run] = useBusy();
  const [failure, setFailure] = useState<string | null>(null);
  const [erasing, setErasing] = useState(false);
  const [key] = useState(newId);
  const act = (action: (a: Awaited<ReturnType<typeof api>>) => Promise<void>, message: string) =>
    void run(async () => {
      try { await action(await api()); onDone(message); } catch (error) { setFailure(errorText(error)); }
    });
  const name = { name: person.displayName };
  const disabled = person.status === "DISABLED";
  const admin = person.role === "ADMIN";
  return (
    <Sheet title={person.displayName} onClose={onClose}>
      <div className="flex flex-col gap-12">
        <p className="text-text-muted">{person.email} · {t.status[person.status]}</p>
        {person.status === "INVITED" && <Button variant="secondary" busy={busy} onClick={() => act((a) => a.resend(person.id, key), interpolate(t.sent, { email: person.email }))}>{t.resend}</Button>}
        <Button variant="secondary" busy={busy} onClick={() => act((a) => a.setRole(person.id, admin ? "USER" : "ADMIN"), interpolate(t.roleChanged, name))}>{admin ? t.makeUser : t.makeAdmin}</Button>
        <Button variant="secondary" busy={busy} onClick={() => act((a) => a.setEnabled(person.id, disabled), interpolate(disabled ? t.enabled : t.disabledDone, name))}>{disabled ? t.enable : t.disable}</Button>
        {erasing ? (
          <>
            <p role="alert" className="text-danger">{interpolate(t.eraseWarning, name)}</p>
            <Button variant="danger" busy={busy} onClick={() => act((a) => a.remove(person.id), interpolate(t.erased, name))}>{t.eraseConfirm}</Button>
          </>
        ) : <Button variant="danger" onClick={() => setErasing(true)}>{t.erase}</Button>}
        {failure && <p role="alert" className="text-label font-normal text-danger">{failure}</p>}
      </div>
    </Sheet>
  );
}
