import { Suspense } from "react";
import { Spinner } from "@/components/ui/States";
import { MeetingView } from "./MeetingView";

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<Spinner label="Loading meeting…" />}>
      <MeetingView id={Number(id)} />
    </Suspense>
  );
}
