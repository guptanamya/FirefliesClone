"use client";

import { motion } from "framer-motion";
import { Bell, Bot, CreditCard, Lock, Palette, Sparkles, User } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/layout/AppContext";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { spring } from "@/components/ui/motion";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/format";
import type { User as UserT } from "@/lib/types";

const TABS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "preferences", label: "Preferences", icon: Palette },
  { id: "notetaker", label: "Notetaker", icon: Bot },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Lock },
  { id: "billing", label: "Billing", icon: CreditCard },
] as const;
type TabId = (typeof TABS)[number]["id"];

const DEFAULT_PREFS = { autoSummary: true, emailRecap: true, compactTranscript: false };

function loadPrefs(): typeof DEFAULT_PREFS {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem("ff-prefs") ?? "{}") };
  } catch {
    return DEFAULT_PREFS;
  }
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {description && <div className="text-xs text-muted">{description}</div>}
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors",
          checked ? "brand-gradient justify-end" : "justify-start bg-line-strong",
        )}
      >
        <motion.span layout transition={spring} className="h-5 w-5 rounded-full bg-white shadow" />
      </button>
    </div>
  );
}

function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-surface-2/40 p-10 text-center">
      <span className="inline-flex items-center gap-1 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand">
        <Sparkles className="h-3 w-3" /> Coming soon
      </span>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{text}</p>
    </div>
  );
}

export function SettingsView() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { theme, setTheme } = useApp();
  const tab = (params.get("tab") as TabId) || "profile";
  const [user, setUser] = useState<UserT | null>(null);
  const [prefs, setPrefs] = useState(loadPrefs);

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => {});
  }, []);

  const updatePref = (key: keyof typeof prefs, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    localStorage.setItem("ff-prefs", JSON.stringify(next));
    toast.success("Preference saved");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">Workspace</p>
      <h1 className="mt-1 text-[28px] font-semibold tracking-tight">Settings</h1>
      <div className="mt-6 flex flex-col gap-6 md:flex-row">
        <nav className="flex shrink-0 gap-1 overflow-x-auto md:w-56 md:flex-col">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => router.replace(`/settings?tab=${id}`, { scroll: false })}
              className={cn(
                "relative flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors",
                tab === id ? "text-brand" : "text-muted hover:bg-surface hover:text-ink",
              )}
            >
              {tab === id && (
                <motion.span
                  layoutId="settings-tab"
                  transition={spring}
                  className="absolute inset-0 rounded-lg border border-line bg-surface shadow-card"
                />
              )}
              <Icon className="relative h-4 w-4" /> <span className="relative">{label}</span>
            </button>
          ))}
        </nav>

        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="flex-1 rounded-2xl border border-line bg-surface p-6 shadow-card"
        >
          {tab === "profile" && (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <Avatar name={user?.name ?? "User"} size="lg" />
                <div>
                  <div className="font-semibold">{user?.name}</div>
                  <div className="text-sm text-muted">{user?.email}</div>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name">
                  <Input defaultValue={user?.name} key={user?.name} />
                </Field>
                <Field label="Email">
                  <Input defaultValue={user?.email} key={user?.email} disabled />
                </Field>
                <Field label="Job title">
                  <Input placeholder="Product Manager" />
                </Field>
                <Field label="Time zone">
                  <Input defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone} />
                </Field>
              </div>
              <p className="text-xs text-muted">Authentication is mocked for this demo, so you are always signed in as the default user.</p>
              <Button variant="gradient" onClick={() => toast.info("Profile editing is a placeholder in this demo.")}>
                Save profile
              </Button>
            </div>
          )}

          {tab === "preferences" && (
            <div className="divide-y divide-line">
              <Toggle
                checked={theme === "dark"}
                onChange={(v) => setTheme(v ? "dark" : "light")}
                label="Dark mode"
                description="Switch between light and dark themes."
              />
              <Toggle
                checked={prefs.autoSummary}
                onChange={(v) => updatePref("autoSummary", v)}
                label="Auto-generate AI notes"
                description="Create a summary, outline and action items for new uploads."
              />
              <Toggle
                checked={prefs.emailRecap}
                onChange={(v) => updatePref("emailRecap", v)}
                label="Email recap after meetings"
                description="Placeholder. Emails are not sent in this demo."
              />
              <Toggle
                checked={prefs.compactTranscript}
                onChange={(v) => updatePref("compactTranscript", v)}
                label="Compact transcript"
                description="Show more lines on screen."
              />
            </div>
          )}

          {tab === "notetaker" && (
            <Placeholder
              title="Live meeting notetaker"
              text="A bot that auto-joins your Zoom, Google Meet and Teams calls to record and transcribe in real time."
            />
          )}
          {tab === "notifications" && (
            <Placeholder title="Notification settings" text="Choose which emails and in-app alerts you receive." />
          )}
          {tab === "security" && (
            <Placeholder title="Security & SSO" text="Password, two-factor authentication, SSO and data retention controls." />
          )}
          {tab === "billing" && (
            <div className="space-y-4">
              <div className="brand-gradient glow-brand rounded-2xl p-6 text-white">
                <div className="text-sm opacity-90">Current plan</div>
                <div className="text-2xl font-semibold">Free</div>
                <div className="mt-1 text-sm opacity-90">Unlimited transcripts · AI summaries · Global search</div>
              </div>
              <Placeholder title="Upgrade plans" text="Pro and Business plans with more storage, integrations and admin controls." />
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
