"use client";

import { AnimatePresence } from "framer-motion";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { parseDate, splitList } from "@/lib/format";
import type { MeetingDetail, MeetingListItem } from "@/lib/types";

function toLocalInput(iso: string): string {
  const d = parseDate(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

interface Props {
  meeting: MeetingListItem | null;
  onClose: () => void;
  onSaved: (meeting: MeetingDetail) => void;
}

export function EditMeetingModal({ meeting, ...rest }: Props) {
  return <AnimatePresence>{meeting && <EditMeetingForm key={meeting.id} meeting={meeting} {...rest} />}</AnimatePresence>;
}

function EditMeetingForm({ meeting, onClose, onSaved }: Props & { meeting: MeetingListItem }) {
  const toast = useToast();
  const [title, setTitle] = useState(meeting.title);
  const [when, setWhen] = useState(() => toLocalInput(meeting.scheduled_at));
  const [participants, setParticipants] = useState(() => meeting.participants.map((p) => p.name).join(", "));
  const [tags, setTags] = useState(() => meeting.tags.map((t) => t.name).join(", "));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const updated = await api.updateMeeting(meeting.id, {
        title: title.trim(),
        scheduled_at: when ? new Date(when).toISOString() : undefined,
        participants: splitList(participants),
        tags: splitList(tags),
      });
      toast.success("Meeting details updated");
      onSaved(updated);
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit meeting"
      description="Update the title, time, participants and topics."
      icon={<Pencil className="h-5 w-5" />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="gradient" onClick={save} loading={saving} disabled={!title.trim()}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </Field>
        <Field label="Date & time">
          <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
        <Field label="Participants" hint="Comma-separated names">
          <Input value={participants} onChange={(e) => setParticipants(e.target.value)} />
        </Field>
        <Field label="Tags" hint="Comma-separated">
          <Input value={tags} onChange={(e) => setTags(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
