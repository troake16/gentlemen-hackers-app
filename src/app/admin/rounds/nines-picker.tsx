"use client";

import { useState } from "react";
import { Button, Field, inputCls } from "@/components/admin/ui";
import type { CourseNine, Tee } from "@/lib/db";
import { buildComboTee, comboTeeName, sharedTeeNames } from "@/lib/nines";

/** Multi-nine courses: the admin picks which two nines (and in what order) and the tee set on the day. */
export function NinesPicker({
  nines,
  current,
  onUse,
}: {
  nines: CourseNine[];
  current: Tee | undefined;
  onUse: (front: CourseNine, back: CourseNine, tee: string) => Promise<void>;
}) {
  const teeNames = sharedTeeNames(nines);
  const initial = (() => {
    for (const f of nines)
      for (const b of nines)
        for (const t of teeNames) if (f.id !== b.id && current?.name === comboTeeName(f, b, t)) return { f: f.id, b: b.id, t };
    return { f: nines[0].id, b: nines[1].id, t: teeNames.includes("Back") ? "Back" : (teeNames[0] ?? "") };
  })();
  const [frontId, setFrontId] = useState(initial.f);
  const [backId, setBackId] = useState(initial.b);
  const [tee, setTee] = useState(initial.t);
  const [saving, setSaving] = useState(false);
  const front = nines.find((n) => n.id === frontId)!;
  const back = nines.find((n) => n.id === backId)!;
  const chosen = frontId !== backId && tee ? comboTeeName(front, back, tee) : null;
  const yards = chosen ? buildComboTee(front, back, tee).yardage?.reduce((s, y) => s + y, 0) : null;

  return (
    <div className="space-y-2 rounded-lg bg-parchment/60 p-3">
      <p className="text-xs font-semibold text-navy">Which nines today?</p>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Front 9">
          <select className={`${inputCls} text-sm`} value={frontId} onChange={(e) => setFrontId(e.target.value)}>
            {nines.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Back 9">
          <select className={`${inputCls} text-sm`} value={backId} onChange={(e) => setBackId(e.target.value)}>
            {nines.map((n) => (
              <option key={n.id} value={n.id} disabled={n.id === frontId}>
                {n.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tees">
          <select className={`${inputCls} text-sm`} value={tee} onChange={(e) => setTee(e.target.value)}>
            {teeNames.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {chosen && current?.name === chosen ? (
        <p className="text-xs text-ink/60">Playing {chosen}{yards ? ` (${yards.toLocaleString()} yds)` : ""}.</p>
      ) : (
        <Button
          className="w-full"
          disabled={!chosen || saving}
          onClick={async () => {
            setSaving(true);
            await onUse(front, back, tee);
            setSaving(false);
          }}
        >
          {chosen ? `Use ${chosen}${yards ? ` (${yards.toLocaleString()} yds)` : ""}` : "Pick two different nines"}
        </Button>
      )}
    </div>
  );
}
