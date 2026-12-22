// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { AuthErrorCode } from "@/lib/auth/provider";

const t = es.account;

type FormProps = { busy: boolean; error: AuthErrorCode | null; submit: string; /** En vez del texto general del error. */ message?: string; onSubmit: (data: Record<string, string>) => void; children?: ReactNode };
export function Form({ busy, error, submit, message, onSubmit, children }: FormProps) {
  return (
    <form
      className="flex flex-col gap-16"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onSubmit(Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])));
      }}
    >
      {children}
      {error && <p role="alert" className="text-label font-normal text-danger">{message ?? t.errors[error]}</p>}
      <Button type="submit" busy={busy} className="min-h-[56px] text-body!">{submit}</Button>
    </form>
  );
}

type FieldProps = { name: string; label: string; type?: string; autoComplete: string; hint?: string; minLength?: number; inputMode?: "numeric"; autoFocus?: boolean; defaultValue?: string; maxLength?: number; pattern?: string };
export function Field({ label, hint, type = "text", ...input }: FieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      <label htmlFor={id} className="text-label text-text-muted">{label}</label>
      <input id={id} type={type} required aria-describedby={hint && `${id}-hint`} className="min-h-touch rounded-field border border-border bg-surface px-12" {...input} />
      {hint && <p id={`${id}-hint`} className="text-label font-normal text-text-muted">{hint}</p>}
    </div>
  );
}

export function EmailField({ value, onChange, label = t.fields.email }: { value: string; label?: string; onChange: (email: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      <label htmlFor={id} className="text-label text-text-muted">{label}</label>
      <input
        id={id} type="email" name="email" required autoComplete="username" autoCapitalize="none" spellCheck={false} value={value}
        onChange={(e) => onChange(e.target.value.trim())} className="min-h-touch rounded-field border border-border bg-surface px-12"
      />
    </div>
  );
}

/** El correo va oculto para que el gestor de contraseñas guarde la nueva en la cuenta correcta. */
export const NewPassword = ({ email, autoFocus = false }: { email: string; autoFocus?: boolean }) => (
  <>
    <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
    <Field name="newPassword" label={t.fields.newPassword} type="password" autoComplete="new-password" hint={t.passwordHint} minLength={8} autoFocus={autoFocus} />
  </>
);
