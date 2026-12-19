"use client";

import { Loader2 } from "lucide-react";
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

  const blocks = parseRules(text);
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
        return (
          <p key={i} className="leading-relaxed whitespace-pre-line text-ink/80">
            {b.text}
          </p>
        );
      })}
    </article>
  );
}

type Block =
  | { kind: "h1" | "h2" | "callout" | "p"; text: string }
  | { kind: "list"; items: string[] };

/**
 * Line-based, so a heading, subheading, callout or bullet works on any line,
 * not only after a blank line. Plain lines next to each other form one paragraph.
 */
export function parseRules(text: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: "p", text: para.join("\n") });
    if (list.length) out.push({ kind: "list", items: list });
    para = [];
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h2 = line.match(/^##\s+(.*)$/);
    const h1 = line.match(/^#\s+(.*)$/);
    const callout = line.match(/^!\s+(.*)$/);
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (h2 || h1 || callout) {
      flush();
      out.push({ kind: h2 ? "h2" : h1 ? "h1" : "callout", text: (h2 ?? h1 ?? callout)![1] });
    } else if (bullet) {
      if (para.length) flush();
      list.push(bullet[1]);
    } else {
      if (list.length) flush();
      para.push(line);
    }
  }
  flush();
  return out;
}
