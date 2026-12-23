// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

const nextConfig: NextConfig = {
  // Exportación estática: el mismo build sirve en Amplify, Vercel, Cloudflare Pages o S3 (AGENTS.md §11).
  output: "export",
  env: { NEXT_PUBLIC_SITE_MODE: process.env.SITE_MODE ?? "public" },
  // El indicador de desarrollo tapaba la barra lateral; en producción no existe.
  devIndicators: { position: "bottom-right" },
  transpilePackages: ["@matias/i18n", "@matias/engine", "@matias/local-db", "@matias/api-client", "@matias/design-tokens"],
  // Sin nonces posibles en un sitio estático: SRI pone un hash en cada script y permite un CSP estricto.
  experimental: { sri: { algorithm: "sha256" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

/** Un build mal configurado se detiene aquí: publicado, sería un sitio con enlaces a localhost o cerrado para todos (REQ-SITE). */
function checkBuild(): void {
  const { SITE_MODE = "public", NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_AUTH_URL, NEXT_PUBLIC_AUTH_CLIENT_ID } = process.env;
  if (!NEXT_PUBLIC_SITE_URL) throw new Error("NEXT_PUBLIC_SITE_URL is missing: set the public address of the site, for example https://example.com");
  if (SITE_MODE !== "public" && SITE_MODE !== "reserved") throw new Error(`SITE_MODE must be public or reserved, not ${SITE_MODE}`);
  if (SITE_MODE === "reserved" && !(NEXT_PUBLIC_API_URL && NEXT_PUBLIC_AUTH_URL && NEXT_PUBLIC_AUTH_CLIENT_ID)) throw new Error("SITE_MODE=reserved needs accounts: without them nobody could get in");
}

export default function config(phase: string): NextConfig {
  // `next typegen` declara la misma fase y no publica nada.
  if (phase === PHASE_PRODUCTION_BUILD && !process.argv.includes("typegen")) checkBuild();
  return nextConfig;
}
