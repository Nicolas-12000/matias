// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { useEffect } from "react";
import { Link } from "@/components/ui/link";
import { getDb, useLive } from "@/lib/db";
import { lastChange } from "@/lib/last-change";
import { useSyncState } from "@/lib/sync-state";
import { formatDate, localDate } from "@/lib/workout-text";

const t = es.coaching;

/** Quién tocó la rutina por última vez, si alguna vez la cambió un entrenador (REQ-COACH-13). */
export function LastChange() {
  const { account } = useSyncState();
  const change = useLive(lastChange, []);
  useEffect(() => {
    // Sin conexión queda lo último que se supo.
    if (account) void Promise.all([import("@/lib/auth/coaching"), getDb()]).then(([a, db]) => a.refreshCoachChange(db)).catch(() => undefined);
  }, [account]);
  if (!account || !change) return null;
  return (
    <p className="-mt-16 text-label font-normal text-text-muted">
      <Link href="/app/coaches" className="inline-flex min-h-touch items-center underline underline-offset-4">
        {interpolate(t.lastChange, { name: change.own ? t.you : (change.name ?? t.noName), date: formatDate(localDate(new Date(change.at))) })}
      </Link>
    </p>
  );
}
