"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Bell,
  Bot,
  CheckSquare,
  ClipboardPaste,
  CornerDownLeft,
  FileUp,
  HelpCircle,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Upload,
  User,
  Video,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PlatformIcon } from "@/components/meetings/PlatformIcon";
import { Avatar } from "@/components/ui/Avatar";
import { Dropdown, MenuItem, MenuLabel } from "@/components/ui/Dropdown";
import { Highlight } from "@/components/ui/Highlight";
import { popover } from "@/components/ui/motion";
import { useToast } from "@/components/ui/Toast";
import { useDebounce } from "@/hooks/useDebounce";
import { api } from "@/lib/api";
import { cn, relativeDay } from "@/lib/format";
import type { MeetingListItem, User as UserT } from "@/lib/types";
import { useApp } from "./AppContext";

type PaletteAction = "search" | "upload" | "paste" | "live" | "tasks" | "meeting";

interface PaletteItem {
  id: string;
  action: PaletteAction;
  meetingId?: number;
  label: React.ReactNode;
  hint?: string;
  icon: React.ReactNode;
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { theme, toggleTheme, openNewMeeting, dataVersion } = useApp();
  const [query, setQuery] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [user, setUser] = useState<UserT | null>(null);
  const [recent, setRecent] = useState<MeetingListItem[]>([]);
  const [matches, setMatches] = useState<{ q: string; items: MeetingListItem[] }>({ q: "", items: [] });
  const [notificationsRead, setNotificationsRead] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const debounced = useDebounce(query.trim(), 150);

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    api
      .listMeetings({ sort: "recent" })
      .then((r) => setRecent(r.items.slice(0, 5)))
      .catch(() => {});
  }, [dataVersion]);

  useEffect(() => {
    if (!debounced) return;
    let cancelled = false;
    api
      .listMeetings({ q: debounced })
      .then((r) => !cancelled && setMatches({ q: debounced, items: r.items.slice(0, 5) }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  // "/" focuses global search, like most productivity apps.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!paletteOpen) return;
    const onDown = (e: MouseEvent) => wrapRef.current && !wrapRef.current.contains(e.target as Node) && setPaletteOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [paletteOpen]);

  const close = () => {
    setPaletteOpen(false);
    inputRef.current?.blur();
  };

  const goSearch = (q: string) => {
    close();
    setQuery("");
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const openMeeting = (id: number) => {
    close();
    setQuery("");
    router.push(`/meetings/${id}`);
  };

  const q = query.trim();

  const runItem = (item: PaletteItem) => {
    switch (item.action) {
      case "search":
        return goSearch(q);
      case "meeting":
        return openMeeting(item.meetingId!);
      case "upload":
      case "paste":
        close();
        return openNewMeeting(item.action);
      case "live":
        close();
        return toast.info("The live meeting notetaker is coming soon.");
      case "tasks":
        close();
        return router.push("/tasks");
    }
  };

  const meetingItem = (m: MeetingListItem): PaletteItem => ({
    id: `m-${m.id}`,
    action: "meeting",
    meetingId: m.id,
    label: <Highlight text={m.title} query={q} />,
    hint: relativeDay(m.scheduled_at),
    icon: <PlatformIcon platform={m.platform} size="xs" />,
  });

  const matchedMeetings = q && matches.q === debounced ? matches.items : [];
  const sections: { title: string; items: PaletteItem[] }[] = q
    ? [
        {
          title: "Search",
          items: [
            {
              id: "search",
              action: "search",
              label: (
                <>
                  Search all transcripts for <span className="font-semibold text-brand">“{q}”</span>
                </>
              ),
              icon: <Search className="h-4 w-4" />,
              hint: "Enter",
            },
          ],
        },
        ...(matchedMeetings.length ? [{ title: "Meetings", items: matchedMeetings.map(meetingItem) }] : []),
      ]
    : [
        {
          title: "Quick actions",
          items: [
            { id: "upload", action: "upload", label: "Upload a transcript", icon: <FileUp className="h-4 w-4" /> },
            { id: "paste", action: "paste", label: "Paste transcript text", icon: <ClipboardPaste className="h-4 w-4" /> },
            { id: "live", action: "live", label: "Add Fireflies to a live meeting", icon: <Bot className="h-4 w-4" /> },
            { id: "tasks", action: "tasks", label: "Go to my action items", icon: <CheckSquare className="h-4 w-4" /> },
          ],
        },
        ...(recent.length ? [{ title: "Recent meetings", items: recent.map(meetingItem) }] : []),
      ];

  const flat = sections.flatMap((s) => s.items);
  const active = Math.min(cursor, Math.max(0, flat.length - 1));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((active + 1) % flat.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((active - 1 + flat.length) % flat.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (q && active === 0) goSearch(q);
      else if (flat[active]) runItem(flat[active]);
    } else if (e.key === "Escape") {
      close();
    }
  };

  const notifications = recent.slice(0, 3).map((m, i) => ({
    id: m.id,
    title:
      i === 0 ? "AI notes are ready" : m.open_action_item_count ? `${m.open_action_item_count} open action items` : "Transcript processed",
    body: m.title,
    when: relativeDay(m.scheduled_at),
  }));

  return (
    <header className="glass sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line px-4 lg:px-6">
      <button onClick={onMenu} className="rounded-lg p-2 text-muted hover:bg-surface-2 lg:hidden" aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>

      {/* Command palette search */}
      <div ref={wrapRef} className="relative max-w-xl flex-1">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (q) goSearch(q);
          }}
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
              setPaletteOpen(true);
            }}
            onFocus={() => setPaletteOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="Search meetings, transcripts or run a command…"
            aria-label="Global search"
            className="h-10 w-full rounded-xl border border-line bg-surface-2/80 pl-10 pr-12 text-[13px] placeholder:text-muted/80 transition-all focus:border-brand/50 focus:bg-surface focus:shadow-[0_0_0_4px_var(--ring)] focus:outline-none"
          />
          <kbd className="absolute right-3 top-1/2 hidden h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-md border border-line bg-surface px-1.5 text-[11px] font-semibold text-muted shadow-card sm:flex">
            /
          </kbd>
        </form>

        <AnimatePresence>
          {paletteOpen && (
            <motion.div
              variants={popover}
              initial="hidden"
              animate="show"
              exit="exit"
              style={{ transformOrigin: "top" }}
              className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
            >
              <div className="scroll-thin max-h-[60vh] overflow-y-auto p-2">
                {sections.map((section, si) => (
                  <div key={section.title}>
                    <MenuLabel>{section.title}</MenuLabel>
                    {section.items.map((item, ii) => {
                      const i = sections.slice(0, si).reduce((n, sec) => n + sec.items.length, 0) + ii;
                      return (
                        <button
                          key={item.id}
                          onMouseEnter={() => setCursor(i)}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => runItem(item)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                            i === active ? "bg-brand-50 text-ink" : "text-ink/90",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                              i === active ? "text-brand" : "text-muted",
                            )}
                          >
                            {item.icon}
                          </span>
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          {item.hint && <span className="text-[11px] text-muted">{item.hint}</span>}
                          {i === active && <CornerDownLeft className="h-3.5 w-3.5 text-muted" />}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4 border-t border-line bg-surface-2/60 px-4 py-2 text-[11px] text-muted">
                <span>
                  <kbd className="font-semibold">↑↓</kbd> navigate
                </span>
                <span>
                  <kbd className="font-semibold">↵</kbd> open
                </span>
                <span>
                  <kbd className="font-semibold">esc</kbd> close
                </span>
                <span className="ml-auto flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-brand" /> Searches every transcript
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          onClick={() => toast.info("The live meeting notetaker is coming soon.")}
          className="hidden h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-semibold shadow-card transition-colors hover:border-line-strong hover:bg-surface-2 xl:flex"
        >
          <Video className="h-4 w-4 text-brand" />
          Add to Live Meeting
        </button>
        <button
          onClick={() => openNewMeeting("upload")}
          className="brand-gradient glow-brand hidden h-9 items-center gap-2 rounded-lg px-3.5 text-[13px] font-semibold text-white transition-transform active:scale-[0.97] md:flex"
        >
          <Upload className="h-4 w-4" />
          Upload
        </button>

        <button
          onClick={toggleTheme}
          className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          aria-label="Toggle dark mode"
          title="Toggle dark mode"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={theme}
              initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </motion.span>
          </AnimatePresence>
        </button>

        <Dropdown
          className="w-80"
          trigger={({ toggle }) => (
            <button
              onClick={toggle}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
              {!notificationsRead && notifications.length > 0 && (
                <span className="pulse-dot absolute right-2 top-2 h-2 w-2 rounded-full bg-magenta ring-2 ring-surface" />
              )}
            </button>
          )}
        >
          {(closeMenu) => (
            <div>
              <div className="flex items-center justify-between px-2.5 pb-2 pt-1.5">
                <span className="text-sm font-semibold">Notifications</span>
                <button onClick={() => setNotificationsRead(true)} className="text-xs font-semibold text-brand hover:underline">
                  Mark all read
                </button>
              </div>
              {notifications.length ? (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      closeMenu();
                      setNotificationsRead(true);
                      router.push(`/meetings/${n.id}`);
                    }}
                    className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-surface-2"
                  >
                    <span className="brand-gradient mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[13px] font-semibold">
                        {n.title}
                        {!notificationsRead && <span className="h-1.5 w-1.5 rounded-full bg-magenta" />}
                      </span>
                      <span className="block truncate text-xs text-muted">{n.body}</span>
                      <span className="text-[11px] text-muted/80">{n.when}</span>
                    </span>
                  </button>
                ))
              ) : (
                <p className="px-2.5 py-6 text-center text-sm text-muted">You&apos;re all caught up.</p>
              )}
              <button
                onClick={() => {
                  closeMenu();
                  router.push("/meetings");
                }}
                className="mt-1 flex w-full items-center justify-center gap-1 border-t border-line pt-2.5 text-xs font-semibold text-muted hover:text-ink"
              >
                View notebook <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          )}
        </Dropdown>

        <Dropdown
          className="w-64"
          trigger={({ toggle, open }) => (
            <button
              onClick={toggle}
              className={cn("ml-1 flex items-center gap-2 rounded-full p-0.5 transition-shadow", open && "shadow-[0_0_0_3px_var(--ring)]")}
              aria-label="Profile menu"
            >
              <Avatar name={user?.name ?? "User"} />
            </button>
          )}
        >
          {(closeMenu) => (
            <>
              <div className="flex items-center gap-3 border-b border-line px-2.5 pb-3 pt-1.5">
                <Avatar name={user?.name ?? "User"} size="lg" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{user?.name ?? "Guest"}</div>
                  <div className="truncate text-xs text-muted">{user?.email}</div>
                  <span className="mt-1 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand">
                    Free plan
                  </span>
                </div>
              </div>
              <div className="pt-1.5">
                <MenuItem
                  icon={<User className="h-4 w-4" />}
                  onClick={() => {
                    closeMenu();
                    router.push("/settings");
                  }}
                >
                  Profile
                </MenuItem>
                <MenuItem
                  icon={<Settings className="h-4 w-4" />}
                  onClick={() => {
                    closeMenu();
                    router.push("/settings?tab=preferences");
                  }}
                >
                  Settings
                </MenuItem>
                <MenuItem
                  icon={theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  onClick={() => {
                    closeMenu();
                    toggleTheme();
                  }}
                >
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </MenuItem>
                <MenuItem
                  icon={<HelpCircle className="h-4 w-4" />}
                  onClick={() => {
                    closeMenu();
                    toast.info("Help center is coming soon.");
                  }}
                >
                  Help & support
                </MenuItem>
                <div className="my-1 border-t border-line" />
                <MenuItem
                  icon={<LogOut className="h-4 w-4" />}
                  onClick={() => {
                    closeMenu();
                    toast.info("Authentication is mocked: you're always signed in.");
                  }}
                >
                  Sign out
                </MenuItem>
              </div>
            </>
          )}
        </Dropdown>
      </div>
    </header>
  );
}
