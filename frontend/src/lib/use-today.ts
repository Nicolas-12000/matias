// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { useSyncExternalStore } from "react";
import { localDate } from "./workout-text";

const EVERY_MS = 60_000;
const read = () => localDate();
const subscribe = (notify: () => void) => {
  document.addEventListener("visibilitychange", notify);
  const timer = setInterval(notify, EVERY_MS);
  return () => { document.removeEventListener("visibilitychange", notify); clearInterval(timer); };
};

/** La fecha de hoy. Si la app quedó abierta desde ayer, cambia sola. */
export const useToday = (): string => useSyncExternalStore(subscribe, read, read);
