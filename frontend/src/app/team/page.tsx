import { Users } from "lucide-react";
import { ComingSoon } from "@/components/ui/ComingSoon";

export const metadata = { title: "Team · Fireflies Clone" };

export default function TeamPage() {
  return (
    <ComingSoon
      icon={<Users className="h-8 w-8" />}
      title="Team & sharing"
      description="Invite teammates, share meetings and collaborate on notes in shared channels."
      bullets={[
        "Invite members and manage roles",
        "Share meetings with a link or channel",
        "Team-wide search and soundbites",
        "Admin controls and SSO",
      ]}
    />
  );
}
