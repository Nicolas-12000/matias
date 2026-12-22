// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import type { BodyPhase } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { Link } from "@/components/ui/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { SignOutSheet, syncText } from "@/components/account/account-section";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { Panel } from "@/components/ui/panel";
import { ACCOUNTS_ENABLED } from "@/lib/auth/provider";
import { getDb, useLive } from "@/lib/db";
import { endPeriod, exportData, loadProfile, setPhase, type Period, type PeriodKind } from "@/lib/profile-data";
import { useSyncState } from "@/lib/sync-state";
import { readTheme, saveTheme, subscribeTheme, type Theme } from "@/lib/theme";
import { useBusy } from "@/lib/use-busy";
import { formatDate, localDate } from "@/lib/workout-text";
import { EraseSheet, GoalSheet, PeriodSheet } from "./profile-sheets";

const t = es.profile;
type PhaseChoice = keyof typeof t.phase.options;
const PHASES = (Object.keys(t.phase.options) as PhaseChoice[]).map((value) => ({ value, label: t.phase.options[value] }));
const THEMES = (Object.keys(t.theme.options) as Theme[]).map((value) => ({ value, label: t.theme.options[value] }));
type OpenSheet = "goal" | "erase" | "signOut" | PeriodKind | null;

async function download() {
  const blob = new Blob([JSON.stringify(await exportData(await getDb()), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: `matias-${localDate()}.json` });
  link.click();
  URL.revokeObjectURL(url);
}

export function ProfileScreen() {
  const today = localDate();
  const profile = useLive((db) => loadProfile(db, today), [today]);
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => null);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const sync = useSyncState();
  const [exporting, runExport] = useBusy();
  const heading = <h1 className="text-title-1">{t.title}</h1>;
  if (!profile) return heading;
  const phase: PhaseChoice = profile.phase?.phase ?? "NONE";
  const setPhaseChoice = (next: PhaseChoice) => void getDb().then((db) => setPhase(db, next === "NONE" ? null : (next as BodyPhase), today));
  const close = () => setSheet(null);

  return (
    <div className="flex flex-col gap-32">
      {heading}
      <div className="grid items-start gap-24 expanded:grid-cols-2">
        <Group title={t.training}>
          <div className="flex flex-col gap-12 pb-24">
            <h3 id="phase">{t.phase.title}</h3>
            <div className="@container"><Segmented label={t.phase.title} options={PHASES} value={phase} onChange={setPhaseChoice} pairs /></div>
            <p className="text-label font-normal text-text-muted">{t.phase.help[phase]}</p>
          </div>
          <Row title={t.goal.title} detail={profile.goalKg === null ? t.goal.none : `${formatNumber(profile.goalKg)} ${es.app.units.KG}`}>
            <Button variant="ghost" className="-mr-16" onClick={() => setSheet("goal")}>{profile.goalKg === null ? t.goal.set : t.goal.edit}</Button>
          </Row>
          <PeriodRow kind="deloadPeriod" period={profile.deload} today={today} onEdit={setSheet} />
          <PeriodRow kind="pausePeriod" period={profile.pause} today={today} onEdit={setSheet} />
          <LinkRow href="/app/gym" title={t.gym.title} detail={t.gym.detail} />
        </Group>
        <div className="flex flex-col gap-24">
          <Group title={t.app}>
            <div className="flex flex-col gap-12 pb-24">
              <h3>{t.theme.title}</h3>
              <Segmented label={t.theme.title} options={THEMES} value={theme} onChange={saveTheme} />
            </div>
            <LinkRow href="/about" title={t.about} />
          </Group>
          <div id="data" className="scroll-mt-32"><Group title={t.data}>
            <p className="pb-16 text-text-muted">{sync.account ? es.account.dataDetail : es.app.localOnlyDetail}</p>
            {sync.account && <Row title={sync.account.displayName ?? sync.account.email} detail={syncText(sync)}><Button variant="ghost" className="-mr-16" onClick={() => setSheet("signOut")}>{es.account.signOut.action}</Button></Row>}
            {ACCOUNTS_ENABLED && sync.account === null && <LinkRow href="/app/sign-in" title={es.account.signIn} detail={es.account.signInDetail} />}
            <Row title={t.export.title} detail={t.export.detail}><Button variant="secondary" busy={exporting} onClick={() => void runExport(download)}>{t.export.action}</Button></Row>
            {/* Con cuenta, borrar solo aquí no borra nada: los datos vuelven en la siguiente sincronización. */}
            {!sync.account && <Row title={t.erase.title} detail={t.erase.detail}><Button variant="danger" className="-mr-16" aria-label={t.erase.title} onClick={() => setSheet("erase")}>{t.erase.action}</Button></Row>}
          </Group></div>
        </div>
      </div>
      {sheet === "goal" && <GoalSheet goalKg={profile.goalKg} onClose={close} />}
      {sheet === "signOut" && <SignOutSheet onClose={close} />}
      {sheet === "erase" && <EraseSheet onClose={close} />}
      {(sheet === "deloadPeriod" || sheet === "pausePeriod") && <PeriodSheet kind={sheet} period={sheet === "deloadPeriod" ? profile.deload : profile.pause} today={today} onClose={close} />}
    </div>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <Panel about={title} title={title}><div className="-mb-12 flex flex-col">{children}</div></Panel>
);

const rowClass = "flex min-h-64 items-center justify-between gap-16 border-t border-border py-12";
const RowText = ({ title, detail }: { title: string; detail?: string }) => (
  <span className="flex min-w-0 flex-col"><span>{title}</span>{detail && <span className="text-label font-normal text-text-muted">{detail}</span>}</span>
);
const Row = ({ title, detail, children }: { title: string; detail: string; children: ReactNode }) => (
  <div className={rowClass}><RowText title={title} detail={detail} /><div className="flex shrink-0">{children}</div></div>
);
const LinkRow = ({ href, title, detail }: { href: string; title: string; detail?: string }) => (
  <Link href={href} className={`group ${rowClass}`}><RowText title={title} detail={detail} /><CaretRight size={16} className="shrink-0 text-text-muted transition-[translate,color] group-hover:translate-x-4 group-hover:text-text" aria-hidden /></Link>
);

function PeriodRow({ kind, period, today, onEdit }: { kind: PeriodKind; period: Period | null; today: string; onEdit: (kind: PeriodKind) => void }) {
  const text = kind === "deloadPeriod" ? t.deload : t.pause;
  const [busy, run] = useBusy();
  const detail = period ? interpolate(t.period.span, { from: formatDate(period.startsOn), to: formatDate(period.endsOn) }) : text.none;
  return (
    <Row title={text.title} detail={detail}>
      {period && <Button variant="ghost" busy={busy} aria-label={`${text.end}: ${text.title}`} onClick={() => void run(async () => endPeriod(await getDb(), kind, period, today))}>{text.end}</Button>}
      <Button variant="ghost" className="-mr-16" aria-label={`${period ? text.edit : text.start}: ${text.title}`} onClick={() => onEdit(kind)}>{period ? text.edit : text.start}</Button>
    </Row>
  );
}
