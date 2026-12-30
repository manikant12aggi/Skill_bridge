import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await hydrateDbFromSupabase();
  const notifications = db.notifications
    .filter((n) => n.userId === user.id)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    markAll?: boolean;
  };

  const db = await hydrateDbFromSupabase();
  let updated = 0;

  for (const notif of db.notifications) {
    if (notif.userId !== user.id) continue;
    if (body.markAll || (body.id && notif.id === body.id)) {
      if (!notif.isRead) {
        notif.isRead = true;
        updated++;
      }
    }
  }

  if (updated > 0) {
    saveDb(db);
  }

  const notifications = db.notifications
    .filter((n) => n.userId === user.id)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return NextResponse.json({ ok: true, notifications, unreadCount });
}
