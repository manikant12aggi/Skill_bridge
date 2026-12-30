import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { InstitutionPortal } from "@/components/institution/InstitutionPortal";

export default async function InstitutionPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }
  if (user.role !== "institution_admin" && user.role !== "platform_admin") {
    redirect("/");
  }
  return <InstitutionPortal initialUser={user} />;
}
