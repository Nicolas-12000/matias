// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { logSet, newId, openDatabase, writeEntity } from "@matias/local-db";
import { describe, expect, it } from "vitest";
import type { Group } from "../exercise-data";
import type { OverviewRow } from "../progress-data";
import { huellasFrom, loadHuellas, routineHuella } from "./huellas";

const row = (name: string, points: Array<[string, number]>, unit: OverviewRow["unit"] = "KG"): OverviewRow => ({
  id: name, name, group: "CHEST", muscle: "CHEST", unit, points: points.map(([date, value]) => ({ date, value })), days: points.map(([date]) => ({ date, sessionId: date, value: 4, sets: Array.from({ length: 4 }, () => ({ effort: 70, reps: 8 })) })),
});
const nothing: Parameters<typeof huellasFrom>[0] = { today: "2026-12-01", part: null, last: null, bar: null, seed: "", streak: 0, sessions: 0, sets: 0, rows: [], body: [] };
const kinds = (input: Partial<typeof nothing>) => huellasFrom({ ...nothing, ...input }).map((h) => h.kind);

describe("Huellas (REQ-SHARE)", () => {
  it("weeks in a row are a trail of paws, one per week, from the second one", () => {
    expect(kinds({ streak: 1 })).toEqual([]);
    expect(huellasFrom({ ...nothing, streak: 9 })).toMatchObject([{ kind: "WEEKS", value: "9", art: { type: "trail", weeks: 9 } }]);
  });

  it("has nothing to show on the first day, and never invents it", () => {
    expect(huellasFrom(nothing)).toEqual([]);
    expect(kinds({ streak: 1, sessions: 1, sets: 9, rows: [row("Press", [["2026-12-01", 60]])] })).toEqual([]);
    expect(kinds({ sessions: 2, rows: [row("Press", [["2026-12-01", 60], ["2026-12-04", 70]])] })).toEqual(["PRINT"]);
  });

  it("counts the period from the data, not from the filter", () => {
    const [, strength, lift] = huellasFrom({ ...nothing, sessions: 6, rows: [row("Press", [["2026-11-02", 80], ["2026-11-30", 90]]), row("Remo", [["2026-11-02", 50], ["2026-11-30", 52]])] });
    expect(strength).toMatchObject({ kind: "STRENGTH", phrase: "más fuerte que hace 4 semanas" });
    expect(lift).toMatchObject({ kind: "LIFT", value: "+10 kg", phrase: "más de fuerza en press que hace 4 semanas", note: "Máximo estimado", crossings: 6 });
  });

  it("does not show a loss of strength", () => {
    expect(kinds({ rows: [row("Press", [["2026-11-02", 90], ["2026-11-30", 80]])] })).toEqual([]);
  });

  it("shows only the change of body weight, up and down alike", () => {
    const body = (last: number) => [{ date: "2026-11-01", value: 80 }, { date: "2026-11-15", value: 79 }, { date: "2026-11-29", value: last }];
    expect(huellasFrom({ ...nothing, body: body(77.8) })[0]).toMatchObject({ value: "−2,2 kg", phrase: "en 4 semanas, a mi ritmo" });
    expect(huellasFrom({ ...nothing, body: body(82) })[0]).toMatchObject({ value: "+2 kg", phrase: "en 4 semanas, a mi ritmo" });
  });

  it("has the last workout and the loaded bar from the first day, and the fingerprint from the second", () => {
    const marks = [{ group: "CHEST", exercise: "Press", effort: 70, reps: 10 }, { group: "CHEST", exercise: "Press", effort: 70, reps: 10 }] as const;
    const first = { ...nothing, sessions: 1, sets: 2, rows: [row("Press", [["2026-12-01", 80]])], last: { title: "Torso", date: "2026-12-01", minutes: 40, marks: [...marks], best: { exercise: "Press de banca", weight: 60, unit: "KG" as const, reps: 10 } }, bar: { exercise: "Press de banca", weight: 72.5, unit: "KG" as const, reps: 8, date: "2026-12-01" } };
    const [workout, bar, ...rest] = huellasFrom(first);
    expect(workout).toMatchObject({ kind: "WORKOUT", value: "Torso", phrase: "Mi mejor serie, 60 kg × 10 en press de banca", facts: [{ value: "2" }, { value: "40" }] });
    // Sin nombre de día, la cifra grande ya son las series y no se repiten abajo.
    expect(huellasFrom({ ...first, last: { ...first.last, title: null } })[0]).toMatchObject({ value: "2 series", facts: [{ value: "40" }] });
    expect(huellasFrom({ ...first, last: { ...first.last, title: null, best: null, marks: [marks[0]] } })[0]).toMatchObject({ value: "1 serie", phrase: "la próxima vez voy por más" });
    expect(bar).toMatchObject({ kind: "BAR", value: "72,5 kg", phrase: "en press de banca, y la levanté 8 veces", art: { plates: [25, 1.25] } });
    expect(rest).toEqual([]);
    expect(huellasFrom({ ...first, sessions: 2 })[0]).toMatchObject({ kind: "PRINT", value: "2" });
    // Un peso que no se arma con discos típicos no se dibuja mal: no se dibuja.
    expect(huellasFrom({ ...first, bar: { ...first.bar, weight: 61 } }).map((h) => h.kind)).toEqual(["WORKOUT"]);
  });

  it("shows the whole week of the routine, with nothing lifted yet (REQ-SHARE-8)", () => {
    const item = { exercise: { muscles: [{ muscle: "CHEST", role: "PRIMARY" }] } };
    const day = (dayOfWeek: number, kind: string, title: string | null, items: unknown[] = []) => ({ dayOfWeek, kind, title, items });
    const routine = { name: "Fuerza", days: [day(1, "WORKOUT", "Torso", [item, item]), day(2, "REST", null), day(4, "WORKOUT", null, [item])] } as unknown as Parameters<typeof routineHuella>[0];
    const huella = routineHuella(routine, "2026-12-01")!;
    expect(huella).toMatchObject({ value: "Yo entreno con Matías", phrase: "Fuerza" });
    expect(huella.art).toMatchObject({ days: [{ workout: true, text: "Torso", count: "2 ejercicios" }, { workout: false, text: "Descanso" }, { workout: false }, { workout: true, text: "Pecho", count: "1 ejercicio" }, {}, {}, {}] });
    expect(routineHuella({ ...routine, days: [] }, "2026-12-01")).toBeNull();
  });

  it("follows the chosen body part, and compares its exercises", () => {
    const rows = [row("Press", [["2026-11-02", 80], ["2026-11-30", 90]]), row("Aperturas", [["2026-11-02", 20], ["2026-11-30", 22], ["2026-12-01", 22]])];
    const of = (part: "CHEST" | null) => huellasFrom({ ...nothing, part, sets: 40, rows });
    expect(of("CHEST").find((h) => h.kind === "STRENGTH")!.phrase).toBe("más fuerte en pecho que hace 4 semanas");
    expect(of("CHEST").find((h) => h.kind === "SETS")!.art).toEqual({ type: "bars", bars: [{ label: "Aperturas", value: 12 }, { label: "Press", value: 8 }] });
    expect(of(null).find((h) => h.kind === "SETS")!.art).toEqual({ type: "bars", bars: [{ label: "Aperturas", value: 12 }, { label: "Press", value: 8 }] });
    const both = huellasFrom({ ...nothing, sets: 40, rows: [...rows, { ...row("Remo", [["2026-11-02", 50], ["2026-11-30", 52]]), group: "BACK" }] });
    expect(both.find((h) => h.kind === "SETS")!.art).toEqual({ type: "bars", bars: [{ label: "Pecho", value: 20 }, { label: "Espalda", value: 8 }] });
  });

  describe("sets", () => {
    const of = (name: string, group: Group, sets: number): OverviewRow => ({ ...row(name, [["2026-12-26", 60]]), group, days: [{ date: "2026-12-26", sessionId: "a", value: sets, sets: [] }] });
    const setsOf = (rows: OverviewRow[], extra: Partial<typeof nothing> = {}) =>
      huellasFrom({ ...nothing, sessions: 4, sets: rows.reduce((n, r) => n + r.days[0]!.value, 0), rows, ...extra }).find((h) => h.kind === "SETS")!;
    const six = [of("Curl", "ARMS", 22), of("Remo", "BACK", 19), of("Elevaciones", "SHOULDERS", 18), of("Sentadilla", "LEGS", 18), of("Press", "CHEST", 14), of("Plancha", "CORE", 8)];

    it("the bars always add up to the figure: what does not fit goes in the last one", () => {
      const huella = setsOf(six);
      const { bars } = huella.art as Extract<typeof huella.art, { type: "bars" }>;
      expect(huella.value).toBe("99");
      expect(bars).toHaveLength(6);
      expect(bars.at(-1)).toEqual({ label: "Abdomen", value: 8 });
      expect(bars.reduce((n, b) => n + b.value, 0)).toBe(99);
      // Con dos o más que no caben, van juntos.
      const seven = setsOf([9, 8, 7, 6, 5, 4, 3].map((n) => of(`Press ${n}`, "CHEST", n)), { part: "CHEST" });
      const art = seven.art as Extract<typeof seven.art, { type: "bars" }>;
      expect([seven.value, art.bars.length, art.bars.at(-1)]).toEqual(["42", 6, { label: "Otros", value: 7 }]);
    });

    it("says what was trained the most, also with a tie, one body part or one workout", () => {
      expect(setsOf(six).phrase).toBe("series en 4 entrenos. Lo que más trabajé fue brazo.");
      expect(setsOf([of("Remo", "BACK", 12), of("Press", "CHEST", 12), of("Curl", "ARMS", 4)]).phrase).toBe("series en 4 entrenos. Lo que más trabajé fue espalda y pecho.");
      expect(setsOf([of("Remo", "BACK", 12), of("Press", "CHEST", 12)]).phrase).toBe("series en 4 entrenos. Trabajé espalda y pecho por igual.");
      expect(setsOf([of("Press", "CHEST", 20)], { sessions: 1 }).phrase).toBe("series en 1 entreno, todas de pecho");
      expect(setsOf([of("Press", "CHEST", 20)], { part: "CHEST" }).phrase).toBe("series de pecho en 4 entrenos");
    });

    it("does not repeat the workouts under the phrase", () => {
      expect(setsOf(six).facts).toEqual([{ value: "6", label: "ejercicios" }]);
    });
  });

  it("counts the first day and the last one", () => {
    const days = (to: string) => huellasFrom({ ...nothing, sessions: 2, rows: [row("Press", [["2026-12-26", 60], [to, 60]])] })[0]!.phrase;
    expect(days("2026-12-26")).toContain("en 1 día,");
    expect(days("2026-12-31")).toContain("en 6 días");
    expect(days("2027-01-08")).toContain("en 2 semanas");
  });

  it("with a workout still open, the figure and the bars count the same sets", async () => {
    const db = openDatabase(`matias-${newId()}`, { queueOperations: false });
    const exercises = await Promise.all((["CHEST", "BACK"] as const).map(async (muscle) => {
      const id = newId();
      await writeEntity(db, { opId: newId(), entity: "personalExercise", entityId: id, now: "2026-12-01T00:00:00.000Z", data: { scope: "PERSONAL", name: muscle, equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", bodyweightFactor: null, defaultIncrement: null, archivedAt: null, muscles: [{ muscle, role: "PRIMARY" }] } });
      return id;
    }));
    for (const [day, finished] of [["30", true], ["31", false]] as const) {
      const sessionId = newId();
      for (const exerciseId of exercises) for (let n = 1; n <= 6; n += 1) await logSet(db, {
        opId: newId(), sessionOpId: newId(), sessionId, setId: newId(), now: `2026-12-${day}T12:0${n}:00.000Z`, localDate: `2026-12-${day}`, routineDayId: null, gymId: null,
        exerciseId, setNumber: n, side: null, weight: 60, unit: "KG", amount: 10, measure: "REPS", isWarmup: false,
      });
      if (finished) await db.table("workoutSession").update(sessionId, { status: "COMPLETED" });
    }
    const huella = (await loadHuellas(db, { today: "2026-12-31", range: "all", part: null })).find((h) => h.kind === "SETS")!;
    expect(huella).toMatchObject({ value: "24", phrase: "series en 2 entrenos. Trabajé pecho y espalda por igual.", art: { type: "bars", bars: [{ value: 12 }, { value: 12 }] } });
    await db.delete();
  });

  it("an exercise without a mark, like pull-ups before the first weigh-in, does not break the others", () => {
    const pullUps = { ...row("Dominadas", []), days: row("", [["2026-12-01", 0], ["2026-12-04", 0]]).days };
    expect(kinds({ sessions: 2, sets: 24, rows: [row("Press", [["2026-12-01", 60], ["2026-12-04", 60]]), pullUps] })).toEqual(["PRINT", "SETS"]);
  });

  it("never carries the body weight itself, only its change", () => {
    const body = [{ date: "2026-11-01", value: 80 }, { date: "2026-11-15", value: 79 }, { date: "2026-11-29", value: 78 }];
    const [huella] = huellasFrom({ ...nothing, body });
    expect(huella!.art).not.toHaveProperty("ends");
  });
});
