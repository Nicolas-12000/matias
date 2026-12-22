// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { useCallback, useRef, useState } from "react";

const MIN_LOCK_MS = 600;

/**
 * Bloqueo de todo botón que escribe (AGENTS.md §7): desde el toque hasta que termina, con un mínimo de
 * 600 ms. La referencia corta el segundo toque aunque React todavía no haya repintado.
 */
export function useBusy(): [boolean, (action: () => Promise<unknown>) => Promise<void>] {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await Promise.all([action(), new Promise((done) => setTimeout(done, MIN_LOCK_MS))]);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }, []);
  return [busy, run];
}
