// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { RESERVED } from "@/lib/site";
import { useSyncState } from "@/lib/sync-state";

/** Con el sitio reservado, la app pide entrar. Una sesión vencida no cierra la puerta: esa persona ya entró y sigue entrenando (REQ-SITE-5). */
export function SessionGate({ children }: { children: ReactNode }) {
  const { account } = useSyncState();
  const router = useRouter();
  const signingIn = usePathname().startsWith("/app/sign-in");
  const closed = RESERVED && !signingIn && !account;
  useEffect(() => {
    if (closed && account === null) router.replace("/app/sign-in");
  }, [closed, account, router]);
  return closed ? null : children;
}
