import { escapeRegExp } from "@/lib/format";

interface HighlightProps {
  text: string;
  query: string;
  /** Index (within this text) of the match to emphasise, if any. */
  activeIndex?: number;
}

/** Wraps case-insensitive matches of `query` in <mark>. */
export function Highlight({ text, query, activeIndex = -1 }: HighlightProps) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const parts = text.split(new RegExp(`(${escapeRegExp(q)})`, "gi"));
  let matchNo = -1;
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return part;
        matchNo++;
        return (
          <mark key={i} className={matchNo === activeIndex ? "active" : undefined} data-active={matchNo === activeIndex || undefined}>
            {part}
          </mark>
        );
      })}
    </>
  );
}

export function countMatches(text: string, query: string): number {
  const q = query.trim();
  if (!q) return 0;
  return (text.match(new RegExp(escapeRegExp(q), "gi")) || []).length;
}
