// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import type { MatiasDatabase, OutboxOperation } from "./db";
import { applyPullPage } from "./pull";
import { removeApplied, takeBatch } from "./store";

type PushResult = Schemas["SyncPushResponse"]["results"][number];

/** Lo que el sync necesita de la red; la web lo implementa con fetch, las pruebas con dobles. */
export type Transport = {
  push(operations: OutboxOperation[]): Promise<TransportResult<PushResult[]>>;
  pull(cursor: string | null): Promise<TransportResult<unknown>>;
};
export type TransportResult<T> =
  | { kind: "ok"; body: T }
  | { kind: "retry"; retryAfterSeconds?: number } // red caída, 429, 5xx o 503
  | { kind: "auth" } // 401: la sesión venció; lo registrado sigue en el celular
  | { kind: "update" }; // 426: hay que actualizar la app; la outbox se conserva

export type SyncResult =
  | { status: "done"; pushed: number; rejected: number }
  | { status: "waiting"; until: number }
  | { status: "auth" }
  | { status: "update" };

/**
 * `pull: false` solo envía: tras cada serie no hace falta preguntar si hay algo nuevo.
 * `manual`: lo pidió la persona; se salta la pausa propia, nunca la que pidió el servidor.
 */
export type SyncOptions = { now: () => number; random: () => number; pull?: boolean; manual?: boolean };

const BATCH_SIZE = 100;
const BACKOFF_FROM_FAILURES = 3;
const BACKOFF_FIRST_MS = 5_000;
const BACKOFF_FACTOR = 3;
const BACKOFF_MAX_MS = 15 * 60_000;
const JITTER_SHARE = 0.2;

type Backoff = { failures: number; nextAttemptAt: number; serverUntil?: number };
const NO_BACKOFF: Backoff = { failures: 0, nextAttemptAt: 0 };

/** 5 s, 15 s, 45 s… hasta 15 min tras 3 fallos seguidos, más hasta 20 % de margen aleatorio. */
export function backoffDelayMs(failures: number, random: number): number {
  if (failures < BACKOFF_FROM_FAILURES) return 0;
  const base = Math.min(BACKOFF_FIRST_MS * BACKOFF_FACTOR ** (failures - BACKOFF_FROM_FAILURES), BACKOFF_MAX_MS);
  return Math.round(base * (1 + JITTER_SHARE * random));
}

// El estado vive en IndexedDB: recargar la página no salta la espera ni el Retry-After.
const readBackoff = async (db: MatiasDatabase): Promise<Backoff> => ((await db.meta.get("backoff"))?.value as Backoff | undefined) ?? NO_BACKOFF;
const writeBackoff = (db: MatiasDatabase, value: Backoff) => db.meta.put({ key: "backoff", value });

async function recordFailure(db: MatiasDatabase, previous: Backoff, retryAfterSeconds: number | undefined, o: SyncOptions): Promise<SyncResult> {
  const failures = previous.failures + 1;
  const server = retryAfterSeconds === undefined ? 0 : Math.round(retryAfterSeconds * 1000 * (1 + JITTER_SHARE * o.random()));
  const until = o.now() + Math.max(server, backoffDelayMs(failures, o.random()));
  await writeBackoff(db, { failures, nextAttemptAt: until, serverUntil: o.now() + server });
  return { status: "waiting", until };
}

type RejectedRecord = { opId: string; code: string | undefined; errorId: string | undefined; at: number };
// shortcut: la lista de rechazadas guarda solo las últimas 50, hasta que exista la pantalla de "no se pudo guardar".
async function keepRejected(db: MatiasDatabase, results: PushResult[], at: number): Promise<number> {
  const rejected = results.filter((r) => r.status === "REJECTED");
  if (rejected.length === 0) return 0;
  const previous = ((await db.meta.get("rejected"))?.value as RejectedRecord[] | undefined) ?? [];
  const added = rejected.map((r) => ({ opId: r.opId, code: r.code, errorId: r.errorId, at }));
  await db.meta.put({ key: "rejected", value: [...previous, ...added].slice(-50) });
  return rejected.length;
}

/** Envía la outbox por lotes y luego trae los cambios. Nunca descarta una operación que no se confirmó. */
export async function runSync(db: MatiasDatabase, transport: Transport, options: SyncOptions): Promise<SyncResult> {
  const backoff = await readBackoff(db);
  const until = options.manual ? (backoff.serverUntil ?? 0) : backoff.nextAttemptAt;
  if (options.now() < until) return { status: "waiting", until };

  let pushed = 0;
  let rejected = 0;
  for (let batch = await takeBatch(db, BATCH_SIZE); batch.length > 0; batch = await takeBatch(db, BATCH_SIZE)) {
    const response = await transport.push(batch);
    if (response.kind === "auth" || response.kind === "update") return { status: response.kind };
    if (response.kind === "retry") return recordFailure(db, backoff, response.retryAfterSeconds, options);
    await removeApplied(db, response.body.map((r) => r.opId));
    rejected += await keepRejected(db, response.body, options.now());
    pushed += response.body.length;
  }

  for (let hasMore = options.pull ?? true; hasMore; ) {
    const cursor = ((await db.meta.get("cursor"))?.value as string | undefined) ?? null;
    const response = await transport.pull(cursor);
    if (response.kind === "auth" || response.kind === "update") return { status: response.kind };
    if (response.kind === "retry") return recordFailure(db, backoff, response.retryAfterSeconds, options);
    hasMore = (await applyPullPage(db, response.body)).hasMore;
  }

  await writeBackoff(db, NO_BACKOFF);
  return { status: "done", pushed, rejected };
}

// Forma mínima de `navigator.locks`; la web pasa el real y las pruebas un doble.
type LockManagerLike = {
  request<R>(name: string, options: { ifAvailable: true }, callback: (lock: object | null) => Promise<R>): Promise<R>;
};

/** Un solo sync a la vez en todo el navegador (Web Locks): si otra pestaña lo tiene, no se espera ni se duplica. */
export async function withSyncLock<T>(
  run: () => Promise<T>,
  locks: LockManagerLike,
): Promise<{ ran: false } | { ran: true; value: T }> {
  return locks.request("matias-sync", { ifAvailable: true }, async (lock) => (lock ? { ran: true as const, value: await run() } : { ran: false as const }));
}

const QUIET_MS = 2_000;
const MAX_WAIT_MS = 10_000;

/** Agrupa cambios seguidos: espera 2 s sin cambios o 10 s como máximo y lanza una sola corrida. */
export function createSyncScheduler(run: () => void): { schedule: () => void; cancel: () => void } {
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let ceiling: ReturnType<typeof setTimeout> | undefined;
  const fire = () => {
    clearTimeout(quiet);
    clearTimeout(ceiling);
    quiet = ceiling = undefined;
    run();
  };
  return {
    schedule() {
      clearTimeout(quiet);
      quiet = setTimeout(fire, QUIET_MS);
      ceiling ??= setTimeout(fire, MAX_WAIT_MS);
    },
    cancel() {
      clearTimeout(quiet);
      clearTimeout(ceiling);
      quiet = ceiling = undefined;
    },
  };
}
