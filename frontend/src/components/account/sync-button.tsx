// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ArrowsClockwise } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { es } from "@matias/i18n";
import { Link } from "@/components/ui/link";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { syncText } from "./account-section";

const t = es.account.sync;

/** El estado de la sincronización y su plan B: un toque la intenta ya (REQ-SIGNIN-13). */
export function SyncButton({ className = "" }: { className?: string }) {
  const sync = useSyncState();
  const [busy, run] = useBusy();
  if (!sync.account) return null;
  const { status, pending } = sync;
  const calm = status === "idle" && pending === 0;
  const Icon = calm ? CheckCircle : ArrowsClockwise;
  const content = (
    <>
      <Icon size={24} weight="light" className={`shrink-0 ${calm ? "text-text-muted" : ""} ${status === "syncing" ? "motion-safe:animate-spin" : ""}`} aria-hidden />
      <span className="flex min-w-0 flex-col" aria-live="polite"><span>{syncText(sync)}</span><span className="text-caption text-text-muted">{t.hint[status === "idle" && pending > 0 ? "pending" : status]}</span></span>
    </>
  );
  if (status === "auth") return <Link href="/app/sign-in" className={className}>{content}</Link>;
  const act = async () => {
    if (status === "update") location.reload();
    else await (await import("@/lib/auth/start")).syncByHand();
  };
  return <button type="button" aria-disabled={busy || undefined} onClick={() => void run(act)} className={className}>{content}</button>;
}
