// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { Eye } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlash } from "@phosphor-icons/react/dist/ssr/EyeSlash";
import { useId, useState, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import type { AuthErrorCode } from "@/lib/auth/provider";

const t = es.account;
const inputClass = "min-h-[52px] w-full rounded-field border border-border bg-surface px-16 transition-colors duration-[120ms] hover:border-text-muted focus:border-accent";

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

type FieldProps = { name: string; label: string; type?: string; autoComplete: string; hint?: string; minLength?: number; inputMode?: "numeric"; autoFocus?: boolean; defaultValue?: string; maxLength?: number; pattern?: string; required?: boolean; min?: string; max?: string };
export function Field({ label, hint, type = "text", ...input }: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  return (
    <div className="flex flex-col gap-4">
      <label htmlFor={id} className="text-label text-text-muted">{label}</label>
      <div className="relative flex">
        <input id={id} type={secret && shown ? "text" : type} required aria-describedby={hint && `${id}-hint`} {...(secret && { autoCapitalize: "none", spellCheck: false })} className={`${inputClass} ${secret ? "pr-48" : ""}`} {...input} />
        {secret && <IconButton label={shown ? t.hidePassword : t.showPassword} className="absolute! inset-y-0 right-0 h-full! text-text-muted!" onClick={() => setShown(!shown)}>{shown ? <EyeSlash size={20} aria-hidden /> : <Eye size={20} aria-hidden />}</IconButton>}
      </div>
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
        onChange={(e) => onChange(e.target.value.trim())} className={inputClass}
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
