import { FileUp, Video } from "lucide-react";
import { cn } from "@/lib/format";

const PLATFORMS: Record<string, { label: string; short: string; className: string; dot: string }> = {
  zoom: {
    label: "Zoom",
    short: "Zoom",
    className: "bg-sky-50 text-sky-600 ring-sky-100 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/20",
    dot: "bg-sky-500",
  },
  meet: {
    label: "Google Meet",
    short: "Meet",
    className: "bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20",
    dot: "bg-emerald-500",
  },
  teams: {
    label: "MS Teams",
    short: "Teams",
    className: "bg-indigo-50 text-indigo-600 ring-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20",
    dot: "bg-indigo-500",
  },
  upload: { label: "Upload", short: "Upload", className: "bg-brand-50 text-brand ring-brand-100", dot: "bg-brand" },
};

export function platformLabel(platform: string) {
  return PLATFORMS[platform]?.label ?? "Upload";
}

export function PlatformIcon({ platform, size = "md" }: { platform: string; size?: "xs" | "sm" | "md" }) {
  const p = PLATFORMS[platform] ?? PLATFORMS.upload;
  const Icon = platform === "upload" ? FileUp : Video;
  const box = { xs: "h-7 w-7 rounded-lg", sm: "h-9 w-9 rounded-xl", md: "h-11 w-11 rounded-xl" }[size];
  const icon = { xs: "h-3.5 w-3.5", sm: "h-4 w-4", md: "h-5 w-5" }[size];
  return (
    <span title={p.label} className={cn("flex shrink-0 items-center justify-center ring-1", p.className, box)}>
      <Icon className={icon} />
    </span>
  );
}

/** Small "● Zoom" pill. */
export function PlatformBadge({ platform }: { platform: string }) {
  const p = PLATFORMS[platform] ?? PLATFORMS.upload;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
      <span className={cn("h-1.5 w-1.5 rounded-full", p.dot)} />
      {p.short}
    </span>
  );
}
