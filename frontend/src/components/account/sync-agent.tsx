// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Link } from "@/components/ui/link";
import { readAccount } from "@/lib/auth/account";
import { ACCOUNTS_ENABLED } from "@/lib/auth/provider";
import { setSyncState, useSyncState } from "@/lib/sync-state";

const t = es.account;

/** Sincroniza si hay cuenta. Sin ella no se descarga ni una línea del código que habla con servidores (REQ-SIGNIN-4). */
export function SyncAgent() {
  const { status } = useSyncState();
  const signingIn = usePathname().startsWith("/app/sign-in");
  useEffect(() => {
    if (signingIn) return;
    void (ACCOUNTS_ENABLED ? readAccount() : Promise.resolve(null)).then(async (account) => {
      setSyncState({ account, ...(account?.refreshToken === null && { status: "auth" }) });
      if (account?.refreshToken) await (await import("@/lib/auth/start")).startSync();
    });
  }, [signingIn]);
  if (status !== "auth" || signingIn) return null;
  return (
    <div role="status" className="mb-16 flex items-center justify-between gap-16 rounded-card border border-border bg-surface py-8 pr-4 pl-16">
      <p className="text-label font-normal">{t.expired}</p>
      <Link href="/app/sign-in" className="inline-flex min-h-touch shrink-0 items-center rounded-card px-16 text-label text-accent">{t.signIn}</Link>
    </div>
  );
}
