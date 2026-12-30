import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AdminPortal } from "@/components/admin/AdminPortal";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "platform_admin") {
    redirect("/");
  }
  return <AdminPortal initialUser={user} />;
}
