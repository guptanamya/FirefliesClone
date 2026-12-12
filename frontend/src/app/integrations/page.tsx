import { Plug } from "lucide-react";

export const metadata = { title: "Integrations · Fireflies Clone" };

const APPS = [
  { name: "Zoom", desc: "Auto-join and record Zoom calls", color: "bg-sky-500" },
  { name: "Google Meet", desc: "Capture Meet calls from your calendar", color: "bg-emerald-500" },
  { name: "Microsoft Teams", desc: "Record Teams meetings", color: "bg-indigo-500" },
  { name: "Google Calendar", desc: "Sync upcoming meetings", color: "bg-blue-500" },
  { name: "Slack", desc: "Post summaries to channels", color: "bg-fuchsia-500" },
  { name: "Salesforce", desc: "Log calls and action items to CRM", color: "bg-cyan-500" },
  { name: "HubSpot", desc: "Sync notes to contacts and deals", color: "bg-orange-500" },
  { name: "Notion", desc: "Send meeting notes to a database", color: "bg-neutral-700" },
  { name: "Asana", desc: "Turn action items into tasks", color: "bg-rose-500" },
];

export default function IntegrationsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 lg:px-8">
      <div className="flex items-center gap-3">
        <h1 className="text-[28px] font-semibold tracking-tight">Integrations</h1>
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand">Coming soon</span>
      </div>
      <p className="mt-1 text-sm text-muted">
        Connect your meeting platforms, calendar and CRM. These connectors are placeholders in this demo.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {APPS.map((a) => (
          <div
            key={a.name}
            className="group flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-pop"
          >
            <div className="flex items-center gap-3">
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-xl text-base font-bold text-white shadow-sm transition-transform group-hover:scale-105 ${a.color}`}
              >
                {a.name[0]}
              </span>
              <div>
                <div className="font-semibold">{a.name}</div>
                <div className="text-[11px] text-muted">Not connected</div>
              </div>
            </div>
            <p className="mt-3 flex-1 text-sm text-muted">{a.desc}</p>
            <button
              disabled
              className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong py-2 text-[13px] font-semibold text-muted"
            >
              <Plug className="h-4 w-4" /> Coming soon
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
