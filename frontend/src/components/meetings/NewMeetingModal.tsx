"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ClipboardPaste, FileText, FileUp, PenLine, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ease } from "@/components/ui/motion";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { cn, splitList } from "@/lib/format";

type Tab = "upload" | "paste" | "manual";

const TABS = [
  { id: "upload" as const, label: "Upload file", icon: FileUp },
  { id: "paste" as const, label: "Paste transcript", icon: ClipboardPaste },
  { id: "manual" as const, label: "Create manually", icon: PenLine },
];

const SAMPLE = `[00:00] Jamie Lee: Thanks for joining. Let's review the website redesign timeline.
[00:08] Sam Ortiz: The homepage mockups are done. I'll share them with the team by Thursday.
[00:17] Jamie Lee: Great. We need to finalize the hosting provider before the launch.
[00:24] Sam Ortiz: I will follow up with two vendors for pricing this week.`;

function nowLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

interface Props {
  open: boolean;
  initialTab: Tab;
  onClose: () => void;
  onCreated: () => void;
}

/** Form state lives in an inner component that mounts fresh each time the modal opens. */
export function NewMeetingModal(props: Props) {
  return <AnimatePresence>{props.open && <NewMeetingForm key="new-meeting" {...props} />}</AnimatePresence>;
}

function NewMeetingForm({ initialTab, onClose, onCreated }: Props) {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState(nowLocal);
  const [participants, setParticipants] = useState("");
  const [tags, setTags] = useState("");
  const [transcript, setTranscript] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!/\.(txt|vtt|json)$/i.test(f.name)) {
      toast.error("Please choose a .txt, .vtt or .json transcript");
      return;
    }
    setFile(f);
  };

  const canSubmit =
    (tab === "upload" && !!file) || (tab === "paste" && transcript.trim() && title.trim()) || (tab === "manual" && title.trim());

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    const scheduled_at = when ? new Date(when).toISOString() : undefined;
    try {
      const meeting =
        tab === "upload"
          ? await api.uploadMeeting(file!, { title, participants, tags, scheduled_at })
          : await api.createMeeting({
              title,
              scheduled_at,
              participants: splitList(participants),
              tags: splitList(tags),
              transcript_text: tab === "paste" ? transcript : undefined,
            });
      toast.success(
        meeting.segments.length
          ? `"${meeting.title}" created with ${meeting.segments.length} transcript lines and AI notes`
          : `"${meeting.title}" created`,
      );
      onCreated();
      onClose();
      router.push(`/meetings/${meeting.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="Add a meeting"
      description="Upload or paste a transcript. Fireflies generates AI notes, an outline and action items."
      icon={<Sparkles className="h-5 w-5" />}
      size="lg"
      footer={
        <>
          <span className="mr-auto hidden items-center gap-1.5 text-xs text-muted sm:flex">
            <Sparkles className="h-3.5 w-3.5 text-brand" /> Speakers are detected automatically
          </span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="gradient" onClick={submit} loading={saving} disabled={!canSubmit}>
            {tab === "manual" ? "Create meeting" : "Transcribe & summarize"}
          </Button>
        </>
      }
    >
      <Tabs layoutId="new-meeting-tab" variant="pill" className="mb-5" tabs={TABS} value={tab} onChange={setTab} />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0, transition: ease }}
          exit={{ opacity: 0, y: -6, transition: { duration: 0.1 } }}
        >
          {tab === "upload" && (
            <motion.div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pickFile(e.dataTransfer.files[0]);
              }}
              onClick={() => fileRef.current?.click()}
              animate={{ scale: dragging ? 1.015 : 1 }}
              className={cn(
                "relative mb-5 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors",
                dragging
                  ? "border-brand bg-brand-50"
                  : file
                    ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-500/40 dark:bg-emerald-500/5"
                    : "border-line-strong hover:border-brand/60 hover:bg-surface-2",
              )}
            >
              <div className="dot-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse,black,transparent_70%)]" />
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.vtt,.json"
                className="hidden"
                onChange={(e) => pickFile(e.target.files?.[0])}
              />
              <AnimatePresence mode="wait" initial={false}>
                {file ? (
                  <motion.div
                    key="file"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="relative flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-card"
                  >
                    <FileText className="h-5 w-5 text-brand" />
                    <div className="text-left">
                      <div className="text-sm font-semibold">{file.name}</div>
                      <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" /> Ready · {(file.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setFile(null);
                      }}
                      className="ml-2 rounded-md p-1 text-muted hover:bg-surface-2 hover:text-ink"
                      aria-label="Remove file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="relative flex flex-col items-center"
                  >
                    <motion.div
                      animate={dragging ? { y: -6, scale: 1.08 } : { y: [0, -4, 0] }}
                      transition={
                        dragging ? { type: "spring", stiffness: 400, damping: 18 } : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
                      }
                      className="brand-gradient glow-brand mb-4 flex h-12 w-12 items-center justify-center rounded-2xl text-white"
                    >
                      <FileUp className="h-6 w-6" />
                    </motion.div>
                    <p className="text-sm font-semibold">{dragging ? "Drop to upload" : "Drag & drop a transcript, or click to browse"}</p>
                    <p className="mt-1 text-xs text-muted">.txt (Speaker: text) · .vtt (WebVTT) · .json · up to 2 MB</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {tab === "paste" && (
            <div className="mb-5">
              <Field label="Transcript" hint="One line per utterance: “Speaker: text”. Timestamps like [00:01:23] are optional.">
                <Textarea
                  rows={8}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder={SAMPLE}
                  className="font-mono text-xs leading-relaxed"
                />
              </Field>
              {!transcript && (
                <button
                  onClick={() => {
                    setTranscript(SAMPLE);
                    setTitle((t) => t || "Website Redesign Sync");
                  }}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  <Sparkles className="h-3 w-3" /> Use sample transcript
                </button>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Meeting title" hint={tab === "upload" ? "Leave empty to use the file name" : undefined}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Weekly product sync" autoFocus />
          </Field>
        </div>
        <Field label="Date & time">
          <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
        <Field label="Topics" hint="Comma-separated">
          <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="product, planning" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Participants" hint="Comma-separated. Speakers found in the transcript are added automatically.">
            <Input value={participants} onChange={(e) => setParticipants(e.target.value)} placeholder="Alex Morgan, Priya Sharma" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
