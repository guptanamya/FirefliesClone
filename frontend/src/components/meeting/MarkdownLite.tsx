/**
 * Renders the small markdown subset used in AI notes: "- " bullets,
 * **bold** and `code`. Anything else is shown as a paragraph.
 */
function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return (
        <strong key={i} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    if (part.startsWith("`") && part.endsWith("`"))
      return (
        <code key={i} className="rounded bg-surface-2 px-1 text-xs">
          {part.slice(1, -1)}
        </code>
      );
    return part;
  });
}

export function MarkdownLite({ source }: { source: string }) {
  const lines = source.split("\n").filter((l) => l.trim());
  const bullets = lines.every((l) => /^\s*[-*]\s/.test(l));
  if (bullets) {
    return (
      <ul className="space-y-3">
        {lines.map((l, i) => (
          <li key={i} className="flex gap-3 text-[13.5px] leading-relaxed text-ink/80">
            <span className="brand-gradient mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" />
            <span>{inline(l.replace(/^\s*[-*]\s/, ""))}</span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="space-y-2">
      {lines.map((l, i) => (
        <p key={i} className="text-sm leading-relaxed text-ink/85">
          {inline(l.replace(/^\s*[-*]\s/, "• "))}
        </p>
      ))}
    </div>
  );
}
