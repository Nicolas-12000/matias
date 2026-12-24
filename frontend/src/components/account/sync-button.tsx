// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ArrowsClockwise } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { es } from "@matias/i18n";
import { useState } from "react";
import { Link } from "@/components/ui/link";
import { useSyncState } from "@/lib/sync-state";
import { syncText } from "./account-section";
import { SyncSheet } from "./sync-sheet";

const t = es.account.sync;

/** El estado de la sincronización y su plan B: un toque la intenta ya y abre el detalle (REQ-SIGNIN-13). */
export function SyncButton({ className = "", compact = false, titled = false }: { className?: string; /** Una sola línea, para la barra de tablet. */ compact?: boolean; /** Con nombre propio, para la lista de Perfil. */ titled?: boolean }) {
  const sync = useSyncState();
  const [open, setOpen] = useState(false);
  if (!sync.account) return null;
  const { status, pending } = sync;
  const calm = status === "idle" && pending === 0;
  const Icon = calm ? CheckCircle : ArrowsClockwise;
  const content = compact ? (
    <>
      <Icon size={20} weight="light" className={`shrink-0 ${status === "syncing" ? "motion-safe:animate-spin" : ""}`} aria-hidden />
      <span className="truncate max-[720px]:sr-only" aria-live="polite">{status === "idle" ? syncText(sync) : t.brief[status]}</span>
    </>
  ) : (
    <>
      <Icon size={24} weight="light" className={`shrink-0 ${calm ? "text-text-muted" : ""} ${status === "syncing" ? "motion-safe:animate-spin" : ""}`} aria-hidden />
      <span className="flex min-w-0 flex-col" aria-live="polite"><span>{titled ? t.action : syncText(sync)}</span><span className={`text-text-muted ${titled ? "text-label font-normal" : "text-caption"}`}>{titled && `${syncText(sync)}. `}{t.hint[status === "idle" && pending > 0 ? "pending" : status]}</span></span>
    </>
  );
  if (status === "auth") return <Link href="/app/sign-in" className={className}>{content}</Link>;
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => (status === "update" ? location.reload() : setOpen(true))} className={className}>{content}</button>
      {open && <SyncSheet onClose={() => setOpen(false)} />}
    </>
  );
}
