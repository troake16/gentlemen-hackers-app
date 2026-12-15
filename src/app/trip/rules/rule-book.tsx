"use client";

import { Loader2 } from "lucide-react";
import { useActiveTrip } from "@/lib/use-active-trip";

/** Renders the admin's Rule Book text: "# " headings, "- " bullets, "!" callouts, blank-line paragraphs. */
export function RuleBook() {
  const trip = useActiveTrip();
  if (trip === undefined) {
    return (
      <p className="flex justify-center py-10 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }
  const text = trip?.rules_md?.trim();
  if (!text) return <p className="px-5 py-8 text-center text-ink/60">The admin hasn&apos;t written this year&apos;s rules yet.</p>;

  const blocks = text.split(/\n\s*\n/);
  return (
    <article className="space-y-4 px-5 py-6">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (block.startsWith("# ")) return <h2 key={i} className="pt-2 font-display text-3xl text-navy">{block.slice(2)}</h2>;
        if (block.startsWith("## ")) return <h3 key={i} className="text-sm font-semibold tracking-wider text-crimson uppercase">{block.slice(3)}</h3>;
        if (block.startsWith("! "))
          return (
            <p key={i} className="rounded-xl bg-crimson/10 p-4 text-center text-sm font-semibold text-crimson uppercase">
              {block.slice(2)}
            </p>
          );
        if (lines.every((l) => l.startsWith("- ")))
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {lines.map((l, j) => (
                <li key={j}>{l.slice(2)}</li>
              ))}
            </ul>
          );
        return (
          <p key={i} className="leading-relaxed whitespace-pre-line text-ink/80">
            {block}
          </p>
        );
      })}
    </article>
  );
}
