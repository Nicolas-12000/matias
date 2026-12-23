// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import Dexie, { type Table } from "dexie";

/** Quién usa este dispositivo. `refreshToken` en null: la sesión venció, pero sus datos siguen aquí. */
export type Account = { userId: string; email: string; displayName: string | null; birthYear?: number | null; role: "USER" | "ADMIN"; refreshToken: string | null };
type Row = Account & { key: "current" };

// Aparte de las bases de entreno: decide cuál se abre.
const open = () => {
  const db = new Dexie("matias-account") as Dexie & { account: Table<Row, string> };
  db.version(1).stores({ account: "key" });
  return db;
};
let db: ReturnType<typeof open> | undefined;
const table = () => (db ??= open()).account;

export async function readAccount(): Promise<Account | null> {
  return (await table().get("current")) ?? null;
}
export async function saveAccount(account: Account): Promise<void> {
  await table().put({ ...account, key: "current" });
}
export async function forgetAccount(): Promise<void> {
  await table().clear();
}
