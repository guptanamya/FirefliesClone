"use client";

import { MotionConfig } from "framer-motion";
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from "react";
import { NewMeetingModal } from "@/components/meetings/NewMeetingModal";
import { ToastProvider } from "@/components/ui/Toast";
import { readPref, subscribePref, writePref } from "@/lib/localPref";

type Theme = "light" | "dark";
type NewMeetingTab = "upload" | "paste" | "manual";

interface AppState {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  /** Desktop sidebar collapsed to an icon rail. */
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  /** Opens the create/upload meeting modal from anywhere in the app. */
  openNewMeeting: (tab?: NewMeetingTab) => void;
  /** Bumped after any mutation that should refresh meeting lists. */
  dataVersion: number;
  invalidate: () => void;
}

const AppContext = createContext<AppState | null>(null);

// The theme lives on <html class="dark"> (set before paint by layout.tsx), so
// React subscribes to it as an external store instead of duplicating it.
const getTheme = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");
const getServerTheme = (): Theme => "light";
const getCollapsed = () => readPref("ff-sidebar") === "collapsed";
const getServerCollapsed = () => false;

export function AppProviders({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribePref, getTheme, getServerTheme);
  const sidebarCollapsed = useSyncExternalStore(subscribePref, getCollapsed, getServerCollapsed);
  const [modalTab, setModalTab] = useState<NewMeetingTab | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  const setTheme = useCallback((t: Theme) => {
    document.documentElement.classList.toggle("dark", t === "dark");
    writePref("ff-theme", t);
  }, []);

  const value = useMemo<AppState>(
    () => ({
      theme,
      setTheme,
      toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
      sidebarCollapsed,
      toggleSidebar: () => writePref("ff-sidebar", sidebarCollapsed ? "expanded" : "collapsed"),
      openNewMeeting: (tab = "upload") => setModalTab(tab),
      dataVersion,
      invalidate: () => setDataVersion((v) => v + 1),
    }),
    [theme, setTheme, sidebarCollapsed, dataVersion],
  );

  return (
    <AppContext.Provider value={value}>
      {/* Respects the OS "reduce motion" setting for every framer-motion animation. */}
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          {children}
          <NewMeetingModal
            open={modalTab !== null}
            initialTab={modalTab ?? "upload"}
            onClose={() => setModalTab(null)}
            onCreated={() => setDataVersion((v) => v + 1)}
          />
        </ToastProvider>
      </MotionConfig>
    </AppContext.Provider>
  );
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProviders>");
  return ctx;
}
