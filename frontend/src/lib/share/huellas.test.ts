// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import type { OverviewRow } from "../progress-data";
import { huellasFrom } from "./huellas";

const row = (name: string, points: Array<[string, number]>, unit: OverviewRow["unit"] = "KG"): OverviewRow => ({
  id: name, name, group: "CHEST", muscle: "CHEST", unit, points: points.map(([date, value]) => ({ date, value })), days: points.map(([date]) => ({ date, value: 4 })),
});
const nothing: Parameters<typeof huellasFrom>[0] = { today: "2026-12-01", part: null, calendar: null, routine: null, streak: 0, sessions: 0, sets: 0, rows: [], body: [] };
const kinds = (input: Partial<typeof nothing>) => huellasFrom({ ...nothing, ...input }).map((h) => h.kind);

describe("Huellas (REQ-SHARE)", () => {
  it("has nothing to show on the first day, and never invents it", () => {
    expect(huellasFrom(nothing)).toEqual([]);
    expect(kinds({ streak: 1, sessions: 1, sets: 9, rows: [row("Press", [["2026-12-01", 60]])] })).toEqual([]);
    expect(kinds({ sessions: 2, rows: [row("Press", [["2026-12-01", 60], ["2026-12-04", 70]])] })).toEqual([]);
  });

  it("counts the period from the data, not from the filter", () => {
    const [strength, lift] = huellasFrom({ ...nothing, sessions: 6, rows: [row("Press", [["2026-11-02", 80], ["2026-11-30", 90]]), row("Remo", [["2026-11-02", 50], ["2026-11-30", 52]])] });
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

  it("shows the week of the routine from the first day, with nothing lifted yet", () => {
    const item = { plan: { sets: 3 } };
    const day = (dayOfWeek: number, kind: string, items: unknown[] = []) => ({ dayOfWeek, kind, items });
    const routine = { name: "Torso y pierna", days: [day(1, "WORKOUT", [item, item]), day(2, "REST"), day(4, "WORKOUT", [item])] } as unknown as Parameters<typeof huellasFrom>[0]["routine"];
    const [huella] = huellasFrom({ ...nothing, routine });
    expect(huella).toMatchObject({ kind: "ROUTINE", value: "Yo entreno con Matías", facts: [{ value: "2" }, { value: "3" }, { value: "9" }] });
    expect(huella!.art).toMatchObject({ days: [{ workout: true }, { workout: false }, { workout: false }, { workout: true }, { workout: false }, { workout: false }, { workout: false }] });
    expect(huellasFrom({ ...nothing, routine: { ...routine!, days: [] } })).toEqual([]);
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
