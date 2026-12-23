// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { notFound, usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Link } from "@/components/ui/link";
import { useSyncState } from "@/lib/sync-state";

const t = es.admin;
const TABS = [["/app/admin/users", t.tabs.people], ["/app/admin/catalog", t.tabs.catalog], ["/app/admin/routines", t.tabs.routines]] as const;

/** Marco común de administrar. Quien no administra ve lo mismo que en una dirección que no existe (REQ-ACCOUNT-9). */
export function AdminPage({ title, intro, action, children }: { title: string; intro: string; action?: ReactNode; children: ReactNode }) {
  const { account } = useSyncState();
  const path = usePathname().replace(/\/$/, "");
  if (account === undefined) return null;
  if (account?.role !== "ADMIN") notFound();
  return (
    <div className="flex w-full max-w-[1120px] flex-col gap-24">
      <BackLink href="/app/profile" name={es.profile.title} />
      <nav aria-label={t.title} className="-mx-margin flex gap-24 overflow-x-auto border-b border-border px-margin expanded:mx-0 expanded:px-0">
        {TABS.map(([href, label]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`-mb-px inline-flex min-h-touch shrink-0 items-center border-b-2 text-label ${path === href ? "border-accent" : "border-transparent text-text-muted hover:text-text"}`}>{label}</Link>
        ))}
      </nav>
      <header className="flex flex-col gap-16 medium:flex-row medium:items-end medium:justify-between">
        <div className="flex flex-col gap-8"><h1 className="text-title-1">{title}</h1><p className="max-w-[60ch] text-text-muted">{intro}</p></div>
        {action}
      </header>
      {children}
    </div>
  );
}
