// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, it } from "vitest";
import { periodText, weekFigure, weekText } from "./pause-text";

it.each([
  ["no pause keeps the sentence of the screen", 3, 5, 0, "3 de 5 esta semana", "3 de 5"],
  ["one paused day", 3, 4, 1, "3 de 4, con 1 día en pausa", "3 de 4"],
  ["several paused days", 2, 3, 2, "2 de 3, con 2 días en pausa", "2 de 3"],
  ["the whole week paused", 0, 0, 5, "Semana en pausa, tu racha está a salvo", "En pausa"],
])("%s", (_, done, planned, excused, text, figure) => {
  const state = { week: { done, planned }, excused };
  expect(weekText("{done} de {planned} esta semana", state)).toBe(text);
  expect(weekFigure(state)).toBe(figure);
});

it("a pause of one day shows one date", () => {
  const period = (startsOn: string, endsOn: string) => periodText({ id: "p", startsOn, endsOn });
  expect(period("2027-01-04", "2027-01-04")).toBe("El 4 de ene");
  expect(period("2027-01-04", "2027-01-06")).toBe("Del 4 de ene al 6 de ene");
});
