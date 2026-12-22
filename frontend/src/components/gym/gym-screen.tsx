// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import { TYPICAL_BARBELL } from "@matias/local-db";
import { validateBarWeight, validatePlate } from "@matias/engine";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Segmented, ToggleChip } from "@/components/ui/choice";
import { getDb, useLive } from "@/lib/db";
import { BAR_OPTIONS, loadGym, PLATE_OPTIONS, RACK_STEPS, rackOf, rackStepOf, setGymUnit, updateEquipment, type GymView } from "@/lib/gym-data";
import { AddValue } from "./add-value";
import { NewGym } from "./new-gym";
import { Preview } from "./preview";

const t = es.gym;
const UNITS = [{ value: "KG", label: es.app.units.KG }, { value: "LB", label: es.app.units.LB }] as const;
const ascending = (values: number[]) => [...values].sort((a, b) => a - b);

const saveBarbell = async (change: (view: GymView) => Partial<Pick<GymView, "barWeight" | "plates">>) => updateEquipment(await getDb(), "BARBELL", change);
const saveRack = async (change: (rack: number[]) => number[]) => updateEquipment(await getDb(), "DUMBBELL", (view) => ({ rack: change(view.rack) }));
const chooseGym = async (id: string) => { await (await getDb()).meta.put({ key: "currentGym", value: id }); };

export function GymScreen() {
  const view = useLive(loadGym, []);
  return (
    <div className="flex flex-col gap-32">
      <header className="flex flex-col gap-8">
        <h1 className="text-title-1">{t.title}</h1>
        <p className="max-w-[65ch] text-text-muted">{t.intro} {t.autosave}</p>
      </header>
      {view && (
        <div className="grid items-start gap-32 expanded:grid-cols-[minmax(0,1fr)_minmax(320px,440px)] expanded:gap-48">
          <div className="flex max-w-[640px] flex-col gap-32">
            <Gyms view={view} />
            <Group title={t.unit}>
              <div className="max-w-[240px]"><Segmented label={t.unit} options={UNITS} value={view.unit} onChange={(next) => void getDb().then((db) => setGymUnit(db, next))} /></div>
            </Group>
            <BarbellFields view={view} />
            <RackFields key={`${view.gym?.id}${view.unit}`} view={view} />
          </div>
          <Preview view={view} />
        </div>
      )}
      {/* En el celular la barra inferior no tiene lugar para este enlace. */}
      <Link href="/app/about" className="inline-flex min-h-touch items-center self-start text-label text-text-muted underline underline-offset-4 expanded:hidden">{es.about.title}</Link>
    </div>
  );
}

function Gyms({ view: { gym, gyms } }: { view: GymView }) {
  const [adding, setAdding] = useState(false);
  const shown = gyms.length > 0 ? gyms : [{ id: undefined, name: es.today.defaultGym }];
  return (
    <Group title={t.gyms}>
      <div className="flex flex-wrap gap-8">
        {shown.map((g) => <ToggleChip key={g.name + g.id} label={g.name} pressed={g.id === gym?.id} onToggle={() => { if (g.id) void chooseGym(g.id); }} />)}
        <Button variant="ghost" className="px-12!" onClick={() => setAdding(true)}><Plus size={16} aria-hidden />{t.newGym}</Button>
      </div>
      {adding && <NewGym onClose={() => setAdding(false)} />}
    </Group>
  );
}

function BarbellFields({ view: { unit, plates, barWeight } }: { view: GymView }) {
  const [error, setError] = useState<string | null>(null);
  const typical = TYPICAL_BARBELL[unit];
  const isTypical = barWeight === typical.barWeight && ascending(plates).join() === typical.plates.join();
  const barLabel = (bar: number) => {
    if (bar === 0) return t.noBar;
    const weight = `${formatNumber(bar)} ${es.app.units[unit]}`;
    return unit === "KG" && bar === 10 ? interpolate(t.ez, { weight }) : weight;
  };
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
  return (
    <>
      <Group title={t.bar}>
        <div className="flex flex-wrap gap-8">
          {[...new Set([...BAR_OPTIONS[unit], barWeight])].sort((a, b) => b - a).map((bar) => (
            <ToggleChip key={bar} label={barLabel(bar)} pressed={bar === barWeight} onToggle={() => void saveBarbell(() => ({ barWeight: bar }))} />
          ))}
          <AddValue label={t.otherBar} validate={validateBarWeight} onAdd={(value) => void saveBarbell(() => ({ barWeight: value }))} />
        </div>
      </Group>
      <Group title={t.plates} error={error}>
        <div className="flex flex-wrap gap-8">
          {ascending([...new Set([...PLATE_OPTIONS[unit], ...plates])]).map((plate) => (
            <ToggleChip key={plate} label={formatNumber(plate)} pressed={plates.includes(plate)} onToggle={() => togglePlate(plate)} />
          ))}
          <AddValue label={t.otherPlate} validate={(value) => validatePlate(value, plates)} onAdd={(value) => { setError(null); void saveBarbell((v) => ({ plates: ascending([...new Set([...v.plates, value])]) })); }} />
        </div>
        {!isTypical && (
          <Button variant="ghost" className="-ml-16 self-start" onClick={() => { setError(null); void saveBarbell(() => ({ barWeight: typical.barWeight, plates: typical.plates })); }}>{t.typical}</Button>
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
    <section aria-labelledby={id} className="flex flex-col gap-12">
      <h2 id={id} className="text-title-2">{title}</h2>
      {children}
      {help && <p className="text-label font-normal text-text-muted">{help}</p>}
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
    </section>
  );
}
