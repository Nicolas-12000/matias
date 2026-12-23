// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { AuthError, type AuthErrorCode } from "@/lib/auth/provider";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { EmailField, Field, Form, NewPassword } from "./fields";

const t = es.ownAccount;
export type AccountSheet = "name" | "birth" | "email" | "password" | "remove";
const api = () => import("@/lib/auth/own-account");

export const BirthYearForm = ({ value, onSave, ...form }: { value: number | null; busy: boolean; error: AuthErrorCode | null; onSave: (year: number | null) => void }) => (
  <Form {...form} submit={t.birth.save} onSubmit={(data) => onSave(data.year ? Number(data.year) : null)}>
    <Field name="year" label={t.birth.field} hint={t.birth.help} type="number" inputMode="numeric" autoComplete="bday-year" required={false} min={1900} max={new Date().getFullYear()} defaultValue={value?.toString() ?? ""} />
  </Form>
);

/** Cambios de la propia cuenta. La contraseña y el correo van directo al proveedor de identidad (ADR-006). */
export function OwnAccountSheet({ kind, onClose, onSaved }: { kind: AccountSheet; onClose: () => void; onSaved: () => void }) {
  const { account } = useSyncState();
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, run] = useBusy();
  if (!account) return null;
  const act = (action: (a: Awaited<ReturnType<typeof api>>) => Promise<void>, after: () => void = onSaved) => void run(async () => {
    setError(null);
    try { await action(await api()); after(); } catch (cause) { setError(cause instanceof AuthError ? cause.code : "UNKNOWN"); }
  });
  const form = { busy, error };
  if (kind === "name") {
    return (
      <Sheet title={t.name.sheet} onClose={onClose}>
        <Form {...form} submit={t.name.save} onSubmit={(data) => act((a) => a.rename(data.name!.trim()))}>
          <Field name="name" label={t.name.title} hint={t.name.help} autoComplete="name" defaultValue={account.displayName ?? ""} maxLength={60} pattern=".*\S.*" />
        </Form>
      </Sheet>
    );
  }
  if (kind === "birth") {
    return (
      <Sheet title={t.birth.sheet} onClose={onClose}>
        <BirthYearForm {...form} value={account.birthYear ?? null} onSave={(year) => act((a) => a.setBirthYear(year))} />
      </Sheet>
    );
  }
  if (kind === "password") {
    return (
      <Sheet title={t.password.sheet} onClose={onClose}>
        <Form {...form} message={error === "WRONG_CREDENTIALS" ? t.password.wrong : undefined} submit={t.password.save} onSubmit={(data) => act((a) => a.changePassword(data.current!, data.newPassword!))}>
          <Field name="current" label={t.password.current} type="password" autoComplete="current-password" />
          <NewPassword email={account.email} />
        </Form>
      </Sheet>
    );
  }
  if (kind === "email") {
    return (
      <Sheet title={t.email.sheet} onClose={onClose}>
        <p className="text-text-muted">{sent ? interpolate(t.email.codeHelp, { email }) : t.email.help}</p>
        {sent ? (
          <Form {...form} key="code" submit={t.email.confirm} onSubmit={(data) => act((a) => a.confirmEmail(email, data.code!.trim()))}>
            <Field name="code" label={es.account.fields.code} autoComplete="one-time-code" inputMode="numeric" autoFocus />
          </Form>
        ) : (
          <Form {...form} key="email" submit={t.email.send} onSubmit={() => act((a) => a.requestEmail(email), () => setSent(true))}>
            <EmailField label={t.email.field} value={email} onChange={setEmail} />
          </Form>
        )}
      </Sheet>
    );
  }
  return (
    <Sheet title={t.remove.sheet} onClose={onClose}>
      <p>{t.remove.body}</p>
      {error && <p role="alert" className="text-label font-normal text-danger">{es.account.errors[error]}</p>}
      <div className="flex flex-col gap-8">
        {/* Dos pasos: el segundo botón nunca está donde se tocó el primero sin haber cambiado de texto. */}
        {sure
          ? <Button key="sure" variant="danger" busy={busy} onClick={() => act((a) => a.deleteAccount())}>{t.remove.confirm}</Button>
          : <Button key="first" variant="secondary" onClick={() => setSure(true)}>{t.remove.first}</Button>}
        <Button onClick={onClose}>{t.remove.keep}</Button>
      </div>
    </Sheet>
  );
}
