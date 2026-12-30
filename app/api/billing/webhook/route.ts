import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { processSubscriptionCheckout } from "@/lib/billing/plans";
import type { BillingCycle, SubscriptionTier } from "@/lib/types/domain";

function verifyStripeSignature(
  payload: string,
  header: string,
  secret: string
): boolean {
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx > -1 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ["", ""];
    })
  );
  const t = parts.t;
  const v1 = parts.v1;
  if (!t || !v1) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${t}.${payload}`, "utf8")
    .digest("hex");

  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(v1));
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const sigHeader = req.headers.get("stripe-signature") ?? "";

  if (!webhookSecret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET is not configured on this server." },
      { status: 503 }
    );
  }

  if (!sigHeader || !verifyStripeSignature(rawBody, sigHeader, webhookSecret)) {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  let event: {
    type?: string;
    data?: {
      object?: {
        id?: string;
        customer_email?: string;
        metadata?: {
          userId?: string;
          tier?: string;
          billingCycle?: string;
        };
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 });
  }

  const db = await hydrateDbFromSupabase();
  const obj = event.data?.object;

  if (event.type === "checkout.session.completed" && obj) {
    const user =
      db.users.find((u) => u.id === obj.metadata?.userId) ??
      (obj.customer_email
        ? db.users.find((u) => u.email.toLowerCase() === obj.customer_email!.toLowerCase())
        : undefined);

    if (user) {
      const alreadyRecorded = (db.paymentTransactions ?? []).some(
        (t) => t.paymentReference === obj.id
      );
      if (!alreadyRecorded) {
        const tier: Exclude<SubscriptionTier, "free"> =
          obj.metadata?.tier === "partner_pro" ? "partner_pro" : "student_pro";
        const cycle: BillingCycle =
          obj.metadata?.billingCycle === "annual" ? "annual" : "monthly";

        processSubscriptionCheckout(db, user, {
          tier,
          billingCycle: cycle,
          paymentMethod: "stripe",
          providerReference: obj.id,
        });
        saveDb(db);
      }
    }
  } else if (event.type === "customer.subscription.deleted" && obj?.id) {
    const sub = (db.subscriptions ?? []).find(
      (s) => s.providerReference === obj.id
    );
    if (sub) {
      sub.status = "canceled";
      sub.updatedAt = new Date().toISOString();
      saveDb(db);
    }
  }

  return NextResponse.json({ received: true });
}
