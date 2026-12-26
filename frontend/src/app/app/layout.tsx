// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Metadata } from "next";
import { SaveErrorNotice } from "@/components/save-error-notice";
import { AppNav } from "@/components/app-nav";
import { SessionGate } from "@/components/account/session-gate";
import { SyncAgent } from "@/components/account/sync-agent";
import { ServiceWorker } from "@/components/service-worker";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-dvh flex-col large:flex-row">
      <AppNav />
      <main className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-1 flex-col px-margin pt-[max(16px,env(safe-area-inset-top))] pb-[calc(80px+env(safe-area-inset-bottom))] medium:py-24 large:py-32"><SaveErrorNotice /><SyncAgent /><SessionGate>{children}</SessionGate></main>
      {/* Solo aquí: quien mira la portada no descarga la app entera. */}
      <ServiceWorker />
    </div>
  );
}
