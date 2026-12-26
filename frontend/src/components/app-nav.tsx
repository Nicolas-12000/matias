// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ChartLine } from "@phosphor-icons/react/dist/ssr/ChartLine";
import { CalendarCheck } from "@phosphor-icons/react/dist/ssr/CalendarCheck";
import { ClipboardText } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { HardDrive } from "@phosphor-icons/react/dist/ssr/HardDrive";
import { SignIn } from "@phosphor-icons/react/dist/ssr/SignIn";
import { UserCircle } from "@phosphor-icons/react/dist/ssr/UserCircle";
import { es } from "@matias/i18n";
import { Notices } from "@/components/notices";
import { SyncButton } from "@/components/account/sync-button";
import { ACCOUNTS_ENABLED } from "@/lib/auth/provider";
import { useSyncState } from "@/lib/sync-state";
import { Wordmark } from "@/components/ui/matias";
import { Link } from "@/components/ui/link";
import { usePathname } from "next/navigation";

const t = es.app;
const cardRow = "flex min-h-[56px] w-full items-center gap-12 px-12 py-8 text-left text-label transition-colors duration-[120ms] hover:bg-surface-2";
// Celular: abajo, con ícono y nombre. Tablet: arriba, solo el nombre. Computador: a la izquierda, con los dos.
const itemClass = "tap flex min-h-[56px] flex-1 flex-col items-center justify-center gap-4 text-caption medium:min-h-touch medium:flex-none medium:flex-row medium:rounded-card medium:px-12 medium:text-label expanded:px-16 large:justify-start large:gap-12 large:px-12";
const ITEMS: Array<{ href: string; label: string; Icon: typeof CalendarCheck; also: string[] }> = [
  { href: "/app", label: t.nav.today, Icon: CalendarCheck, also: [] },
  { href: "/app/routines", label: t.nav.routines, Icon: ClipboardText, also: ["/app/exercises"] },
  { href: "/app/progress", label: t.nav.progress, Icon: ChartLine, also: [] },
  // El gimnasio se abre desde Perfil: su pestaña sigue marcada ahí.
  { href: "/app/profile", label: t.nav.profile, Icon: UserCircle, also: ["/app/gym", "/app/sign-in", "/app/coaches", "/app/coaches/athlete", "/app/admin/users", "/app/admin/catalog", "/app/admin/routines"] },
];

/** Barra inferior en el celular; barra superior desde 600 px y lateral desde 1200 px (DESIGN.md §4.3). */
export function AppNav() {
  const sync = useSyncState();
  const signedOut = ACCOUNTS_ENABLED && sync.account === null;
  // Sin tarjeta en la barra, el plan B está en Perfil: el punto lleva hasta él (REQ-SIGNIN-13).
  const stuck = Boolean(sync.account) && (["auth", "update", "error"].includes(sync.status) || (sync.pending > 0 && ["waiting", "offline"].includes(sync.status)));
  const path = usePathname().replace(/\/$/, "");
  // Entrar es una sola tarea: la pantalla trae su propia salida (REQ-SIGNIN-12).
  if (path === "/app/sign-in") return null;
  return (
    <nav
      aria-label={t.nav.label}
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] medium:sticky medium:top-0 medium:bottom-auto medium:items-center medium:gap-4 medium:border-t-0 medium:border-b medium:px-margin medium:pt-[max(8px,env(safe-area-inset-top))] medium:pb-8 large:h-dvh large:w-[224px] large:shrink-0 large:flex-col large:items-stretch large:gap-8 large:border-r large:border-b-0 large:px-12 large:py-24"
    >
      <Link href="/" className="mr-12 hidden min-h-touch items-center px-4 medium:flex large:mr-0 large:mb-16"><Wordmark size={30} className="text-title-2 medium:max-expanded:[&>.wordmark]:sr-only" /></Link>
      {ITEMS.map(({ href, label, Icon, also }) => {
        const here = path === href;
        const current = here || also.includes(path);
        return (
          <Link
            key={href} href={href} aria-current={here ? "page" : current ? "true" : undefined}
            className={`${itemClass} ${current ? "text-accent medium:bg-surface-2" : "text-text-muted hover:text-text"}`}
          >
            <span className="relative medium:max-large:hidden">
              <Icon size={24} weight={current ? "regular" : "light"} aria-hidden />
              {stuck && href === "/app/profile" && <span className="absolute top-0 right-0 size-8 rounded-full bg-accent medium:hidden" />}
            </span>
            {label}
          </Link>
        );
      })}
      <Notices className={`${itemClass} medium:max-large:ml-auto`} />
      {sync.account ? <SyncButton compact className="hidden min-h-touch min-w-touch items-center justify-center gap-8 rounded-card border border-border px-12 text-label medium:max-large:flex" />
        : signedOut && <Link href="/app/sign-in" className="outlined hidden min-h-touch shrink-0 items-center rounded-card border border-accent px-16 text-label text-accent medium:max-large:inline-flex">{es.account.signIn}</Link>}
      {sync.account ? (
        <SyncButton className={`${cardRow} mt-auto hidden! rounded-card border border-border large:flex!`} />
      ) : (
        <Link href={signedOut ? "/app/sign-in" : "/app/profile#data"} className={`${cardRow} mt-auto hidden! rounded-card border border-border large:flex!`}>
          {signedOut ? <SignIn size={24} weight="light" className="shrink-0" aria-hidden /> : <HardDrive size={24} weight="light" className="shrink-0 text-text-muted" aria-hidden />}
          <span className="flex flex-col">{signedOut ? es.account.signIn : t.nav.data}<span className="text-caption text-text-muted">{t.nav.dataWhere}</span></span>
        </Link>
      )}
    </nav>
  );
}
