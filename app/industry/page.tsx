import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { IndustryPortal } from "@/components/industry/IndustryPortal";

export default async function IndustryPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }
  if (user.role !== "industry" && user.role !== "platform_admin") {
    redirect("/");
  }
  return <IndustryPortal initialUser={user} />;
}
