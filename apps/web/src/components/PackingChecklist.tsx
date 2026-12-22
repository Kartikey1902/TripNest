'use client';

import React, { useMemo, useState } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { getPackingChecklist, type Destination, type TravelStyle } from '@tripnest/shared';

interface Props {
  destination: Destination;
  travelStyle?: TravelStyle;
}

export function PackingChecklist({ destination, travelStyle }: Props) {
  const groups = useMemo(
    () => getPackingChecklist(destination, travelStyle),
    [destination, travelStyle]
  );
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const totalItems = groups.reduce((s, g) => s + g.items.length, 0);
  const checkedCount = Object.values(checked).filter(Boolean).length;
  const pct = totalItems > 0 ? Math.round((checkedCount / totalItems) * 100) : 0;

  const toggle = (key: string) => {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-forest">
            Packing &amp; Permit Checklist for {destination.name}
          </h3>
          <p className="text-xs text-ink-muted">
            Tailored to season, terrain &amp; permit requirements — tap items to tick them off.
          </p>
        </div>
        <span className="rounded-full bg-sage px-3 py-1 text-xs font-bold text-forest">
          {checkedCount} / {totalItems} packed ({pct}%)
        </span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-sage">
        <div
          className="h-full rounded-full bg-forest transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-3">
        {groups.map((group) => (
          <div key={group.category} className="rounded-xl bg-sage/40 p-3.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-forest">
              {group.category}
            </h4>
            <ul className="mt-2.5 space-y-2">
              {group.items.map((item) => {
                const key = `${group.category}:${item}`;
                const done = Boolean(checked[key]);
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => toggle(key)}
                      className="flex w-full items-start gap-2 text-left text-xs leading-snug transition hover:text-forest"
                    >
                      {done ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted/70" />
                      )}
                      <span className={done ? 'text-ink-muted line-through' : 'text-ink'}>
                        {item}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
