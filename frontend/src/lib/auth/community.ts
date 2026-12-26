// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import { getDb } from "@/lib/db";
import { activateRoutine, listRoutines } from "@/lib/routine-data";
import { call, session } from "./client";
import { AuthError } from "./provider";
import { pullNow } from "./start";

async function routines(path: string, init?: RequestInit): Promise<Response> {
  const accessToken = await session.token();
  if (!accessToken) throw new AuthError("OFFLINE");
  return call(`/v1/routines${path}`, { accessToken }, init);
}

export const listPublic = async (search: string, cursor: string | null): Promise<Schemas["PublicRoutinePage"]> =>
  (await routines(`/public?${new URLSearchParams({ ...(search && { q: search }), ...(cursor && { cursor }) })}`)).json() as Promise<Schemas["PublicRoutinePage"]>;
export const getPublic = async (id: string): Promise<Schemas["RoutineDetail"]> => (await routines(`/public/${id}`)).json() as Promise<Schemas["RoutineDetail"]>;

/** Copia y la trae a este dispositivo. Si no había ninguna en uso, queda en uso. */
export async function copyPublic(id: string, key: string): Promise<void> {
  const copy = (await (await routines(`/${id}/copy`, { method: "POST", headers: { "Idempotency-Key": key } })).json()) as Schemas["RoutineDetail"];
  await pullNow();
  const db = await getDb();
  if (!(await listRoutines(db)).some((r) => r.isActive)) await activateRoutine(db, copy.id);
}
