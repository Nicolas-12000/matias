// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { REST_ALARM_LIMIT_MS, restAlarm } from "./rest-alarm";

const notify = vi.fn(async () => undefined);
beforeEach(() => { vi.useFakeTimers(); notify.mockClear(); });
afterEach(() => vi.useRealTimers());

it("notifies once, when a rest of three minutes ends", async () => {
  void restAlarm(Date.now() + 180_000, notify);
  await vi.advanceTimersByTimeAsync(179_000);
  expect(notify).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2_000);
  expect(notify).toHaveBeenCalledOnce();
});

it("coming back cancels it, and leaving again waits only for the last rest", async () => {
  void restAlarm(Date.now() + 60_000, notify);
  void restAlarm(null, notify);
  await vi.advanceTimersByTimeAsync(61_000);
  expect(notify).not.toHaveBeenCalled();
  void restAlarm(Date.now() + 60_000, notify);
  void restAlarm(Date.now() + 90_000, notify);
  await vi.advanceTimersByTimeAsync(61_000);
  expect(notify).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(notify).toHaveBeenCalledOnce();
});

it("does not hold the worker for a rest already over, or longer than the browser allows", async () => {
  await restAlarm(Date.now() - 1, notify);
  await restAlarm(Date.now() + REST_ALARM_LIMIT_MS + 1_000, notify);
  expect([notify.mock.calls.length, vi.getTimerCount()]).toEqual([0, 0]);
});
