import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AcademicPortal } from "@/components/academic/AcademicPortal";

export default async function AcademicPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }
  if (user.role !== "academic" && user.role !== "platform_admin") {
    redirect("/");
  }
  return <AcademicPortal initialUser={user} />;
}
