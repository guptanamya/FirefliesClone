import { X } from "lucide-react";
import { cn, TAG_STYLES } from "@/lib/format";

interface TagChipProps {
  name: string;
  color?: string;
  onClick?: () => void;
  onRemove?: () => void;
  active?: boolean;
}

export function TagChip({ name, color = "violet", onClick, onRemove, active }: TagChipProps) {
  const Comp = onClick ? "button" : "span";
  return (
    <Comp
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-all",
        TAG_STYLES[color] ?? TAG_STYLES.violet,
        active && "ring-2 ring-brand",
        onClick && "hover:-translate-y-px hover:shadow-sm",
      )}
    >
      <span className="opacity-60">#</span>
      {name}
      {onRemove && (
        <X
          className="ml-0.5 h-3 w-3 cursor-pointer opacity-70 hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        />
      )}
    </Comp>
  );
}
