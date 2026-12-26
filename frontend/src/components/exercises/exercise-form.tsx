// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { newId, type ExerciseRow } from "@matias/local-db";
import { useState } from "react";
import { PlanFields } from "@/components/routines/plan-fields";
import { Button } from "@/components/ui/button";
import { Segmented, ToggleChip } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import { getDb } from "@/lib/db";
import { GROUP_NAMES, groupOf, GROUPS, primaryOf, saveExercise, type ExerciseInput, type Group, type Muscle } from "@/lib/exercise-data";
import { addExercise, defaultPlan, savePlans, type Plan, type RoutineView } from "@/lib/routine-data";
import { useBusy } from "@/lib/use-busy";

const t = es.exercises;
const MUSCLES = Object.entries(es.routines.muscles) as Array<[Muscle, string]>;
const EQUIPMENTS = Object.entries(es.routines.equipments) as Array<[ExerciseRow["equipmentType"], string]>;
const MEASURES = (Object.keys(t.measures) as Array<keyof typeof t.measures>).map((value) => ({ value, label: t.measures[value] }));

const planIn = (day: RoutineView["days"][number] | undefined, exerciseId: string) => day?.items.find((i) => i.exercise.id === exerciseId)?.plan;
const saveOwn = async (id: string, input: ExerciseInput, from?: string) => saveExercise(await getDb(), id, input, from);

/**
 * Crear o editar un ejercicio. `locked`: por qué solo cambian el nombre y los músculos. Uno del catálogo se guarda como
 * versión propia, salvo que `save` diga otra cosa. `dayId` lo agrega a ese día; `days` deja elegir en cuáles va y cómo se hace:
 * al crear, igual en todos; al editar, cada día con lo suyo (REQ-WARM-3).
 */
export function ExerciseForm({ exercise, name: initialName = "", locked, note, submit, dayId, days = [], save: persist, onSaved, onClose }: {
  exercise?: ExerciseRow; name?: string; locked?: string | false; note?: string; submit: string; dayId?: string; days?: RoutineView["days"];
  save?: (input: ExerciseInput) => Promise<void>; onSaved: (id: string) => void; onClose: () => void;
}) {
  // La llave nace al abrir: guardar dos veces es el mismo ejercicio.
  const [ownId] = useState(newId);
  const forks = exercise?.scope === "GLOBAL" && !persist;
  const id = exercise && !forks ? exercise.id : ownId;
  const [name, setName] = useState(exercise?.name ?? initialName);
  const [equipmentType, setEquipment] = useState(exercise?.equipmentType ?? null);
  const [muscle, setMuscle] = useState<Muscle | null>(exercise ? (primaryOf(exercise)[0] ?? null) : null);
  const [group, setGroup] = useState<Group | null>(muscle && groupOf(muscle));
  const [helpers, setHelpers] = useState<Muscle[]>(exercise?.muscles.filter((m) => m.role === "SECONDARY").map((m) => m.muscle) ?? []);
  const [measure, setMeasure] = useState(exercise?.measure ?? "REPS");
  const [oneSide, setOneSide] = useState(exercise?.laterality === "UNILATERAL");
  const [chosen, setChosen] = useState<string[]>(() => (dayId ? [dayId] : days.filter((d) => exercise && planIn(d, exercise.id)).map((d) => d.id)));
  const [base, setBase] = useState(() => defaultPlan(measure));
  // Lo cambiado al editar, por día. Se guarda con el resto: cerrar sin guardar no toca la rutina.
  const [edited, setEdited] = useState<Record<string, Plan>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const planOf = (day: string): Plan => edited[day] ?? (exercise && planIn(days.find((d) => d.id === day), exercise.id)) ?? base;
  const planDays = exercise ? days.filter((d) => chosen.includes(d.id)) : [];
  const shown = (planDays.find((d) => d.id === picked) ?? planDays[0])?.id;
  const plan = shown ? planOf(shown) : base;
  const changePlan = (changes: Partial<Plan>) => (shown ? setEdited({ ...edited, [shown]: { ...plan, ...changes } }) : setBase({ ...plan, ...changes }));
  const toggleDay = (day: string) => {
    if (chosen.includes(day)) { setChosen(chosen.filter((c) => c !== day)); return; }
    setChosen([...chosen, day]);
    // Un día nuevo empieza con lo que se está viendo.
    if (exercise) { setEdited({ ...edited, [day]: plan }); setPicked(day); }
  };
  const changeMeasure = (next: typeof measure) => {
    const { repMin, repMax } = defaultPlan(next);
    setMeasure(next);
    setBase({ ...base, repMin, repMax });
    if (exercise) setEdited(Object.fromEntries(chosen.map((day) => [day, { ...planOf(day), repMin, repMax }])));
  };
  const [failed, setFailed] = useState(false);
  const [busy, run] = useBusy();
  const ready = name.trim() !== "" && equipmentType !== null && muscle !== null;
  const save = () => ready && void run(async () => {
    const input: ExerciseInput = { name: name.trim(), equipmentType, muscle, helpers, measure, laterality: oneSide ? "UNILATERAL" : "BILATERAL" };
    setFailed(false);
    if (persist) {
      try { await persist(input); } catch { setFailed(true); return; }
    } else await saveOwn(id, input, forks ? exercise.id : undefined);
    const db = await getDb();
    if (exercise) await savePlans(db, days, { id, measure }, chosen, edited);
    else for (const day of chosen) await addExercise(db, day, { id, measure }, base);
    onSaved(id);
  });
  const pickGroup = (next: Group) => {
    setGroup(next);
    // Pecho es un solo músculo: no hay nada más que preguntar. En pierna o brazo falta decir cuál.
    setMuscle(GROUPS[next].length === 1 ? GROUPS[next][0] : null);
  };
  const legend = "mb-8 text-label text-text-muted";
  return (
    <Sheet title={exercise ? exercise.name : t.create} onClose={onClose}>
      {note && <p className="-mt-12 text-text-muted">{note}</p>}
      <label className="flex flex-col gap-4 text-label text-text-muted">
        {t.name}
        <input value={name} maxLength={200} autoComplete="off" placeholder={t.namePlaceholder} onChange={(e) => setName(e.target.value)} className="min-h-touch rounded-field bg-surface-2 px-12 text-body font-normal text-text placeholder:text-text-muted" />
      </label>
      {locked ? <p className="text-label font-normal text-text-muted">{locked}</p> : (
        <fieldset>
          <legend className={legend}>{t.equipment}</legend>
          <div className="flex flex-wrap gap-8">{EQUIPMENTS.map(([value, label]) => <ToggleChip key={value} label={label} pressed={equipmentType === value} onToggle={() => setEquipment(value)} />)}</div>
        </fieldset>
      )}
      <fieldset>
        <legend className={legend}>{t.group}</legend>
        <div className="flex flex-wrap gap-8">{GROUP_NAMES.map((g) => <ToggleChip key={g} label={t.groups[g]} pressed={group === g} onToggle={() => pickGroup(g)} />)}</div>
      </fieldset>
      {group && GROUPS[group].length > 1 && (
        <fieldset>
          <legend className={legend}>{t.muscle}</legend>
          <div className="flex flex-wrap gap-8">{GROUPS[group].map((m) => <ToggleChip key={m} label={es.routines.muscles[m]} pressed={muscle === m} onToggle={() => setMuscle(m)} />)}</div>
        </fieldset>
      )}
      {muscle && (
        <fieldset>
          <legend className={legend}>{t.helpers}</legend>
          <div className="flex flex-wrap gap-8">
            {MUSCLES.filter(([value]) => value !== muscle).map(([value, label]) => (
              <ToggleChip key={value} label={label} pressed={helpers.includes(value)} onToggle={() => setHelpers(helpers.includes(value) ? helpers.filter((m) => m !== value) : [...helpers, value])} />
            ))}
          </div>
        </fieldset>
      )}
      {!locked && (
        <>
          <div className="flex flex-col gap-8"><p className="text-label text-text-muted">{t.measure}</p><Segmented label={t.measure} options={MEASURES} value={measure} onChange={changeMeasure} /></div>
          <label className="flex min-h-touch items-center justify-between gap-12">{t.oneSide}<input type="checkbox" className="size-24" checked={oneSide} onChange={(e) => setOneSide(e.target.checked)} /></label>
        </>
      )}
      {days.length > 0 && (
        <fieldset>
          <legend className={legend}>{t.addTo}</legend>
          <div className="flex flex-wrap gap-8">
            {days.map((d) => <ToggleChip key={d.id} label={es.app.days[d.dayOfWeek - 1]!} pressed={chosen.includes(d.id)} onToggle={() => toggleDay(d.id)} />)}
          </div>
        </fieldset>
      )}
      {/* Series y aproximaciones a la vista desde el principio: se guardan en los días elegidos. */}
      {days.length > 0 && <section aria-label={t.plan} className="flex flex-col gap-4"><h3 className="text-label text-text-muted">{t.plan}</h3>{chosen.length === 0 && <p className="text-label font-normal text-warning">{t.planNeedsDay}</p>}{shown && planDays.length > 1 && (
          <div className="mb-12"><Segmented compact={planDays.length > 3} label={t.planDay} options={planDays.map((d) => ({ value: d.id, label: planDays.length > 3 ? es.app.daysShort[d.dayOfWeek - 1]! : es.app.days[d.dayOfWeek - 1]! }))} value={shown} onChange={setPicked} /></div>
        )}<PlanFields key={shown} plan={plan} measure={measure} compound={helpers.length > 0} onChange={changePlan} /></section>}
      {failed && <p role="alert" className="text-label font-normal text-danger">{t.notSaved}</p>}
      <Button busy={busy} disabled={!ready} onClick={save}>{submit}</Button>
    </Sheet>
  );
}
