// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@/components/ui/link";
import { Sheet } from "@/components/ui/sheet";
import { ACCOUNTS_ENABLED } from "@/lib/auth/provider";
import { RESERVED } from "@/lib/site";

const t = es.site;
const primary = "braided inline-flex min-h-[56px] items-center justify-center rounded-card bg-accent px-32 text-body text-accent-contrast active:opacity-80";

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
  const [asking, setAsking] = useState(false);
  if (!ACCOUNTS_ENABLED || signedIn) return null;
  return (
    <>
      {/* Sigue siendo un enlace: abrirlo en otra pestaña o sin JavaScript va directo a la pantalla. */}
      <Link href="/app/sign-in" className={`${className} ${signedIn === undefined ? "invisible" : ""}`} onClick={(e) => { if (RESERVED || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setAsking(true); }}>{es.account.signIn}</Link>
      {asking && (
        <Sheet title={t.gate.title} onClose={() => setAsking(false)}>
          <p className="text-body text-text-muted">{t.gate.body}</p>
          <Link href="/app" className={primary}>{t.start}</Link>
          <Link href="/app/sign-in" className="inline-flex min-h-touch items-center justify-center text-label text-accent">{es.account.signIn}</Link>
        </Sheet>
      )}
    </>
  );
}

export function StartLink({ className = "" }: { className?: string }) {
  const signedIn = useSignedIn();
  const [href, text] = signedIn ? ["/app", t.nav.open] as const : RESERVED ? ["/app/sign-in", es.account.signIn] as const : ["/app", t.start] as const;
  return <Link href={href} className={`${primary} ${className}`}>{text}</Link>;
}

/** El sitio reservado se abre completo a quien ya entró. Hasta saberlo no se ve nada, para que el aviso no parpadee. */
export function ReservedGate({ notice, children }: { notice: ReactNode; children: ReactNode }) {
  const signedIn = useSignedIn();
  useEffect(() => {
    // La sección de un enlace como /#how aparece después de que el navegador la buscó.
    if (signedIn && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [signedIn]);
  return signedIn ? children : <div className={signedIn === undefined ? "invisible" : ""}>{notice}</div>;
}

/** Los enlaces al resto del sitio: en modo reservado solo le sirven a quien ya entró. */
export function SiteLinks({ children }: { children: ReactNode }) {
  return useSignedIn() || !RESERVED ? children : null;
}

export function InviteNote({ className }: { className: string }) {
  return useSignedIn() ? null : <p className={className}>{t.invite}</p>;
}
