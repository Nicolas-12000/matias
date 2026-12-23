// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { UserPlus } from "@phosphor-icons/react/dist/ssr/UserPlus";
import { ageOn, type BodyPhase, type Sex, type TrainingLevel } from "@matias/engine";
import { asksCheckIn, readSettings, saveSettings, setAsksCheckIn, type ProfileSettings } from "@matias/local-db";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { Link } from "@/components/ui/link";
import { lazy, Suspense, useState, useSyncExternalStore, type ReactNode } from "react";
import { Heatmap } from "@/components/progress/heatmap";
import { aimText } from "@/components/progress/pace-detail";
import { LogWeightSheet } from "@/components/progress/weight-sheet";
import { Benefits } from "@/components/account/benefits";
import { SignOutSheet } from "@/components/account/account-section";
import { SyncButton } from "@/components/account/sync-button";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { Panel } from "@/components/ui/panel";
import { Sheet } from "@/components/ui/sheet";
import { ACCOUNTS_ENABLED, PUSH_KEY } from "@/lib/auth/provider";
import { localBirthDate, setLocalBirthDate } from "@/lib/age";
import { readReminder } from "@/lib/daily-reminder";
import { getDb, useLive } from "@/lib/db";
import { endPeriod, exportData, loadProfile, setPhase, type Period, type PeriodKind, type Profile } from "@/lib/profile-data";
import { loadConsistency, type Consistency } from "@/lib/progress-data";
import { useSyncState } from "@/lib/sync-state";
import { readTheme, saveTheme, subscribeTheme, type Theme } from "@/lib/theme";
import { useBusy } from "@/lib/use-busy";
import { paceOf } from "@/lib/training-level";
import { setWeighInReminder, weighInReminder } from "@/lib/weigh-in";
import { formatDate, localDate } from "@/lib/workout-text";
import { BirthDateForm, OwnAccountSheet, type AccountSheet } from "@/components/account/own-account";
import { DailyReminderSetting } from "./daily-reminder";
import { EraseSheet, GoalSheet, PeriodSheet, PaceSheet, SinceSheet } from "./profile-sheets";

const t = es.profile;
const own = es.ownAccount;
// Solo quien administra la descarga, al tocar el botón.
const InviteSheet = lazy(() => import("@/components/account/people-screen").then((m) => ({ default: m.InviteSheet })));
const LEVELS = (Object.keys(t.level.options) as TrainingLevel[]).map((value) => ({ value, label: t.level.options[value] }));
const WARMUPS = (Object.keys(t.warmups.options) as Array<ProfileSettings["warmups"]>).map((value) => ({ value, label: t.warmups.options[value] }));
const monthYear = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" });
type PhaseChoice = keyof typeof t.phase.options;
const PHASES = (Object.keys(t.phase.options) as PhaseChoice[]).map((value) => ({ value, label: t.phase.options[value] }));
const PHASES_OPEN: BodyPhase[] = ["CUT", "MAINTAIN", "BULK"];
const THEMES = (Object.keys(t.theme.options) as Theme[]).map((value) => ({ value, label: t.theme.options[value] }));
const GENDERS = (Object.keys(t.gender.options) as Array<Sex | "GENERAL">).map((value) => ({ value, label: t.gender.options[value] }));
type OpenSheet = AccountSheet | "weight" | "goal" | "pace" | "since" | "erase" | "signOut" | "invite" | "localBirth" | PeriodKind | null;

async function download(account: boolean) {
  // Con cuenta, el servidor sabe más que este dispositivo: entrenadores y sus cambios.
  const data = account ? await (await import("@/lib/auth/own-account")).exportAccount() : await exportData(await getDb());
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: `matias-${localDate()}.json` });
  link.click();
  URL.revokeObjectURL(url);
}

export function ProfileScreen() {
  const today = localDate();
  const profile = useLive(async (db) => {
    const [own, consistency, reminds, settings, reminder, asks, birthDate] = await Promise.all([loadProfile(db, today), loadConsistency(db, today), weighInReminder(db), readSettings(db), readReminder(db), asksCheckIn(db), localBirthDate(db)]);
    return { ...own, consistency, reminds, settings, pace: paceOf(settings, today), reminder, asks, birthDate };
  }, [today]);
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => null);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const sync = useSyncState();
  const [exporting, runExport] = useBusy();
  const [exportFailed, setExportFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [invited, setInvited] = useState<string | null>(null);
  const heading = <h1 className="text-title-1">{t.title}</h1>;
  // Mientras no se sabe si hay cuenta no se muestra ni una cosa ni la otra.
  if (!profile || (ACCOUNTS_ENABLED && sync.account === undefined)) return heading;
  const signedOut = ACCOUNTS_ENABLED && sync.account === null;
  const phase: PhaseChoice = profile.phase?.phase ?? "NONE";
  const setPhaseChoice = (next: PhaseChoice) => void getDb().then((db) => setPhase(db, next === "NONE" ? null : (next as BodyPhase), today));
  const change = (settings: Partial<ProfileSettings>) => void getDb().then((db) => saveSettings(db, settings));
  const { weight } = profile;
  const birthDate = sync.account ? sync.account.birthDate : profile.birthDate;
  const close = () => setSheet(null);
  const openAccount = (kind: AccountSheet) => { setSaved(false); setSheet(kind); };

  return (
    <div className="flex flex-col gap-32">
      <div className="flex flex-wrap items-center justify-between gap-16">
        {heading}
        {sync.account?.role === "ADMIN" && <Button onClick={() => { setInvited(null); setSheet("invite"); }}><UserPlus size={20} aria-hidden />{es.people.invite}</Button>}
      </div>
      {invited && <p role="status">{invited}</p>}
      {profile.consistency && profile.consistency.total > 0 && <StreakPanel consistency={profile.consistency} />}
      <div className="grid items-start gap-24 expanded:grid-cols-2">
        <div className="flex flex-col gap-24">
        <Group title={t.body}>
          <Row title={t.weight.title} detail={weight ? interpolate(t.weight.on, { kg: formatNumber(weight.weightKg), date: formatDate(weight.localDate) }) : t.weight.none}>
            <Button variant="secondary" aria-label={es.progress.body.log} onClick={() => setSheet("weight")}>{t.weight.log}</Button>
          </Row>
          <label className={rowClass}>
            <RowText title={t.weight.remind} detail={t.weight.remindDetail} />
            <input type="checkbox" className="size-24 shrink-0" checked={profile.reminds} onChange={(e) => { const on = e.target.checked; void getDb().then((db) => setWeighInReminder(db, on)); }} />
          </label>
          <Row title={t.goal.title} detail={goalText(profile)}>
            <Button variant="ghost" className="-mr-16" onClick={() => setSheet("goal")}>{profile.goalKg === null ? t.goal.set : t.goal.edit}</Button>
          </Row>
          <Row title={own.birth.title} detail={birthDate ? interpolate(own.birth.age, { age: ageOn(birthDate, today), date: formatDate(birthDate, "full") }) : own.birth.none}>
            <Button variant="ghost" className="-mr-16" aria-label={own.birth.sheet} onClick={() => (sync.account ? openAccount("birth") : setSheet("localBirth"))}>{own.birth.edit}</Button>
          </Row>
          <div className="flex flex-col gap-12 border-t border-border pt-16 pb-12">
            <h3>{t.gender.title}</h3>
            <Segmented label={t.gender.title} options={GENDERS} value={profile.pace.sex ?? "GENERAL"} onChange={(sex) => change({ sex: sex === "GENERAL" ? null : sex })} />
            <p className="text-label font-normal text-text-muted">{t.gender.help}</p>
          </div>
          <div className="flex flex-col gap-12 border-t border-border pt-16 pb-12">
            <h3 id="phase">{t.phase.title}</h3>
            <div className="@container"><Segmented label={t.phase.title} options={PHASES} value={phase} onChange={setPhaseChoice} pairs /></div>
            <p className="text-label font-normal text-text-muted">{t.phase.help[phase]}</p>
          </div>
          <Row title={t.since.title} detail={profile.settings.trainingSince ? monthYear.format(new Date(`${profile.settings.trainingSince}-15T12:00:00`)) : t.since.none}>
            <Button variant="ghost" className="-mr-16" aria-label={t.since.sheet} onClick={() => setSheet("since")}>{t.since.edit}</Button>
          </Row>
          <div className="flex flex-col gap-12 border-t border-border pt-16 pb-12">
            <h3>{t.level.title}</h3>
            <div className="@container"><Segmented label={t.level.title} options={LEVELS} value={profile.pace.level} onChange={(level) => change({ level })} pairs /></div>
            <p className="text-label font-normal text-text-muted">{profile.settings.level === null && profile.settings.trainingSince ? t.level.derived : t.level.help}</p>
          </div>
          <Row title={t.pace.title} detail={(profile.phase ? [profile.phase.phase] : PHASES_OPEN).map((p) => aimText(p, profile.pace)).join(" · ")}>
            <Button variant="ghost" className="-mr-16" aria-label={t.pace.sheet} onClick={() => setSheet("pace")}>{t.pace.edit}</Button>
          </Row>
        </Group>
        <Group title={t.training}>
          <PeriodRow kind="deloadPeriod" period={profile.deload} today={today} onEdit={setSheet} />
          <PeriodRow kind="pausePeriod" period={profile.pause} today={today} onEdit={setSheet} />
          <label className={rowClass}>
            <RowText title={t.checkIn.title} detail={t.checkIn.detail} />
            <input type="checkbox" className="size-24 shrink-0" checked={profile.asks} onChange={(e) => { const on = e.target.checked; void getDb().then((db) => setAsksCheckIn(db, on)); }} />
          </label>
          <div className="flex flex-col gap-12 border-t border-border pt-16 pb-12">
            <h3>{t.warmups.title}</h3>
            <Segmented label={t.warmups.title} options={WARMUPS} value={profile.settings.warmups} onChange={(warmups) => change({ warmups })} />
            <p className="text-label font-normal text-text-muted">{t.warmups.help[profile.settings.warmups]}</p>
          </div>
          <LinkRow href="/app/gym" title={t.gym.title} detail={t.gym.detail} />
          <LinkRow href="/app/exercises" title={es.exercises.title} detail={es.exercises.profileDetail} />
        </Group>
        </div>
        <div className="flex flex-col gap-24">
          {signedOut && <AccountOffer />}
          {sync.account && (
            <div id="account" className="scroll-mt-32"><Group title={own.title}>
              <Row title={own.name.title} detail={sync.account.displayName ?? es.coaching.noName}><Button variant="ghost" className="-mr-16" aria-label={own.name.sheet} onClick={() => openAccount("name")}>{own.name.edit}</Button></Row>
              <Row title={own.email.title} detail={sync.account.email}><Button variant="ghost" className="-mr-16" aria-label={own.email.sheet} onClick={() => openAccount("email")}>{own.email.edit}</Button></Row>
              <Row title={own.password.title} detail={own.password.detail}><Button variant="ghost" className="-mr-16" aria-label={own.password.sheet} onClick={() => openAccount("password")}>{own.password.edit}</Button></Row>
              <LinkRow href="/app/coaches" title={es.coaching.title} detail={t.coachingDetail} />
              {sync.account.role === "ADMIN" && <LinkRow href="/app/admin/users" title={es.admin.title} detail={es.admin.detail} />}
              <Row title={es.account.signOut.title} detail={es.account.signOut.body}><Button variant="secondary" onClick={() => setSheet("signOut")}>{es.account.signOut.action}</Button></Row>
              {saved && <p role="status" className="pb-12 text-label text-success">{own.changed}</p>}
            </Group></div>
          )}
          <Group title={t.app}>
            <div className="flex flex-col gap-12 pb-24">
              <h3>{t.theme.title}</h3>
              <Segmented label={t.theme.title} options={THEMES} value={theme} onChange={saveTheme} />
            </div>
            {sync.account && PUSH_KEY && <DailyReminderSetting reminder={profile.reminder} />}
            <LinkRow href="/about" title={t.about} />
            <LinkRow href="/terms" title={es.terms.link} />
            <LinkRow href="/privacy" title={es.privacy.link} />
          </Group>
          <div id="data" className="scroll-mt-32"><Group title={t.data}>
            <p className="pb-16 text-text-muted">{sync.account ? es.account.dataDetail : es.app.localOnlyDetail}</p>
            <SyncButton titled className="flex min-h-64 w-full items-center gap-12 border-t border-border py-12 text-left medium:hidden" />
            {sync.account && <LinkRow href="/app/data" title={t.check.title} detail={t.check.detail} />}
            <Row title={t.export.title} detail={t.export.detail}><Button variant="secondary" busy={exporting} onClick={() => void runExport(async () => { setExportFailed(false); await download(Boolean(sync.account)).catch(() => setExportFailed(true)); })}>{t.export.action}</Button></Row>
            {exportFailed && <p role="alert" className="pb-12 text-label font-normal text-danger">{es.account.errors.OFFLINE}</p>}
            {sync.account && <Row title={own.remove.title} detail={own.remove.detail}><Button variant="danger" className="-mr-16" aria-label={own.remove.title} onClick={() => openAccount("remove")}>{own.remove.action}</Button></Row>}
            {/* Con cuenta, borrar solo aquí no borra nada: los datos vuelven en la siguiente sincronización. */}
            {!sync.account && <Row title={t.erase.title} detail={t.erase.detail}><Button variant="danger" className="-mr-16" aria-label={t.erase.title} onClick={() => setSheet("erase")}>{t.erase.action}</Button></Row>}
          </Group></div>
        </div>
      </div>
      {sheet === "weight" && <LogWeightSheet latest={weight?.weightKg ?? null} today={today} onClose={close} />}
      {sheet === "goal" && <GoalSheet goalKg={profile.goalKg} onClose={close} />}
      {sheet === "pace" && <PaceSheet pace={profile.pace} weightKg={weight?.weightKg ?? null} onClose={close} />}
      {sheet === "since" && <SinceSheet since={profile.settings.trainingSince} onClose={close} />}
      {sheet === "signOut" && <SignOutSheet onClose={close} />}
      {(sheet === "name" || sheet === "birth" || sheet === "email" || sheet === "password" || sheet === "remove") && <OwnAccountSheet kind={sheet} onClose={close} onSaved={() => { setSaved(true); close(); }} />}
      {sheet === "invite" && <Suspense fallback={null}><InviteSheet onClose={close} onDone={(message) => { setInvited(message); close(); }} /></Suspense>}
      {sheet === "localBirth" && (
        <Sheet title={own.birth.sheet} onClose={close}>
          <BirthDateForm value={profile.birthDate} busy={false} error={null} onSave={(date) => void getDb().then((db) => setLocalBirthDate(db, date)).then(close)} />
        </Sheet>
      )}
      {sheet === "erase" && <EraseSheet onClose={close} />}
      {(sheet === "deloadPeriod" || sheet === "pausePeriod") && <PeriodSheet kind={sheet} period={sheet === "deloadPeriod" ? profile.deload : profile.pause} today={today} onClose={close} />}
    </div>
  );
}

/** Lo que suma una cuenta. No cierra nada: sin ella todo lo demás de esta pantalla funciona. */
const AccountOffer = () => (
  <Panel about={es.account.title} title={es.account.title}>
    <div className="flex flex-col gap-24">
      <p className="text-text-muted">{es.account.invite}</p>
      <Benefits />
      <Link href="/app/sign-in" className="outlined inline-flex min-h-touch items-center justify-center rounded-card border border-accent px-24 text-label text-accent">{es.account.signIn}</Link>
      <p className="text-label font-normal text-text-muted">{es.account.byInvitation}</p>
    </div>
  </Panel>
);

const c = es.progress.consistency;
const weeksText = (n: number) => (n === 1 ? c.oneWeek : interpolate(c.weeksCount, { n }));

/** Las semanas que lleva cumpliendo su plan. En cero no se señala nada: se dice cuánto va esta semana. */
function StreakPanel({ consistency: { streak, best, total, week, weeks, mostSets } }: { consistency: Consistency }) {
  const stats: Array<[string, string]> = [
    [c.current, weeksText(streak)], [c.best, weeksText(best)], [es.progress.tiles.week, interpolate(es.progress.tiles.of, { done: week.done, planned: week.planned })], [c.total, formatNumber(total)],
  ];
  return (
    <Panel about={c.title} title={streak >= 2 ? interpolate(c.streak, { n: streak }) : week.met ? c.weekMet : interpolate(c.week, { done: week.done, planned: week.planned })}>
      <div className="grid gap-24 expanded:grid-cols-[minmax(0,1fr)_minmax(0,520px)] expanded:items-center">
        <div className="flex flex-col gap-24">
          <dl className="grid grid-cols-2 gap-x-16 gap-y-24">
            {stats.map(([label, value]) => <div key={label} className="flex flex-col-reverse"><dt className="text-label font-normal text-text-muted">{label}</dt><dd className="font-serif text-title-1">{value}</dd></div>)}
          </dl>
          <p className="max-w-[52ch] text-label font-normal text-text-muted">{c.rules}</p>
        </div>
        <Heatmap weeks={weeks} mostSets={mostSets} />
      </div>
    </Panel>
  );
}

/** Cuánto falta para la meta, sin decir si está bien o mal. */
function goalText({ goalKg, weight }: Profile): string {
  if (goalKg === null) return t.goal.none;
  const kg = formatNumber(goalKg);
  if (!weight) return `${kg} ${es.app.units.KG}`;
  const left = Math.round(Math.abs(weight.weightKg - goalKg) * 10) / 10;
  return left === 0 ? interpolate(t.goal.there, { kg }) : interpolate(t.goal.left, { kg, left: formatNumber(left) });
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <Panel about={title} title={title}><div className="-mb-12 flex flex-col">{children}</div></Panel>
);

const rowClass = "flex min-h-64 items-center justify-between gap-16 border-t border-border py-12 first:border-t-0 first:pt-0";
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
