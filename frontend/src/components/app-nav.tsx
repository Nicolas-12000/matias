// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Barbell } from "@phosphor-icons/react/dist/ssr/Barbell";
import { CalendarCheck } from "@phosphor-icons/react/dist/ssr/CalendarCheck";
import { ClipboardText } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { es } from "@matias/i18n";
import { Matias } from "@/components/ui/matias";
import Link from "next/link";
import { usePathname } from "next/navigation";

const t = es.app;
const ITEMS = [
  { href: "/app", label: t.nav.today, Icon: CalendarCheck },
  { href: "/app/routines", label: t.nav.routines, Icon: ClipboardText },
  { href: "/app/gym", label: t.nav.gym, Icon: Barbell },
];

/** Barra inferior en el celular; barra lateral desde 840 px (DESIGN.md §4.3). */
export function AppNav() {
  const path = usePathname();
  return (
    <nav
      aria-label={t.nav.label}
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] expanded:sticky expanded:top-0 expanded:h-dvh expanded:w-[96px] expanded:flex-col expanded:gap-8 expanded:border-t-0 expanded:border-r expanded:py-24 large:w-[208px] large:px-12"
    >
      <Link href="/" className="mb-16 hidden min-h-touch items-center gap-8 px-12 font-serif text-body tracking-[0.12em] large:flex"><Matias size={32} />{t.name}</Link>
      {ITEMS.map(({ href, label, Icon }) => {
        const current = path.replace(/\/$/, "") === href;
        return (
          <Link
            key={href} href={href} aria-current={current ? "page" : undefined}
            className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-4 text-caption expanded:flex-none large:min-h-touch large:flex-row large:justify-start large:gap-12 large:rounded-card large:px-12 large:text-label ${current ? "text-accent large:bg-surface-2" : "text-text-muted"}`}
          >
            <Icon size={24} weight={current ? "regular" : "light"} aria-hidden />
            {label}
          </Link>
        );
      })}
      <Link href="/app/about" className="hidden min-h-touch items-center justify-center text-caption text-text-muted expanded:mt-auto expanded:flex large:justify-start large:px-12">{t.nav.about}</Link>
    </nav>
  );
}
