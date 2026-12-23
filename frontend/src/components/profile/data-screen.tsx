// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import { dismissRejected, retryRejected } from "@matias/local-db";
import { useEffect, useState } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ACCOUNTS_ENABLED } from "@/lib/auth/provider";
import { compare, loadLocalData, type Comparison, type RejectedItem } from "@/lib/data-check";
import { getDb, useLive } from "@/lib/db";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { formatDate, localDate } from "@/lib/workout-text";

const t = es.dataCheck;
type Counts = Record<string, number> | "failed" | undefined;

const accountCounts = async (): Promise<Counts> => {
  try { return await (await import("@/lib/auth/own-account")).accountCounts(); } catch { return "failed"; }
};

/** Si la cuenta y el dispositivo tienen lo mismo, y qué hacer con lo que no se guardó (REQ-DATA). */
export function DataScreen() {
  const { account } = useSyncState();
  const local = useLive(loadLocalData, []);
  return (
    <div className="flex flex-col gap-24">
      <BackLink href="/app/profile#data" name={es.profile.title} />
      <header className="flex flex-col gap-4"><h1 className="text-title-1">{t.title}</h1><p className="text-text-muted">{t.intro}</p></header>
      {(!ACCOUNTS_ENABLED || account === null) && <p>{t.needsAccount}</p>}
      {account && local && (
        <div className="grid items-start gap-24 expanded:grid-cols-2">
          <CountsPanel here={local.counts} pending={local.pending} />
          <RejectedPanel items={local.rejected} />
        </div>
      )}
    </div>
  );
}

function CountsPanel({ here, pending }: { here: Parameters<typeof compare>[0]; pending: number }) {
  const [counts, setCounts] = useState<Counts>();
  const [busy, run] = useBusy();
  const load = () => accountCounts().then(setCounts);
  // Una sola consulta al abrir: comparar cuesta una lectura en el servidor.
  useEffect(() => { void accountCounts().then(setCounts); }, []);
  const rows = counts && counts !== "failed" ? compare(here, counts) : [];
  const same = rows.every((r) => r.here === r.account);
  const title = counts === undefined ? t.checking : counts === "failed" ? t.unknown : same ? t.same : t.differs;
  return (
    <Panel about={t.title} title={title}>
      <div className="flex flex-col gap-16" aria-live="polite">
        {counts === "failed" && <p className="text-text-muted">{t.offline}</p>}
        {pending > 0 && <p className="text-text-muted">{interpolate(t.pending, { n: pending })}</p>}
        {rows.length > 0 && <Table rows={rows} />}
        <div className="flex flex-wrap gap-12">
          <Button variant="secondary" busy={busy} onClick={() => void run(load)}>{t.again}</Button>
          {rows.length > 0 && !same && <Button busy={busy} onClick={() => void run(async () => { await (await import("@/lib/auth/start")).pullEverything(); await load(); })}>{t.refetch}</Button>}
        </div>
        {rows.length > 0 && !same && <p className="text-label font-normal text-text-muted">{t.refetchHelp}</p>}
      </div>
    </Panel>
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
function RejectedPanel({ items }: { items: RejectedItem[] }) {
  return (
    <Panel about={r.title} title={items.length > 0 ? r.title : r.none}>
      <p className="text-text-muted">{items.length > 0 ? r.body : r.noneBody}</p>
      {items.length > 0 && <ul className="-mb-12 flex flex-col">{items.map((item) => <Rejected key={item.opId} item={item} />)}</ul>}
    </Panel>
  );
}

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
