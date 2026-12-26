// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { useSyncExternalStore } from "react";
import type { Account } from "@/lib/auth/account";

/** `account` sin definir: todavía no se sabe quién es. En null: se usa sin cuenta. */
export type SyncState = {
  account: Pick<Account, "email" | "displayName" | "birthDate" | "role"> | null | undefined;
  status: "idle" | "syncing" | "waiting" | "offline" | "auth" | "update" | "error";
  pending: number;
};
let state: SyncState = { account: undefined, status: "idle", pending: 0 };
const START = state;
const listeners = new Set<() => void>();

export function setSyncState(change: Partial<SyncState>): void {
  state = { ...state, ...change };
  listeners.forEach((notify) => notify());
}
const subscribe = (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify); }; };
export const currentAccount = () => state.account;
export const useSyncState = (): SyncState => useSyncExternalStore(subscribe, () => state, () => START);
