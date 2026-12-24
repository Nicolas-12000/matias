// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { es } from "@matias/i18n";
import { useState } from "react";
import { getDb } from "@/lib/db";
import type { Gym } from "@/lib/gym-data";
import { matchesSearch } from "@/lib/routine-data";

const t = es.gym;
const SEARCH_FROM = 8;

/** Los gimnasios en una lista que se desplaza: con dos o con veinte ocupa lo mismo. */
export function GymList({ gyms, current, onChosen }: { gyms: Array<Pick<Gym, "id" | "name">>; current: string | null; onChosen: () => void }) {
  const [search, setSearch] = useState("");
  const shown = gyms.filter((g) => matchesSearch(g.name, search));
  const choose = async (id: string) => { await (await getDb()).meta.put({ key: "currentGym", value: id }); onChosen(); };
  return (
    <div className="flex flex-col gap-8">
      {gyms.length >= SEARCH_FROM && (
        <input
          type="search" aria-label={t.search} placeholder={t.search} value={search} autoComplete="off" enterKeyHint="search" onChange={(e) => setSearch(e.target.value)}
          className="min-h-touch w-full rounded-field bg-surface-2 px-12 placeholder:text-text-muted"
        />
      )}
      {shown.length === 0 && <p role="status" className="py-16 text-text-muted">{t.noMatch}</p>}
      <ul className="scroll-pane flex max-h-[320px] flex-col">
        {shown.map((g) => (
          <li key={g.id} className="border-t border-border first:border-t-0">
            <button type="button" aria-current={g.id === current ? "true" : undefined} onClick={() => void choose(g.id)} className="flex min-h-[56px] w-full items-center gap-12 px-4 text-left">
              <span className="min-w-0 flex-1 truncate">{g.name}</span>
              {g.id === current && <Check size={20} className="shrink-0 text-accent" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
