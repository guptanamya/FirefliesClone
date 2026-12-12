import { avatarColor, cn, initials } from "@/lib/format";
import type { Person } from "@/lib/types";

export function Avatar({ name, size = "md", className }: { name: string; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const sizes = { xs: "h-5 w-5 text-[9px]", sm: "h-6 w-6 text-[10px]", md: "h-8 w-8 text-xs", lg: "h-11 w-11 text-sm" };
  return (
    <span
      title={name}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ring-2 ring-surface",
        avatarColor(name),
        sizes[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Overlapping avatars; each one lifts and shows the person's name on hover. */
export function AvatarStack({ people, max = 4, size = "sm" }: { people: Person[]; max?: number; size?: "xs" | "sm" | "md" }) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className="flex items-center -space-x-1.5">
      {shown.map((p) => (
        <span key={p.id} className="group/av relative transition-transform duration-150 hover:z-10 hover:-translate-y-0.5">
          <Avatar name={p.name} size={size} />
          <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#17142b] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover/av:opacity-100">
            {p.name}
          </span>
        </span>
      ))}
      {extra > 0 && (
        <span
          title={people
            .slice(max)
            .map((p) => p.name)
            .join(", ")}
          className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-surface-3 px-1 text-[10px] font-semibold text-muted ring-2 ring-surface"
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
