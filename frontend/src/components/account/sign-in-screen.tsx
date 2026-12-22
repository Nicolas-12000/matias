// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { Matias } from "@/components/ui/matias";
import { panelClass } from "@/components/ui/panel";
import { readAccount } from "@/lib/auth/account";
import { acceptPolicy, loadMe, provider, type Me } from "@/lib/auth/client";
import { ACCOUNTS_ENABLED, AuthError, type AuthErrorCode, type Tokens } from "@/lib/auth/provider";
import { enter, moveDemoData, openApp } from "@/lib/auth/start";
import { useBusy } from "@/lib/use-busy";

const t = es.account;
type Step =
  | { at: "credentials"; notice?: string }
  | { at: "firstPassword"; session: string }
  | { at: "recover" }
  | { at: "code" }
  | { at: "consent"; tokens: Tokens; me: Me; version: string }
  | { at: "move" };

/** Único camino de entrada: no hay registro en ninguna URL (REQ-SIGNIN-1). */
export function SignInScreen() {
  const [step, setStep] = useState<Step>({ at: "credentials" });
  const [email, setEmail] = useState("");
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [busy, run] = useBusy();

  useEffect(() => {
    void readAccount().then((account) => {
      if (account?.refreshToken) openApp();
      else if (account) setEmail(account.email);
    });
  }, []);

  const go = (next: Step) => { setError(null); setStep(next); };
  /** Toda acción pasa por aquí: bloquea el botón y traduce el error sin mostrar nunca el del proveedor. */
  const act = (action: () => Promise<void>) => void run(async () => {
    setError(null);
    try {
      await action();
    } catch (cause) {
      const code = cause instanceof AuthError ? cause.code : "UNKNOWN";
      setError(code);
      if (code === "SESSION_EXPIRED") setStep({ at: "credentials" });
    }
  });

  const finish = async (tokens: Tokens, me: Me) => {
    if (await enter(tokens, me, email)) go({ at: "move" });
    else openApp();
  };
  const withTokens = async (tokens: Tokens) => {
    const me = await loadMe(tokens);
    const version = me.consent.requiredVersion;
    if (version && !me.consent.accepted) go({ at: "consent", tokens, me, version });
    else await finish(tokens, me);
  };

  if (!ACCOUNTS_ENABLED) {
    return (
      <Layout title={t.unavailable.title} body={t.unavailable.body}>
        <Link href="/app" className="braided inline-flex min-h-[56px] items-center justify-center rounded-card bg-accent px-16 text-accent-contrast">{t.unavailable.action}</Link>
      </Layout>
    );
  }
  const text = t.steps[step.at];
  const form = { busy, error, submit: text.submit };
  return (
    <Layout title={text.title} body={interpolate(text.body, { email })}>
      {step.at === "credentials" && (
        <>
          {step.notice && <p role="status">{step.notice}</p>}
          <Form
            {...form} key="credentials"
            onSubmit={(data) => act(async () => {
              const result = await provider.signIn(email, data.password!);
              if (result.kind === "newPassword") go({ at: "firstPassword", session: result.session });
              else await withTokens(result.tokens);
            })}
          >
            <EmailField value={email} onChange={setEmail} />
            <Field name="password" label={t.fields.password} type="password" autoComplete="current-password" />
          </Form>
          <Button variant="ghost" onClick={() => go({ at: "recover" })}>{t.forgot}</Button>
          <p className="text-center text-label font-normal text-text-muted">{t.byInvitation}</p>
        </>
      )}
      {step.at === "firstPassword" && (
        <Form {...form} key="first" onSubmit={(data) => act(async () => withTokens(await provider.setFirstPassword(email, data.newPassword!, step.session)))}>
          <NewPassword email={email} autoFocus />
        </Form>
      )}
      {step.at === "recover" && (
        <>
          <Form {...form} key="recover" onSubmit={() => act(async () => { await provider.requestRecovery(email); go({ at: "code" }); })}>
            <EmailField value={email} onChange={setEmail} />
          </Form>
          <Button variant="ghost" onClick={() => go({ at: "credentials" })}>{t.backToSignIn}</Button>
        </>
      )}
      {step.at === "code" && (
        <>
          <Form
            {...form} key="code"
            onSubmit={(data) => act(async () => { await provider.recover(email, data.code!.trim(), data.newPassword!); go({ at: "credentials", notice: t.recovered }); })}
          >
            <Field name="code" label={t.fields.code} autoComplete="one-time-code" inputMode="numeric" autoFocus />
            <NewPassword email={email} />
          </Form>
          <Button variant="ghost" onClick={() => go({ at: "recover" })}>{t.newCode}</Button>
        </>
      )}
      {step.at === "consent" && (
        <Form {...form} key="consent" onSubmit={() => act(async () => { await acceptPolicy(step.tokens, step.version); await finish(step.tokens, step.me); })}>
          <ul className="flex list-disc flex-col gap-8 pl-24">{t.policy.map((line) => <li key={line}>{line}</li>)}</ul>
          <label className="flex min-h-touch items-center gap-12"><input type="checkbox" required className="size-24 shrink-0 accent-accent" />{t.accept}</label>
        </Form>
      )}
      {step.at === "move" && (
        <>
          <Form {...form} key="move" onSubmit={() => act(async () => { await moveDemoData(); openApp(); })} />
          <Button variant="ghost" onClick={openApp}>{t.keepApart}</Button>
        </>
      )}
    </Layout>
  );
}

const Layout = ({ title, body, children }: { title: string; body: string; children: ReactNode }) => (
  <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center gap-24">
    <header className="flex flex-col gap-12">
      <Matias size={96} />
      <h1 className="text-title-1">{title}</h1>
      <p className="text-text-muted">{body}</p>
    </header>
    <div className={`${panelClass} flex flex-col gap-16`}>{children}</div>
  </div>
);

type FormProps = { busy: boolean; error: AuthErrorCode | null; submit: string; onSubmit: (data: Record<string, string>) => void; children?: ReactNode };
function Form({ busy, error, submit, onSubmit, children }: FormProps) {
  return (
    <form
      className="flex flex-col gap-16"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onSubmit(Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])));
      }}
    >
      {children}
      {error && <p role="alert" className="text-label font-normal text-danger">{t.errors[error]}</p>}
      <Button type="submit" busy={busy} className="min-h-[56px] text-body!">{submit}</Button>
    </form>
  );
}

type FieldProps = { name: string; label: string; type?: string; autoComplete: string; hint?: string; minLength?: number; inputMode?: "numeric"; autoFocus?: boolean };
function Field({ label, hint, type = "text", ...input }: FieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      <label htmlFor={id} className="text-label text-text-muted">{label}</label>
      <input id={id} type={type} required aria-describedby={hint && `${id}-hint`} className="min-h-touch rounded-field border border-border bg-surface px-12" {...input} />
      {hint && <p id={`${id}-hint`} className="text-label font-normal text-text-muted">{hint}</p>}
    </div>
  );
}

function EmailField({ value, onChange }: { value: string; onChange: (email: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      <label htmlFor={id} className="text-label text-text-muted">{t.fields.email}</label>
      <input
        id={id} type="email" name="email" required autoComplete="username" autoCapitalize="none" spellCheck={false} value={value}
        onChange={(e) => onChange(e.target.value.trim())} className="min-h-touch rounded-field border border-border bg-surface px-12"
      />
    </div>
  );
}

/** El correo va oculto para que el gestor de contraseñas guarde la nueva en la cuenta correcta. */
const NewPassword = ({ email, autoFocus = false }: { email: string; autoFocus?: boolean }) => (
  <>
    <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
    <Field name="newPassword" label={t.fields.newPassword} type="password" autoComplete="new-password" hint={t.passwordHint} minLength={8} autoFocus={autoFocus} />
  </>
);
