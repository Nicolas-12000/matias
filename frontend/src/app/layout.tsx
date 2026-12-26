// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { colors } from "@matias/design-tokens";
import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import { SystemFrame } from "@/components/system-frame";
import { INDEXABLE, SHARE, SITE_URL } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Se descargan en el build y se sirven desde la app: funcionan sin conexión y sin terceros.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin"] });

export const metadata: Metadata = { metadataBase: new URL(SITE_URL), title: { default: es.app.name, template: `%s · ${es.app.name}` }, description: es.app.description, applicationName: es.app.name, openGraph: SHARE, twitter: { card: "summary_large_image" }, ...(!INDEXABLE && { robots: { index: false } }), appleWebApp: { capable: true, title: es.app.shortName, statusBarStyle: "default" } };
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: colors.light.bg },
    { media: "(prefers-color-scheme: dark)", color: colors.dark.bg },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" suppressHydrationWarning className={`${inter.variable} ${newsreader.variable} antialiased`}>
      <head><script>{THEME_SCRIPT}</script></head>
      <body><SystemFrame />{children}</body>
    </html>
  );
}
