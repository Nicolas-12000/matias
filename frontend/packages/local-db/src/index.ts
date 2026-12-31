// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

export { databaseName, openDatabase, STORES_BY_VERSION, tableName } from "./db";
export type { EntityRow, MatiasDatabase, OutboxOperation } from "./db";
export { newId } from "./ids";
export { asksCheckIn, readCheckIns, saveCheckIn, setAsksCheckIn } from "./check-in";
export { adoptDemoData } from "./adopt";
export { applyPullPage } from "./pull";
export { dataSchemas, pullResponseSchema, syncChangeSchema } from "./schemas";
export type { EntityName, WritableEntity } from "./schemas";
export { closeIdleSessions, finishSession, moveSession, reopenSession, startSession } from "./sessions";
export { DEFAULT_SETTINGS, readSettings, saveSettings } from "./settings";
export type { ProfileSettings } from "./settings";
export { backoffDelayMs, createSyncScheduler, dismissRejected, rejectedRecords, retryRejected, runSync, withSyncLock } from "./sync-engine";
export type { RejectedRecord, SyncResult, Transport, TransportResult } from "./sync-engine";
export { deleteEntity, pendingCount, removeApplied, takeBatch, writeEntity } from "./store";
export { acceptOffer, correctSet, describeDay, discardSession, loadWorkout, logSet, openSession, planWorkWeight, removeSet, skipWarmups, suggestsDeload } from "./workout";
export type { ExerciseRow, LoggedSet, LogSet, PlannedLine, PlannedRow, SessionRow, WorkoutExercise, WorkoutRow } from "./workout";
export { adjacentWeight, TYPICAL_BARBELL } from "./weights";
