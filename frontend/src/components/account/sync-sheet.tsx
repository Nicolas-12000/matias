// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import { dismissRejected, retryRejected } from "@matias/local-db";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { compare, loadLocalData, type Comparison, type RejectedItem } from "@/lib/data-check";
import { getDb, useLive } from "@/lib/db";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { formatDate, localDate } from "@/lib/workout-text";
import { syncText } from "./account-section";

const t = es.dataCheck;
type Counts = Record<string, number> | "failed";
const start = () => import("@/lib/auth/start");
const accountCounts = async (): Promise<Counts> => {
  try { return await (await import("@/lib/auth/own-account")).accountCounts(); } catch { return "failed"; }
};
// Primero se sincroniza: así una diferencia que se arregla sola no se muestra.
const syncAndCount = async (): Promise<Counts> => { await (await start()).syncByHand(); return accountCounts(); };

/** Sincroniza al abrirse y muestra si la cuenta y el dispositivo tienen lo mismo (REQ-SIGNIN-13, REQ-DATA). */
export function SyncSheet({ onClose }: { onClose: () => void }) {
  const sync = useSyncState();
  const local = useLive(loadLocalData, []);
  const [counts, setCounts] = useState<Counts>();
  const [busy, run] = useBusy();
  useEffect(() => { void syncAndCount().then(setCounts); }, []);
  const again = (work: () => Promise<Counts>) => void run(async () => { setCounts(undefined); setCounts(await work()); });
  const rows = local && counts && counts !== "failed" ? compare(local.counts, counts) : [];
  const same = rows.every((row) => row.here === row.account);
  const checking = counts === undefined || !local;
  return (
    <Sheet title={t.title} onClose={onClose}>
      {/* «Todo sincronizado» junto a una diferencia se contradice: ahí manda la diferencia. */}
      <p role="status" className={same || sync.pending > 0 || sync.status !== "idle" ? "" : "hidden"}>{syncText(sync)}</p>
      {local && local.rejected.length > 0 && <RejectedList items={local.rejected} />}
      <section aria-label={t.compared} className="flex flex-col gap-12">
        <h3 aria-live="polite">{checking ? t.checking : counts === "failed" ? t.unknown : same ? t.same : t.differs}</h3>
        {counts === "failed" && <p className="text-text-muted">{t.offline}</p>}
        {rows.length > 0 && !same && sync.pending > 0 && <p className="text-text-muted">{interpolate(t.pending, { n: sync.pending })}</p>}
        {rows.length > 0 && <Table rows={rows} />}
        {rows.length > 0 && !same && <p className="text-label font-normal text-text-muted">{t.refetchHelp}</p>}
      </section>
      <div className="flex flex-wrap gap-12">
        <Button variant={same ? "primary" : "secondary"} busy={busy || checking} onClick={() => again(syncAndCount)}>{t.again}</Button>
        {rows.length > 0 && !same && <Button busy={busy} onClick={() => again(async () => { await (await start()).pullEverything(); return accountCounts(); })}>{t.refetch}</Button>}
      </div>
    </Sheet>
  );
}

const Table = ({ rows }: { rows: Comparison[] }) => (
  <table className="w-full tabular-nums">
    <thead>
      <tr className="text-label text-text-muted">
        <th scope="col" className="pb-8 text-left font-normal">{t.columns.kind}</th>
        <th scope="col" className="pb-8 pl-16 text-right font-normal">{t.columns.here}</th>
        <th scope="col" className="pb-8 pl-16 text-right font-normal">{t.columns.account}</th>
      </tr>
    </thead>
    <tbody>
      {rows.map(({ kind, here, account }) => (
        <tr key={kind} className={`border-t border-border ${here === account ? "" : "font-semibold"}`}>
          <th scope="row" className="py-12 text-left font-[inherit]">{t.kinds[kind]}</th>
          <td className="py-12 pl-16 text-right">{formatNumber(here)}</td>
          <td className="py-12 pl-16 text-right">{formatNumber(account)}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const r = t.rejected;
const RejectedList = ({ items }: { items: RejectedItem[] }) => (
  <section aria-label={r.title} className="flex flex-col gap-8">
    <h3>{r.title}</h3>
    <p className="text-text-muted">{r.body}</p>
    <ul className="flex flex-col">{items.map((item) => <Rejected key={item.opId} item={item} />)}</ul>
  </section>
);

function Rejected({ item }: { item: RejectedItem }) {
  const [busy, run] = useBusy();
  const what = item.action === "DELETE" ? interpolate(r.deleted, { what: item.what }) : item.what;
  const date = formatDate(localDate(new Date(item.at)));
  return (
    <li className="flex flex-col gap-8 border-t border-border py-12">
      <div className="flex flex-col gap-4">
        <span>{what}</span>
        <span className="text-label font-normal">{r.reasons[item.code as keyof typeof r.reasons] ?? r.other}</span>
        <span className="text-label font-normal text-text-muted">{item.errorId ? interpolate(r.on, { date, id: item.errorId }) : date}</span>
      </div>
      <div className="-ml-16 flex flex-wrap">
        {/* Lo que guardó una versión anterior no dice qué registro era: no hay qué reenviar. */}
        {item.entity && <Button variant="ghost" busy={busy} aria-label={interpolate(r.retryOne, { what })} onClick={() => void run(async () => retryRejected(await getDb(), item.opId))}>{r.retry}</Button>}
        <Button variant="ghost" busy={busy} aria-label={interpolate(r.removeOne, { what })} onClick={() => void run(async () => dismissRejected(await getDb(), item.opId))}>{r.remove}</Button>
      </div>
    </li>
  );
}
