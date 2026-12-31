// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { REST_ALARM_LIMIT_MS, REST_LATE_MS, restAlarm, showResting, showRestNotice } from "./rest-alarm";

const over = vi.fn(async () => undefined);
const resting = vi.fn(async () => undefined);
const start = (until: number | null) => restAlarm(until, { resting, over });
beforeEach(() => { vi.useFakeTimers(); over.mockClear(); resting.mockClear(); });
afterEach(() => vi.useRealTimers());

it("says when the rest ends as soon as the person leaves, and notifies once at the end", async () => {
  const until = Date.now() + 180_000;
  void start(until);
  await vi.advanceTimersByTimeAsync(0);
  expect(resting).toHaveBeenCalledExactlyOnceWith(until);
  await vi.advanceTimersByTimeAsync(179_000);
  expect(over).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2_000);
  expect(over).toHaveBeenCalledOnce();
});

it("coming back cancels it, and leaving again waits only for the last rest", async () => {
  void start(Date.now() + 60_000);
  void start(null);
  await vi.advanceTimersByTimeAsync(61_000);
  expect(over).not.toHaveBeenCalled();
  void start(Date.now() + 60_000);
  void start(Date.now() + 90_000);
  await vi.advanceTimersByTimeAsync(61_000);
  expect(over).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(over).toHaveBeenCalledOnce();
});

it("does nothing for a rest already over, and does not hold the worker longer than the browser allows", async () => {
  await start(Date.now() - 1);
  expect(resting).not.toHaveBeenCalled();
  await start(Date.now() + REST_ALARM_LIMIT_MS + 1_000);
  expect([resting.mock.calls.length, over.mock.calls.length, vi.getTimerCount()]).toEqual([1, 0, 0]);
});

it("a phone that was frozen does not announce a rest that ended long ago", async () => {
  void start(Date.now() + 60_000);
  await vi.advanceTimersByTimeAsync(0);
  vi.setSystemTime(Date.now() + 60_000 + REST_LATE_MS + 1_000);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(over).not.toHaveBeenCalled();
});

it("the first notice is silent and the second one alerts although it takes its place", async () => {
  const showNotification = vi.fn(async () => undefined);
  const target = { showNotification } as unknown as ServiceWorkerRegistration;
  await showResting(target, Date.now());
  await showRestNotice(target);
  expect(showNotification.mock.calls).toEqual([
    [expect.stringMatching(/^Tu descanso termina a las \d/), expect.objectContaining({ tag: "rest", silent: true })],
    ["Se acabó el descanso", expect.objectContaining({ tag: "rest", renotify: true })],
  ]);
});
