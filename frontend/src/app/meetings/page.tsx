import { Suspense } from "react";
import { Spinner } from "@/components/ui/States";
import { MeetingsLibrary } from "./MeetingsLibrary";

export const metadata = { title: "Meetings · Fireflies Clone" };

export default function MeetingsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <MeetingsLibrary />
    </Suspense>
  );
}
