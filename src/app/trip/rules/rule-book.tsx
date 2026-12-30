"use client";

import { Loader2 } from "lucide-react";
import { parseBlocks } from "@/lib/text-blocks";
import { useActiveTrip } from "@/lib/use-active-trip";

/** Renders the admin's Rule Book text: "# " headings, "## " subheadings, "- " bullets, "! " callouts, blank-line paragraphs. */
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

  const blocks = parseBlocks(text);
  return (
    <article className="space-y-4 px-5 py-6">
      {blocks.map((b, i) => {
        if (b.kind === "h1") return <h2 key={i} className="pt-2 font-display text-3xl text-navy">{b.text}</h2>;
        if (b.kind === "h2") return <h3 key={i} className="-mt-2 text-sm font-semibold tracking-wider text-crimson uppercase">{b.text}</h3>;
        if (b.kind === "callout")
          return (
            <p key={i} className="rounded-xl bg-crimson/10 p-4 text-center text-sm font-semibold text-crimson uppercase">
              {b.text}
            </p>
          );
        if (b.kind === "list")
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {b.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          );
        if (b.kind === "rule") return <hr key={i} className="border-navy/15" />;
        return (
          <p key={i} className="leading-relaxed whitespace-pre-line text-ink/80">
            {b.text}
          </p>
        );
      })}
    </article>
  );
}
