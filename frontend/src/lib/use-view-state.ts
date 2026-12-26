// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { useCallback, useSyncExternalStore } from "react";

const CHANGED = "viewstate";
const subscribe = (notify: () => void) => {
  addEventListener(CHANGED, notify);
  addEventListener("popstate", notify);
  return () => { removeEventListener(CHANGED, notify); removeEventListener("popstate", notify); };
};

/**
 * Filtro que sobrevive a cambiar de pantalla y a recargar (DESIGN.md §7.4). Manda la URL, para guardar o
 * abrir una vista tal cual; si no lo trae, vale lo último que se eligió en esta pestaña.
 */
export function useViewState(key: string, { inUrl = true }: { inUrl?: boolean } = {}): [string | null, (value: string | null) => void] {
  const read = () => (inUrl ? new URLSearchParams(location.search).get(key) : null) ?? sessionStorage.getItem(`view:${key}`);
  const value = useSyncExternalStore(subscribe, read, () => null);
  const set = useCallback((next: string | null) => {
    if (next === null) sessionStorage.removeItem(`view:${key}`);
    else sessionStorage.setItem(`view:${key}`, next);
    if (inUrl) {
      const url = new URL(location.href);
      if (next === null) url.searchParams.delete(key);
      else url.searchParams.set(key, next);
      history.replaceState(null, "", url);
    }
    dispatchEvent(new Event(CHANGED));
  }, [key, inUrl]);
  return [value, set];
}
