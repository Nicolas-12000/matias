// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { useSyncState } from "@/lib/sync-state";
import { syncText } from "./account-section";

/** Dónde queda lo que se registra: en este navegador, o en la cuenta. Con cuenta, desde tablet lo dice la navegación. */
export function SavedWhere() {
  const sync = useSyncState();
  return <span className={sync.account ? "medium:hidden" : "large:hidden"}>{sync.account ? syncText(sync) : es.app.localOnly}</span>;
}
