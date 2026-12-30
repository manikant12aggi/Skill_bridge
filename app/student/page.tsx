import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { StudentPortal } from "@/components/student/StudentPortal";

export default async function StudentPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }
  if (user.role !== "student" && user.role !== "platform_admin") {
    redirect("/");
  }
  return <StudentPortal initialUser={user} />;
}
