import Link from "next/link";
import { parseBlocks, parseInline } from "@/lib/text-blocks";

const linkCls = "font-semibold text-crimson underline decoration-crimson/40 underline-offset-2";

function Inline({ text }: { text: string }) {
  return parseInline(text).map((s, i) => {
    if (s.href?.startsWith("/"))
      return (
        <Link key={i} href={s.href} className={linkCls}>
          {s.text}
        </Link>
      );
    if (s.href)
      return (
        <a key={i} href={s.href} target="_blank" rel="noreferrer" className={linkCls}>
          {s.text}
        </a>
      );
    if (s.style === "bold") return <strong key={i}>{s.text}</strong>;
    if (s.style === "italic") return <em key={i}>{s.text}</em>;
    return s.text;
  });
}

/** An article's text, set for reading. Formatting is described in src/lib/text-blocks.ts. */
export function ArticleBody({ text }: { text: string }) {
  return (
    <div className="space-y-4 text-[17px] leading-relaxed text-ink/90">
      {parseBlocks(text).map((b, i) => {
        switch (b.kind) {
          case "h1":
            return (
              <h2 key={i} className="pt-3 font-display text-3xl leading-none tracking-wide text-navy">
                <Inline text={b.text} />
              </h2>
            );
          case "h2":
            return (
              <h3 key={i} className="pt-1 text-lg leading-snug font-semibold text-navy">
                <Inline text={b.text} />
              </h3>
            );
          case "callout":
            return (
              <p key={i} className="rounded-xl bg-navy p-4 text-center font-semibold text-cream">
                <Inline text={b.text} />
              </p>
            );
          case "quote":
            return (
              <blockquote key={i} className="border-l-4 border-crimson pl-4 text-xl leading-snug whitespace-pre-line text-navy italic">
                <Inline text={b.text} />
              </blockquote>
            );
          case "list":
            return (
              <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-crimson">
                {b.items.map((item, j) => (
                  <li key={j}>
                    <Inline text={item} />
                  </li>
                ))}
              </ul>
            );
          case "rule":
            return <hr key={i} className="rule-double" />;
          default:
            return (
              <p key={i} className="whitespace-pre-line">
                <Inline text={b.text} />
              </p>
            );
        }
      })}
    </div>
  );
}
