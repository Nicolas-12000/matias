// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useEffect, useState } from "react";
import { Link } from "@/components/ui/link";
import { ACCOUNTS_ENABLED } from "@/lib/auth/provider";
import { RESERVED } from "@/lib/site";

const t = es.site;

/** Quien nunca entró no descarga el código de la base local: el sitio público no trae la app (REQ-SIGNIN-4). */
async function hasSession() {
  if (!(await indexedDB.databases()).some(({ name }) => name === "matias-account")) return false;
  const { readAccount } = await import("@/lib/auth/account");
  return Boolean((await readAccount())?.refreshToken);
}

/** Si este dispositivo tiene la sesión abierta. Sin definir: todavía no se sabe. */
function useSignedIn() {
  const [signedIn, setSignedIn] = useState<boolean | undefined>(ACCOUNTS_ENABLED ? undefined : false);
  useEffect(() => {
    if (ACCOUNTS_ENABLED) void hasSession().then(setSignedIn, () => setSignedIn(false));
  }, []);
  return signedIn;
}

/** Con la sesión abierta sobra: queda solo el botón de la app. Mientras no se sabe, ocupa su lugar sin verse para que no parpadee. */
export function SignInLink({ className }: { className: string }) {
  const signedIn = useSignedIn();
  if (!ACCOUNTS_ENABLED || signedIn) return null;
  return <Link href="/app/sign-in" className={`${className} ${signedIn === undefined ? "invisible" : ""}`}>{es.account.signIn}</Link>;
}

export function StartLink({ className = "" }: { className?: string }) {
  const signedIn = useSignedIn();
  const [href, text] = signedIn ? ["/app", t.nav.open] as const : RESERVED ? ["/app/sign-in", es.account.signIn] as const : ["/app", t.start] as const;
  return <Link href={href} className={`braided inline-flex min-h-[56px] items-center justify-center rounded-card bg-accent px-32 text-body text-accent-contrast active:opacity-80 ${className}`}>{text}</Link>;
}

export function InviteNote({ className }: { className: string }) {
  return useSignedIn() ? null : <p className={className}>{t.invite}</p>;
}
