// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import { TYPICAL_BARBELL } from "@matias/local-db";
import { validatePlate } from "@matias/engine";
import { CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { BackLink } from "@/components/ui/back-link";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Segmented, ToggleChip } from "@/components/ui/choice";
import { InlineTitle } from "@/components/ui/inline-title";
import { Sheet } from "@/components/ui/sheet";
import { barName } from "@/lib/bars";
import { getDb, useLive } from "@/lib/db";
import { loadGym, PLATE_OPTIONS, RACK_STEPS, rackOf, rackStepOf, removeGym, renameGym, sameName, setGymUnit, updateEquipment, type GymView } from "@/lib/gym-data";
import { AddValue } from "./add-value";
import { BarsOwned } from "./bar-choice";
import { GymList } from "./gym-list";
import { NewGym } from "./new-gym";
import { Preview } from "./preview";

const t = es.gym;
const UNITS = [{ value: "KG", label: es.app.units.KG }, { value: "LB", label: es.app.units.LB }] as const;
const ascending = (values: number[]) => [...values].sort((a, b) => a - b);

const saveBarbell = async (change: (view: GymView) => Partial<Pick<GymView, "barWeight" | "bars" | "plates">>) => updateEquipment(await getDb(), "BARBELL", change);
const saveRack = async (change: (rack: number[]) => number[]) => updateEquipment(await getDb(), "DUMBBELL", (view) => ({ rack: change(view.rack) }));

export function GymScreen() {
  const view = useLive(loadGym, []);
  return (
    <div className="flex flex-col gap-32">
      <header className="flex flex-col gap-8">
        <BackLink href="/app/profile" name={es.profile.title} />
        <h1 className="text-title-1">{t.title}</h1>
        <p className="max-w-[65ch] text-text-muted">{t.intro} {t.autosave}</p>
      </header>
      {view && (
        <div className="grid items-start gap-32 expanded:grid-cols-[minmax(0,1fr)_minmax(320px,440px)] expanded:gap-24">
          <div className="grid min-w-0 gap-32 expanded:gap-24">
            <Gyms key={view.gym?.id} view={view} />
            <BarbellFields view={view} />
            <RackFields key={`${view.gym?.id}${view.unit}`} view={view} />
          </div>
          <Preview view={view} />
        </div>
      )}
    </div>
  );
}

type Open = "choose" | "create" | "remove" | null;

/** El gimnasio en uso y un botón para cambiarlo: la tarjeta mide lo mismo con uno que con veinte. */
function Gyms({ view: { gym, gyms, unit } }: { view: GymView }) {
  const [open, setOpen] = useState<Open>(null);
  const [error, setError] = useState<string | null>(null);
  const close = () => setOpen(null);
  const rename = (name: string) => {
    const taken = gyms.some((g) => g.id !== gym?.id && sameName(g.name, name));
    setError(taken ? t.sameName : null);
    if (!taken) void getDb().then((db) => renameGym(db, name));
  };
  const remove = async () => { if (gym && !(await removeGym(await getDb(), gym))) { setError(t.removeOpen); close(); } };
  return (
    <Group title={t.gyms} error={error}>
      <div className="flex flex-col gap-16 medium:flex-row medium:items-center medium:justify-between">
        <InlineTitle label={t.newGymName} value={gym?.name ?? es.today.defaultGym} maxLength={60} required className="text-title-1" onSave={rename} />
        <div className="w-full shrink-0 medium:w-[160px]"><Segmented label={t.unit} options={UNITS} value={unit} onChange={(next) => void getDb().then((db) => setGymUnit(db, next))} /></div>
      </div>
      {gyms.length > 1 && <p className="text-label font-normal text-text-muted">{interpolate(t.count, { n: gyms.length })}</p>}
      <div className="flex flex-wrap gap-8">
        {gyms.length > 1 && <Button variant="secondary" aria-haspopup="dialog" onClick={() => setOpen("choose")}>{t.change}<CaretDown size={14} aria-hidden /></Button>}
        <Button variant="ghost" className="px-12!" aria-haspopup="dialog" onClick={() => setOpen("create")}><Plus size={16} aria-hidden />{t.newGym}</Button>
        {gym && !gym.isDefault && <Button variant="danger" className="px-12!" aria-haspopup="dialog" onClick={() => setOpen("remove")}>{t.remove}</Button>}
      </div>
      {open === "choose" && <Sheet title={t.choose} onClose={close}><GymList gyms={gyms} current={gym?.id ?? null} onChosen={close} /></Sheet>}
      {open === "create" && <NewGym names={gyms.length > 0 ? gyms.map((g) => g.name) : [es.today.defaultGym]} onClose={close} />}
      {open === "remove" && gym && (
        <Sheet title={t.remove} onClose={close}>
          <p className="text-text-muted">{interpolate(t.removeHelp, { name: gym.name })}</p>
          <Button variant="danger" onClick={() => void remove()}>{t.removeSure}</Button>
        </Sheet>
      )}
    </Group>
  );
}

function BarbellFields({ view: { unit, plates, barWeight, bars } }: { view: GymView }) {
  const [error, setError] = useState<string | null>(null);
  const [barError, setBarError] = useState<string | null>(null);
  const usual = useId();
  const typical = TYPICAL_BARBELL[unit];
  const isTypical = barWeight === typical.barWeight && ascending(plates).join() === typical.plates.join();
  const togglePlate = (plate: number) => {
    const isLast = plates.length === 1 && plates[0] === plate;
    setError(isLast ? t.errors.LAST_PLATE : null);
    if (isLast) return;
    void saveBarbell((v) => {
      const without = v.plates.filter((p) => p !== plate);
      if (without.length === v.plates.length) return { plates: ascending([...v.plates, plate]) };
      return { plates: without.length > 0 ? without : v.plates };
    });
  };
  const toggleBar = (bar: number) => {
    const isLast = bars.length === 1 && bars[0] === bar;
    setBarError(isLast ? t.errors.LAST_BAR : null);
    if (isLast) return;
    void saveBarbell((v) => {
      if (!v.bars.includes(bar)) return { bars: [...v.bars, bar] };
      const left = v.bars.filter((b) => b !== bar);
      if (left.length === 0) return {};
      return { bars: left, barWeight: v.barWeight === bar ? Math.max(...left) : v.barWeight };
    });
  };
  return (
    <>
      <Group title={t.bars} help={t.barsHelp} error={barError}>
        <BarsOwned unit={unit} bars={bars} onToggle={toggleBar} />
        {bars.length > 1 && (
          <div role="group" aria-labelledby={usual} className="flex flex-col gap-8 pt-4">
            <h3 id={usual} className="text-label">{t.usualBar} <span className="font-normal text-text-muted">{t.usualBarHelp}</span></h3>
            <div className="flex flex-wrap gap-8">
              {[...bars].sort((a, b) => b - a).map((bar) => <ToggleChip key={bar} label={barName(bar, unit)} pressed={bar === barWeight} onToggle={() => void saveBarbell(() => ({ barWeight: bar }))} />)}
            </div>
          </div>
        )}
      </Group>
      <Group title={t.plates} error={error}>
        <div className="flex flex-wrap gap-8">
          {ascending([...new Set([...PLATE_OPTIONS[unit], ...plates])]).map((plate) => (
            <ToggleChip key={plate} label={formatNumber(plate)} pressed={plates.includes(plate)} onToggle={() => togglePlate(plate)} />
          ))}
          <AddValue label={t.otherPlate} validate={(value) => validatePlate(value, plates)} onAdd={(value) => { setError(null); void saveBarbell((v) => ({ plates: ascending([...new Set([...v.plates, value])]) })); }} />
        </div>
        {!isTypical && (
          <Button variant="ghost" className="-ml-16 self-start" onClick={() => { setError(null); void saveBarbell((v) => ({ barWeight: typical.barWeight, bars: [...new Set([...v.bars, typical.barWeight])], plates: typical.plates })); }}>{t.typical}</Button>
        )}
      </Group>
    </>
  );
}

function RackFields({ view: { unit, rack } }: { view: GymView }) {
  const step = rackStepOf(rack, unit);
  const [own, setOwn] = useState(rack.length > 0 && step === null);
  const unknown = !own && rack.length === 0;
  const choose = (next: number[]) => { setOwn(false); void saveRack(() => next); };
  return (
    <Group title={t.dumbbells} help={unknown ? t.rackHelp : undefined}>
      <div className="flex flex-wrap gap-8">
        {RACK_STEPS[unit].map((s) => <ToggleChip key={s} label={interpolate(t.rack.step, { step: formatNumber(s) })} pressed={!own && step === s} onToggle={() => choose(rackOf(s, unit))} />)}
        <ToggleChip label={t.rack.unknown} pressed={unknown} onToggle={() => choose([])} />
        <ToggleChip label={t.other} pressed={own} onToggle={() => setOwn(true)} />
      </div>
      {own && (
        <div role="group" aria-label={t.yourRack} className="flex flex-wrap gap-8">
          {rack.map((w) => <ToggleChip key={w} label={formatNumber(w)} pressed onToggle={() => void saveRack((r) => r.filter((x) => x !== w))} />)}
          <AddValue label={t.otherDumbbell} validate={(value) => validatePlate(value, rack)} onAdd={(value) => void saveRack((r) => ascending([...new Set([...r, value])]))} />
        </div>
      )}
    </Group>
  );
}

function Group({ title, help, error, children }: { title: string; help?: string; error?: string | null; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-12 expanded:rounded-card expanded:border expanded:border-border expanded:bg-surface expanded:p-24">
      <h2 id={id} className="text-title-2">{title}</h2>
      {children}
      {help && <p className="text-label font-normal text-text-muted">{help}</p>}
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
    </section>
  );
}
