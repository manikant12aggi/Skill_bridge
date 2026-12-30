import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import {
  calculatePlanPrice,
  getAiQuotaStatus,
  getPlanDefinition,
  getUserEffectiveTier,
  getUserSubscription,
  getUserTransactions,
  isStripeConfigured,
  PREMIUM_PLANS,
  processSubscriptionCheckout,
} from "@/lib/billing/plans";

const billingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("checkout"),
    tier: z.enum(["student_pro", "partner_pro"]),
    billingCycle: z.enum(["monthly", "annual"]),
    paymentMethod: z.enum(["upi", "card", "netbanking", "stripe"]),
    promoCode: z.string().trim().max(32).optional(),
    payerVpa: z.string().trim().max(80).optional(),
    cardLast4: z.string().trim().max(4).optional(),
  }),
  z.object({
    action: z.literal("cancel"),
  }),
  z.object({
    action: z.literal("reactivate"),
  }),
  z.object({
    action: z.literal("downgrade_free"),
  }),
]);

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({
      authenticated: false,
      tier: "free",
      subscription: null,
      transactions: [],
      plans: PREMIUM_PLANS,
      stripeConfigured: isStripeConfigured(),
    });
  }

  const db = await hydrateDbFromSupabase();
  const tier = getUserEffectiveTier(db, user.id);
  const subscription = getUserSubscription(db, user.id);
  const transactions = getUserTransactions(db, user.id);
  const aiQuota = getAiQuotaStatus(db, user);

  return NextResponse.json({
    authenticated: true,
    tier,
    subscription,
    transactions,
    aiQuota,
    plans: PREMIUM_PLANS,
    stripeConfigured: isStripeConfigured(),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to manage your plan." }, { status: 401 });
  }

  const rl = checkRateLimit(`billing:${user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many billing requests. Try again shortly." }, { status: 429 });
  }

  const json = await req.json().catch(() => null);
  const parsed = billingActionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payment or billing request.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();

  if (parsed.data.action === "checkout") {
    const { tier, billingCycle, paymentMethod, promoCode, payerVpa, cardLast4 } = parsed.data;

    if (paymentMethod === "upi" && payerVpa && !payerVpa.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid UPI ID (for example: name@okaxis)." },
        { status: 400 }
      );
    }

    if (paymentMethod === "stripe" && !isStripeConfigured()) {
      return NextResponse.json(
        { error: "Stripe is not configured on this server. Choose UPI, Card, or NetBanking." },
        { status: 400 }
      );
    }

    const pricing = calculatePlanPrice(tier, billingCycle, promoCode);
    let stripeUrl: string | undefined;
    let providerReference: string | undefined;

    // Optional live Stripe Checkout Session if STRIPE_SECRET_KEY is configured
    if (paymentMethod === "stripe" && process.env.STRIPE_SECRET_KEY && pricing.finalAmountInr > 0) {
      const origin = req.nextUrl.origin;
      const plan = getPlanDefinition(tier);
      const bodyParams = new URLSearchParams({
        mode: "payment",
        success_url: `${origin}/pricing?payment=success&tier=${tier}`,
        cancel_url: `${origin}/pricing?payment=cancelled`,
        "line_items[0][price_data][currency]": "inr",
        "line_items[0][price_data][unit_amount]": String(pricing.finalAmountInr * 100),
        "line_items[0][price_data][product_data][name]": `Ayush SkillBridge ${plan.name} (${billingCycle})`,
        "line_items[0][quantity]": "1",
        customer_email: user.email,
        "metadata[userId]": user.id,
        "metadata[tier]": tier,
        "metadata[billingCycle]": billingCycle,
      });

      const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: bodyParams.toString(),
      });

      if (!stripeRes.ok) {
        return NextResponse.json(
          { error: "Stripe Checkout session creation failed." },
          { status: 502 }
        );
      }
      const stripeSession = (await stripeRes.json()) as { id?: string; url?: string };
      stripeUrl = stripeSession.url;
      providerReference = stripeSession.id;
    }

    if (paymentMethod === "card" && cardLast4) {
      providerReference = `CARD-XXXX-${cardLast4}-${Date.now().toString(36).toUpperCase()}`;
    } else if (paymentMethod === "upi" && payerVpa) {
      providerReference = `UPI-${payerVpa}-${Date.now().toString(36).toUpperCase()}`;
    }

    const result = processSubscriptionCheckout(db, user, {
      tier,
      billingCycle,
      paymentMethod,
      promoCode,
      providerReference,
    });
    saveDb(db);

    return NextResponse.json({
      tier: getUserEffectiveTier(db, user.id),
      subscription: result.subscription,
      transaction: result.transaction,
      transactions: getUserTransactions(db, user.id),
      checkoutUrl: stripeUrl,
    });
  }

  db.subscriptions ??= [];
  const existing = db.subscriptions.find((s) => s.userId === user.id);
  if (!existing) {
    return NextResponse.json(
      { error: "No active paid subscription found." },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();
  if (parsed.data.action === "cancel") {
    existing.status = "canceled";
    existing.updatedAt = now;
  } else if (parsed.data.action === "reactivate") {
    existing.status = "active";
    existing.updatedAt = now;
  } else if (parsed.data.action === "downgrade_free") {
    existing.tier = "free";
    existing.status = "active";
    existing.updatedAt = now;
  }

  saveDb(db);
  return NextResponse.json({
    tier: getUserEffectiveTier(db, user.id),
    subscription: existing,
    transactions: getUserTransactions(db, user.id),
  });
}
