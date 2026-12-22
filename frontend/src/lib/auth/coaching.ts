// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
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
