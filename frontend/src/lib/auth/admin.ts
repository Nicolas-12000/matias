// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import { call, session } from "./client";
import { AuthError } from "./provider";

export type Person = Schemas["Account"];
export type Invite = Schemas["InviteAccount"];

// Quién puede hacer esto lo decide el servidor en cada llamada; la pantalla solo evita mostrarlo.
async function admin(path: string, init?: RequestInit): Promise<Response> {
  const accessToken = await session.token();
  if (!accessToken) throw new AuthError("OFFLINE");
  return call(`/v1/admin/users${path}`, { accessToken }, init);
}

export async function listPeople(): Promise<Person[]> {
  const people: Person[] = [];
  let cursor: string | null = null;
  do {
    const page = (await (await admin(cursor ? `?cursor=${encodeURIComponent(cursor)}` : "")).json()) as Schemas["AccountPage"];
    people.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  return people;
}

/** Categoría C (AGENTS.md §7): la llave nace con el formulario, así un reintento no invita dos veces. */
export const invite = async (person: Invite, key: string): Promise<void> => {
  await admin("", { method: "POST", headers: { "Idempotency-Key": key }, body: JSON.stringify(person) });
};

const at = (id: string, action = "") => `/${encodeURIComponent(id)}${action}`;
export const resend = async (id: string, key: string): Promise<void> => void (await admin(at(id, "/resend-invitation"), { method: "POST", headers: { "Idempotency-Key": key } }));
export const setEnabled = async (id: string, enabled: boolean): Promise<void> => void (await admin(at(id, enabled ? "/enable" : "/disable"), { method: "POST" }));
export const setRole = async (id: string, role: Person["role"]): Promise<void> => void (await admin(at(id, "/role"), { method: "PUT", body: JSON.stringify({ role }) }));
export const remove = async (id: string): Promise<void> => void (await admin(at(id), { method: "DELETE" }));
