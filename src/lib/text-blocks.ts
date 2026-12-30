/** Light formatting shared by the Rule Book and articles. */
export type Block = { kind: "h1" | "h2" | "callout" | "quote" | "p"; text: string } | { kind: "list"; items: string[] } | { kind: "rule" };

/**
 * "# " headings, "## " subheadings, "- " bullets, "> " quotes, "! " callouts, "---" divider.
 * Line-based, so these work on any line, not only after a blank line. Plain lines next to
 * each other form one paragraph.
 */
export function parseBlocks(text: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  let list: string[] = [];
  let quote: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: "p", text: para.join("\n") });
    if (list.length) out.push({ kind: "list", items: list });
    if (quote.length) out.push({ kind: "quote", text: quote.join("\n") });
    para = [];
    list = [];
    quote = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const h2 = line.match(/^#{2,}\s+(.*)$/);
    const h1 = line.match(/^#\s+(.*)$/);
    const callout = line.match(/^!\s+(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const quoted = line.match(/^>\s?(.*)$/);
    if (h2 || h1 || callout) {
      flush();
      out.push({ kind: h2 ? "h2" : h1 ? "h1" : "callout", text: (h2 ?? h1 ?? callout)![1] });
    } else if (/^-{3,}$/.test(line)) {
      flush();
      out.push({ kind: "rule" });
    } else if (bullet) {
      if (!list.length) flush();
      list.push(bullet[1]);
    } else if (quoted) {
      if (!quote.length) flush();
      quote.push(quoted[1]);
    } else {
      if (!para.length) flush();
      para.push(line);
    }
  }
  flush();
  return out;
}

export interface Span {
  text: string;
  style?: "bold" | "italic";
  href?: string;
}

/** **bold**, *italic* and [links](/golfer/...). Only app paths and http(s) links become links. */
export function parseInline(text: string): Span[] {
  const out: Span[] = [];
  const re = /\*\*(\S(?:.*?\S)?)\*\*|\*(\S(?:[^*]*?\S)?)\*|\[([^\]]+)\]\(((?:https?:\/\/|\/(?!\/))[^\s)]*)\)/g;
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    if (m[1]) out.push({ text: m[1], style: "bold" });
    else if (m[2]) out.push({ text: m[2], style: "italic" });
    else out.push({ text: m[3], href: m[4] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
