// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import { setSyncState } from "@/lib/sync-state";
import { readAccount, saveAccount, type Account } from "./account";
import { call, provider, session } from "./client";
import { AuthError } from "./provider";
import { signOut, syncNow } from "./start";

async function token(): Promise<string> {
  const accessToken = await session.token();
  if (!accessToken) throw new AuthError("SESSION_EXPIRED");
  return accessToken;
}
async function remember(change: Partial<Pick<Account, "email" | "displayName" | "birthDate">>): Promise<void> {
  const account = await readAccount();
  if (!account) return;
  const next = { ...account, ...change };
  await saveAccount(next);
  setSyncState({ account: next });
}

export async function rename(displayName: string): Promise<void> {
  await call("/v1/me", { accessToken: await token() }, { method: "PATCH", body: JSON.stringify({ displayName }) });
  await remember({ displayName });
}
export async function setBirthDate(birthDate: string | null): Promise<void> {
  await call("/v1/me/birth-date", { accessToken: await token() }, { method: "PUT", body: JSON.stringify({ birthDate }) });
  await remember({ birthDate });
}
export const changePassword = async (current: string, next: string): Promise<void> => provider.changePassword(await token(), current, next);
export const requestEmail = async (email: string): Promise<void> => provider.requestEmailChange(await token(), email);
export async function confirmEmail(email: string, code: string): Promise<void> {
  await provider.confirmEmailChange(await token(), code);
  await remember({ email });
}
/** Todo lo que el servidor tiene de la persona, con lo último de este dispositivo ya enviado. */
export async function exportAccount(): Promise<unknown> {
  await syncNow();
  return (await call("/v1/me/export", { accessToken: await token() })).json();
}
/** Cuántos registros tiene la cuenta por tipo (REQ-DATA-1). */
export async function accountCounts(): Promise<Record<string, number>> {
  const { counts } = (await (await call("/v1/sync/stats", { accessToken: await token() })).json()) as Schemas["SyncStatsResponse"];
  return counts;
}
export async function deleteAccount(): Promise<void> {
  await call("/v1/me", { accessToken: await token() }, { method: "DELETE" });
  await signOut({ forget: true });
}
