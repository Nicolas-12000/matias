// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describeDay, type ExerciseRow, type PlannedRow } from "@matias/local-db";
import { expect, it } from "vitest";
import { routineLine } from "./routine-lines";

const exercise = (over: Partial<ExerciseRow> = {}) => ({
  id: "bench", name: "Press", equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", bodyweightFactor: null,
  muscles: [{ muscle: "CHEST", role: "PRIMARY" }, { muscle: "TRICEPS", role: "SECONDARY" }], ...over,
}) as ExerciseRow;
const plan = (over: Partial<PlannedRow> = {}) => ({ sets: 3, repMin: 8, repMax: 12, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: true, warmupSets: null, note: null, ...over }) as PlannedRow;
const lines = (...items: Array<{ plan: PlannedRow; exercise: ExerciseRow }>) => describeDay(items).map((line, i) => routineLine(line, items[i]!.exercise, items[i]!.plan.note ?? null));

it("explains an exercise to someone without the app, and the second of a muscle warms up less (REQ-SHARE-5)", () => {
  const [first, second] = lines({ plan: plan({ note: "Codos a 45°." }), exercise: exercise() }, { plan: plan({ sets: 1, repMin: 5, repMax: 5, setScheme: "TOP_SET_BACKOFF", restSeconds: 0 }), exercise: exercise({ id: "b" }) });
  expect(first).toEqual({
    exercise: { text: "Press", note: "Pecho con barra. Codos a 45°" },
    warmups: { text: "3 series", note: "8 al 40 %, 5 al 60 % y 3 al 80 %" },
    sets: { text: "3 series de 8 a 12 repeticiones", note: undefined },
    rest: { text: "2 min" },
  });
  expect(second).toMatchObject({ warmups: { text: "1 serie", note: "4 al 75 %" }, sets: { text: "1 serie de 5 repeticiones", note: "La primera es la más pesada y las demás bajan 10 %" }, rest: { text: "Sin descanso" } });
});

it("speaks of seconds, of each side and of exercises done with the body", () => {
  const [plank, lunge, pullUp] = lines(
    { plan: plan({ repMin: 30, repMax: 60 }), exercise: exercise({ measure: "SECONDS", equipmentType: "BODYWEIGHT", muscles: [{ muscle: "ABS", role: "PRIMARY" }] }) },
    { plan: plan({ warmupEnabled: false }), exercise: exercise({ laterality: "UNILATERAL", equipmentType: "DUMBBELL", muscles: [{ muscle: "QUADS", role: "PRIMARY" }] }) },
    { plan: plan(), exercise: exercise({ equipmentType: "BODYWEIGHT", bodyweightFactor: 1, muscles: [{ muscle: "BACK", role: "PRIMARY" }] }) },
  );
  expect(plank).toMatchObject({ exercise: { note: "Abdomen con el peso del cuerpo" }, warmups: { text: "Ninguna" }, sets: { text: "3 series de 30 a 60 segundos" } });
  expect(lunge).toMatchObject({ warmups: { text: "Ninguna" }, sets: { note: "Con cada lado" } });
  expect(pullUp!.warmups).toEqual({ text: "Ninguna", note: "Si usas lastre, haz antes unas pocas sin él" });
});
