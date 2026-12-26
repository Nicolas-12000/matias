// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { pullResponseSchema, syncChangeSchema } from "./schemas";

const id = "0193f6c2-aaaa-7bbb-8ccc-000000000001";
const base = { id, updatedAt: "2026-12-15T11:42:10Z", deleted: false };

describe("sync change schemas", () => {
  it("accepts a set entry and strips unknown fields", () => {
    const parsed = syncChangeSchema.parse({
      ...base,
      entity: "setEntry",
      data: {
        sessionId: id, exerciseId: id, setNumber: 1, side: null, weight: 80, unit: "KG", reps: 10,
        durationSeconds: null, performedAt: "2026-12-15T11:42:10Z", isWarmup: false, extra: "x",
      },
    });
    expect(parsed.data).not.toHaveProperty("extra");
  });

  it("rejects a change whose data does not match its entity", () => {
    const result = syncChangeSchema.safeParse({ ...base, entity: "bodyWeightEntry", data: { name: "x" } });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown entity instead of storing it", () => {
    expect(syncChangeSchema.safeParse({ ...base, entity: "mystery", data: {} }).success).toBe(false);
  });

  it("rejects out of range numbers the server would never send", () => {
    const bad = { ...base, entity: "bodyWeightEntry", data: { localDate: "2026-12-15", weightKg: -3 } };
    expect(syncChangeSchema.safeParse(bad).success).toBe(false);
  });

  it("a pull page is rejected as a whole when one change is bad", () => {
    const good = { ...base, entity: "weightGoal", data: { targetKg: 70 } };
    const page = { changes: [good, { ...good, entity: "nope" }], nextCursor: "c", hasMore: false };
    expect(pullResponseSchema.safeParse(page).success).toBe(false);
  });
});
