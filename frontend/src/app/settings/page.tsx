import { Suspense } from "react";
import { Spinner } from "@/components/ui/States";
import { SettingsView } from "./SettingsView";

export const metadata = { title: "Settings · Fireflies Clone" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <SettingsView />
    </Suspense>
  );
}
