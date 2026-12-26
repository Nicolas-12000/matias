// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { es } from "@matias/i18n";
import { Link } from "@/components/ui/link";

export type Guide = (typeof es.guides.items)[number];

export const GuideList = ({ guides }: { guides: readonly Guide[] }) => (
  <ul className="border-b border-border">
    {guides.map((g) => (
      <li key={g.slug} className="border-t border-border">
        <Link href={`/guides/${g.slug}`} className="group flex items-center justify-between gap-24 py-24">
          <span className="flex flex-col gap-4">
            <span className="font-serif text-title-2 underline-offset-4 group-hover:underline">{g.title}</span>
            <span className="max-w-[60ch] text-text-muted">{g.description}</span>
          </span>
          <CaretRight size={20} aria-hidden className="shrink-0 text-text-muted transition-transform group-hover:translate-x-4" />
        </Link>
      </li>
    ))}
  </ul>
);
