// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import type { MatiasDatabase } from "@matias/local-db";
import { es } from "@matias/i18n";
import { PushServiceError, saveReminder, type DailyReminder } from "@/lib/daily-reminder";
import { call, session } from "./client";
import { AuthError, PUSH_KEY } from "./provider";

async function notifications(path: string, init: RequestInit): Promise<Response> {
  const accessToken = await session.token();
  if (!accessToken) throw new AuthError("OFFLINE");
  return call(`/v1/notifications${path}`, { accessToken }, init);
}

const savePreferences = (localTime: string) => {
  const body: Schemas["NotificationPreferences"] = { localTime, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, enabled: true };
  return notifications("/preferences", { method: "PUT", body: JSON.stringify(body) });
};

/** Con el permiso ya dado. La suscripción se guarda al final: si algo falla, el aviso sigue apagado. */
export async function turnOn(db: MatiasDatabase, localTime: string, key: string): Promise<void> {
  // Recién abierta, la app puede estar todavía activando su service worker.
  const registration = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, fail) => setTimeout(() => fail(new PushServiceError()), 10_000))]);
  // Una suscripción vieja pudo hacerse con otra llave, y el navegador no deja mezclarlas.
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH_KEY }).catch(() => { throw new PushServiceError(); });
  const { endpoint, keys } = subscription.toJSON();
  const body: Schemas["PushSubscriptionRequest"] = { endpoint: endpoint!, p256dh: keys!.p256dh!, auth: keys!.auth! };
  await savePreferences(localTime);
  const { id } = (await (await notifications("/subscriptions", { method: "POST", headers: { "Idempotency-Key": key }, body: JSON.stringify(body) })).json()) as { id: string };
  await saveReminder(db, { id, localTime });
  // Muestra cómo se ven. Si el teléfono las tiene calladas, se nota ahora y no mañana.
  await registration.showNotification(es.push.on, { body: es.push.onBody, tag: "daily", icon: "/brand/notice-workout.png", badge: "/brand/notice-badge.png", lang: "es" }).catch(() => undefined);
}

export async function changeTime(db: MatiasDatabase, reminder: DailyReminder, localTime: string): Promise<void> {
  await savePreferences(localTime);
  await saveReminder(db, { ...reminder, localTime });
}

/** Solo este dispositivo: la hora y los avisos de los demás siguen igual. */
export async function turnOff(db: MatiasDatabase, { id }: DailyReminder): Promise<void> {
  // Primero el navegador: aunque el servidor no conteste, aquí ya no llega nada.
  await (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.unsubscribe();
  await saveReminder(db, null);
  // Si esto falla, el servicio de push responde 410 en el próximo envío y el servidor la borra.
  await notifications(`/subscriptions/${id}`, { method: "DELETE" }).catch(() => undefined);
}
