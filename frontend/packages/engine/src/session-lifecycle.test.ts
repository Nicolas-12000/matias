// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { canReopen, idleClosure } from "./session-lifecycle";

const at = (hhmm: string, day = "2026-12-14") => `${day}T${hhmm}:00.000Z`;
const open = (startedAt: string, lastSetAt: string | null) => ({ status: "IN_PROGRESS" as const, startedAt, lastSetAt });

describe("idleClosure (P30, P36)", () => {
  it("closes at the last set after two idle hours", () => {
    expect(idleClosure(open(at("06:00"), at("07:00")), at("09:01"))).toEqual({ status: "AUTO_CLOSED", finishedAt: at("07:00") });
  });
  it("stays open before two hours", () => {
    expect(idleClosure(open(at("06:00"), at("07:00")), at("08:59"))).toBeNull();
  });
  it("closes exactly at two hours", () => {
    expect(idleClosure(open(at("06:00"), at("07:00")), at("09:00"))?.status).toBe("AUTO_CLOSED");
  });
  it("discards a session with no sets two hours after it started", () => {
    expect(idleClosure(open(at("06:00"), null), at("08:00"))).toEqual({ status: "DISCARDED", finishedAt: at("06:00") });
    expect(idleClosure(open(at("06:00"), null), at("07:59"))).toBeNull();
  });
  it("never touches a session that is not in progress", () => {
    expect(idleClosure({ status: "COMPLETED", startedAt: at("06:00"), lastSetAt: at("07:00") }, at("23:00"))).toBeNull();
  });
});

describe("canReopen (P33, P34, P35)", () => {
  const closed = (status: "AUTO_CLOSED" | "INCOMPLETE") => ({ status, finishedAt: at("07:00", "2026-12-14"), lastSetAt: at("07:00", "2026-12-14") });
  it("allows it within 72 hours", () => {
    expect(canReopen(closed("AUTO_CLOSED"), at("20:00", "2026-12-15"), false)).toBe(true);
    expect(canReopen(closed("INCOMPLETE"), at("07:00", "2026-12-17"), false)).toBe(true);
  });
  it("refuses after 72 hours", () => {
    expect(canReopen(closed("AUTO_CLOSED"), at("07:01", "2026-12-17"), false)).toBe(false);
  });
  it("refuses when another session started after it", () => {
    expect(canReopen(closed("AUTO_CLOSED"), at("08:00", "2026-12-15"), true)).toBe(false);
  });
  it("refuses COMPLETED, DISCARDED and open sessions", () => {
    for (const status of ["COMPLETED", "DISCARDED", "IN_PROGRESS"] as const) {
      expect(canReopen({ status, finishedAt: at("07:00"), lastSetAt: at("07:00") }, at("08:00"), false)).toBe(false);
    }
  });
  it("counts from the finish time when there are no sets", () => {
    expect(canReopen({ status: "INCOMPLETE", finishedAt: at("07:00"), lastSetAt: null }, at("08:00"), false)).toBe(true);
  });
});
