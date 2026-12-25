// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { adoptDemoData, databaseName, newId, type MatiasDatabase } from "@matias/local-db";
import Dexie from "dexie";
import { getDb, openAccountDb, openDemo } from "@/lib/db";
import { readReminder } from "@/lib/daily-reminder";
import { keepChoices, restoreChoices } from "@/lib/device-choices";
import { createSync } from "@/lib/sync";
import { forgetAccount, readAccount, saveAccount } from "./account";
import { forgetAthletes } from "./athlete";
import { provider, session, transport, type Me } from "./client";
import type { Tokens } from "./provider";
import { turnOff } from "./push";

const syncOf = (db: MatiasDatabase) => createSync({ db, transport, session, locks: navigator.locks });
let current: { sync: ReturnType<typeof syncOf>; stop: () => void } | undefined;

export async function startSync(): Promise<void> {
  if (current) return;
  const sync = syncOf(await getDb());
  current = { sync, stop: sync.watch() };
}
export const syncNow = async (): Promise<void> => current?.sync.run();
/** El botón de sincronizar. Si la vigilancia no arrancó, la arranca. */
export const syncByHand = async (): Promise<void> => { await startSync(); await current?.sync.manual(); };
/** Cuando algo nació en el servidor y se quiere ver ya. */
export const pullNow = async (): Promise<void> => current?.sync.pull();

/** Trae la cuenta desde el principio. Lo de este dispositivo que falta por enviar no se toca. */
export async function pullEverything(): Promise<void> {
  await startSync();
  await (await getDb()).meta.delete("cursor");
  await pullNow();
}

/** Recarga completa: ninguna pantalla debe quedarse con la base de otra persona en memoria. */
export const openApp = () => location.replace("/app");

/** Guarda quién entró. Devuelve si este navegador tiene datos de antes, sin cuenta. */
export async function enter(tokens: Tokens, me: Me, email: string): Promise<boolean> {
  session.use(tokens);
  await saveAccount({ userId: me.id, email, displayName: me.displayName ?? null, birthDate: me.birthDate ?? null, role: me.role, refreshToken: tokens.refreshToken });
  // Sin esto el navegador puede borrar la base si le falta espacio (AGENTS.md §7).
  await navigator.storage?.persist?.().catch(() => false);
  // Perder una marca de leído no puede impedir entrar.
  await openAccountDb(me.id).then(restoreChoices).catch(() => undefined);
  if (!(await Dexie.exists(databaseName(null)))) return false;
  const demo = await openDemo();
  const counts = await Promise.all(["routine", "workoutSession", "bodyWeightEntry", "gym"].map((name) => demo.table(name).count()));
  return counts.some((n) => n > 0);
}

/** Pasa lo que había sin cuenta. Primero trae lo de la cuenta, para no desplazar la rutina que ya usa. */
export async function moveDemoData(): Promise<void> {
  const account = await readAccount();
  if (!account) return;
  const db = await openAccountDb(account.userId);
  await syncOf(db).run();
  const demo = await openDemo();
  await adoptDemoData(demo, db, newId);
  await demo.delete();
}

/** Borra lo de la cuenta de este dispositivo. Avisar al proveedor es lo ideal, pero sin red también se sale. */
export async function signOut({ forget = false } = {}): Promise<void> {
  current?.stop();
  const [account, db] = [await readAccount(), await getDb()];
  // Quien use después este dispositivo no debe recibir los avisos de otra persona.
  const reminder = await readReminder(db);
  if (reminder) await turnOff(db, reminder).catch(() => undefined);
  await forgetAccount();
  await forgetAthletes();
  if (!forget) await keepChoices(db).catch(() => undefined);
  await db.delete();
  if (account?.refreshToken) await provider.revoke(account.refreshToken).catch(() => undefined);
  openApp();
}
