// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import type { OverviewRow } from "../progress-data";
import { huellasFrom, routineHuella } from "./huellas";

const row = (name: string, points: Array<[string, number]>, unit: OverviewRow["unit"] = "KG"): OverviewRow => ({
  id: name, name, group: "CHEST", muscle: "CHEST", unit, points: points.map(([date, value]) => ({ date, value })), days: points.map(([date]) => ({ date, value: 4, sets: Array.from({ length: 4 }, () => ({ effort: 70, reps: 8 })) })),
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
    expect(lift).toMatchObject({ kind: "LIFT", value: "+10 kg", phrase: "más en press que hace 4 semanas", note: "Máximo estimado", crossings: 6 });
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
    expect(workout).toMatchObject({ kind: "WORKOUT", value: "Torso", phrase: "Mi mejor serie: 60 kg × 10 en press de banca", facts: [{ value: "2" }, { value: "40" }] });
    // Sin nombre de día, la cifra grande ya son las series y no se repiten abajo.
    expect(huellasFrom({ ...first, last: { ...first.last, title: null } })[0]).toMatchObject({ value: "2 series", facts: [{ value: "40" }] });
    expect(bar).toMatchObject({ kind: "BAR", value: "72,5 kg", art: { plates: [25, 1.25] } });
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

  it("never carries the body weight itself, only its change", () => {
    const body = [{ date: "2026-11-01", value: 80 }, { date: "2026-11-15", value: 79 }, { date: "2026-11-29", value: 78 }];
    const [huella] = huellasFrom({ ...nothing, body });
    expect(huella!.art).not.toHaveProperty("ends");
  });
});
