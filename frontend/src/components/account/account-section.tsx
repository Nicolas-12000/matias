// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useSyncState, type SyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";

const t = es.account;

export function syncText({ status, pending }: SyncState): string {
  if (status === "auth" || status === "update" || status === "error") return t.sync[status];
  if (pending === 0) return status === "syncing" ? t.sync.syncing : t.sync.idle;
  return pending === 1 ? t.sync.pendingOne : interpolate(t.sync.pending, { n: pending });
}

/** Carga el código de la cuenta solo al tocar un botón que lo necesita. */
const auth = () => import("@/lib/auth/start");

export function SignOutSheet({ onClose }: { onClose: () => void }) {
  const state = useSyncState();
  const [syncing, runSync] = useBusy();
  const [leaving, runLeave] = useBusy();
  const pending = state.pending > 0;
  return (
    <Sheet title={t.signOut.title} onClose={onClose}>
      <p>{pending ? interpolate(t.signOut.pending, { n: state.pending }) : t.signOut.body}</p>
      {pending && <p role="status" className="text-label font-normal text-text-muted">{syncText(state)}</p>}
      <div className="flex flex-col gap-8">
        {pending && <Button busy={syncing} onClick={() => void runSync(async () => (await auth()).syncNow())}>{t.signOut.syncFirst}</Button>}
        <Button variant={pending ? "danger" : "primary"} busy={leaving} onClick={() => void runLeave(async () => (await auth()).signOut())}>
          {pending ? t.signOut.lose : t.signOut.action}
        </Button>
        <Button variant="ghost" onClick={onClose}>{es.app.cancel}</Button>
      </div>
    </Sheet>
  );
}
