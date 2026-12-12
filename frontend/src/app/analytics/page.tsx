import { BarChart3 } from "lucide-react";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata = { title: "Analytics · Fireflies Clone" };

export default function AnalyticsPage() {
  return (
    <ComingSoon
      icon={<BarChart3 className="h-8 w-8" />}
      title="Conversation analytics"
      description="Understand how your team meets: talk time, sentiment, topic trends and meeting load."
      bullets={[
        "Talk-to-listen ratio per speaker",
        "Topic trackers across meetings",
        "Sentiment and question counts",
        "Weekly meeting load reports",
      ]}
    />
  );
}
