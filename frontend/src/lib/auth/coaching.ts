// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import type { MatiasDatabase } from "@matias/local-db";
import type { CoachMark } from "@/lib/last-change";
import { call, session } from "./client";
import { AuthError } from "./provider";

export type Link = Schemas["CoachingLink"];
export type Change = Schemas["CoachChange"];

async function coaching(path: string, init?: RequestInit): Promise<Response> {
  const accessToken = await session.token();
  if (!accessToken) throw new AuthError("OFFLINE");
  return call(`/v1/coaching${path}`, { accessToken }, init);
}
const once = (key: string, body?: unknown): RequestInit => ({ method: "POST", headers: { "Idempotency-Key": key }, ...(body !== undefined && { body: JSON.stringify(body) }) });

export const listLinks = async (): Promise<Link[]> => ((await (await coaching("/links")).json()) as Schemas["CoachingLinks"]).links;
export const listChanges = async (cursor: string | null): Promise<Schemas["CoachChangePage"]> =>
  (await coaching(`/changes${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`)).json() as Promise<Schemas["CoachChangePage"]>;
export const createCode = async (key: string): Promise<Schemas["InviteCode"]> => (await coaching("/invite-code", once(key))).json() as Promise<Schemas["InviteCode"]>;
export const redeemCode = async (code: string, key: string): Promise<void> => void (await coaching("/links", once(key, { code })));
export const acceptLink = async (id: string, authorizationVersion: string): Promise<void> =>
  void (await coaching(`/links/${id}/accept`, { method: "POST", body: JSON.stringify({ authorizationVersion }) }));
export const endLink = async (id: string): Promise<void> => void (await coaching(`/links/${id}`, { method: "DELETE" }));

/** Una petición por visita a Rutinas y no más de una cada 15 minutos: no es un sondeo (REQ-COACH-7). */
const CHECK_EVERY_MS = 15 * 60_000;
let checkedAt = -Infinity;
export async function refreshCoachChange(db: MatiasDatabase): Promise<void> {
  if (Date.now() - checkedAt < CHECK_EVERY_MS) return;
  checkedAt = Date.now();
  const { items: [last] } = await listChanges(null);
  if (last) await db.meta.put({ key: "coachChange", value: { name: last.coachName, at: last.changedAt } satisfies CoachMark });
}
