import type { PortalDatabase } from "@/lib/db/seed-data";
import { NextResponse } from "next/server";
import type {
  BillingCycle,
  PaymentMethodType,
  PaymentTransaction,
  SubscriptionRecord,
  SubscriptionTier,
  User,
} from "@/lib/types/domain";

export interface PremiumPlanDefinition {
  id: SubscriptionTier;
  name: string;
  badge: string;
  tagline: string;
  recommendedFor: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  features: string[];
  highlighted?: boolean;
}

export const PREMIUM_PLANS: PremiumPlanDefinition[] = [
  {
    id: "free",
    name: "Campus Starter",
    badge: "Free Forever",
    tagline: "Essential skill verification & opportunity matching for every learner and partner.",
    recommendedFor: "Students & Faculty exploring SkillBridge",
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    features: [
      "Deterministic skill matching across all open listings",
      "Adaptive skill assessment & 14-day learning plan",
      "Canonical 58-skill taxonomy & public portfolio link",
      "Up to 5 AI Mock Interview & Copilot runs per month",
    ],
  },
  {
    id: "student_pro",
    name: "Scholar Pro",
    badge: "Most Popular",
    tagline: "Unlimited AI interview coaching, resume extraction & verified priority visibility.",
    recommendedFor: "Students preparing for internships & placements",
    monthlyPriceInr: 299,
    annualPriceInr: 2499,
    highlighted: true,
    features: [
      "Unlimited AI Mock Interview Coach sessions & STAR scoring",
      "Unlimited AI Resume Skill Extractor & Cover Note Copilot",
      "Fresh AI practice question sets for missed assessment skills",
      "Verified Pro scholar highlight on recruiter shortlists",
    ],
  },
  {
    id: "partner_pro",
    name: "Partner Growth",
    badge: "Teams & Institutions",
    tagline: "Full AI hiring intelligence, cohort curriculum advisory & priority listing reach.",
    recommendedFor: "Industry recruiters, faculty leads & institutions",
    monthlyPriceInr: 1999,
    annualPriceInr: 16999,
    features: [
      "Unlimited AI Candidate Shortlist Briefs & Interview Guides",
      "AI Cohort Curriculum & FDP Advisor across cohorts",
      "Featured placement on Student Matched Opportunities",
      "Instant CSV cohort readiness & audit governance exports",
    ],
  },
];

export function getPlanDefinition(tier: SubscriptionTier): PremiumPlanDefinition {
  return PREMIUM_PLANS.find((p) => p.id === tier) ?? PREMIUM_PLANS[0];
}

export function calculatePlanPrice(
  tier: Exclude<SubscriptionTier, "free">,
  cycle: BillingCycle,
  promoCode?: string
): {
  baseAmountInr: number;
  discountInr: number;
  finalAmountInr: number;
  appliedPromo?: string;
} {
  const plan = getPlanDefinition(tier);
  const baseAmountInr = cycle === "annual" ? plan.annualPriceInr : plan.monthlyPriceInr;
  const code = promoCode?.trim().toUpperCase();

  let discountInr = 0;
  let appliedPromo: string | undefined;

  if (code === "AYUSH20") {
    discountInr = Math.round(baseAmountInr * 0.2);
    appliedPromo = "AYUSH20";
  } else if (code === "SIH2026") {
    discountInr = baseAmountInr;
    appliedPromo = "SIH2026";
  }

  return {
    baseAmountInr,
    discountInr,
    finalAmountInr: Math.max(0, baseAmountInr - discountInr),
    appliedPromo,
  };
}

export function getUserSubscription(
  db: PortalDatabase,
  userId: string
): SubscriptionRecord | null {
  const subs = db.subscriptions ?? [];
  return subs.find((s) => s.userId === userId) ?? null;
}

export function getUserEffectiveTier(
  db: PortalDatabase,
  userId: string
): SubscriptionTier {
  const sub = getUserSubscription(db, userId);
  if (!sub || sub.status !== "active") return "free";
  if (new Date(sub.currentPeriodEnd).getTime() < Date.now()) return "free";
  return sub.tier;
}

export function getUserTransactions(
  db: PortalDatabase,
  userId: string
): PaymentTransaction[] {
  return [...(db.paymentTransactions ?? [])]
    .filter((t) => t.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function processSubscriptionCheckout(
  db: PortalDatabase,
  user: User,
  input: {
    tier: Exclude<SubscriptionTier, "free">;
    billingCycle: BillingCycle;
    paymentMethod: PaymentMethodType;
    promoCode?: string;
    paymentDetails?: string;
    providerReference?: string;
  }
): {
  subscription: SubscriptionRecord;
  transaction: PaymentTransaction;
} {
  db.subscriptions ??= [];
  db.paymentTransactions ??= [];
  db.notifications ??= [];
  db.auditLogs ??= [];

  const now = new Date();
  const periodEnd = new Date(now);
  if (input.billingCycle === "annual") {
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);
  } else {
    periodEnd.setMonth(periodEnd.getMonth() + 1);
  }

  const pricing = calculatePlanPrice(input.tier, input.billingCycle, input.promoCode);
  const txnSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  const invoiceNumber = `INV-SB-${now.getFullYear()}-${txnSuffix}`;
  const paymentReference =
    input.providerReference ??
    `${input.paymentMethod.toUpperCase()}-${Date.now().toString(36).toUpperCase()}-${txnSuffix}`;

  const transaction: PaymentTransaction = {
    id: `pay-${Date.now()}-${txnSuffix.toLowerCase()}`,
    userId: user.id,
    tier: input.tier,
    billingCycle: input.billingCycle,
    amountInr: pricing.finalAmountInr,
    discountInr: pricing.discountInr,
    promoCode: pricing.appliedPromo,
    currency: "INR",
    paymentMethod: input.paymentMethod,
    paymentReference,
    invoiceNumber,
    status: "paid",
    createdAt: now.toISOString(),
  };
  db.paymentTransactions.unshift(transaction);

  const existing = db.subscriptions.find((s) => s.userId === user.id);
  let subscription: SubscriptionRecord;
  if (existing) {
    existing.tier = input.tier;
    existing.billingCycle = input.billingCycle;
    existing.status = "active";
    existing.provider = input.paymentMethod === "stripe" ? "stripe" : "sandbox";
    existing.providerReference = paymentReference;
    existing.currentPeriodStart = now.toISOString();
    existing.currentPeriodEnd = periodEnd.toISOString();
    existing.updatedAt = now.toISOString();
    subscription = existing;
  } else {
    subscription = {
      id: `sub-${Date.now()}-${txnSuffix.toLowerCase()}`,
      userId: user.id,
      tier: input.tier,
      billingCycle: input.billingCycle,
      status: "active",
      provider: input.paymentMethod === "stripe" ? "stripe" : "sandbox",
      providerReference: paymentReference,
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: periodEnd.toISOString(),
      updatedAt: now.toISOString(),
    };
    db.subscriptions.push(subscription);
  }

  const plan = getPlanDefinition(input.tier);
  db.notifications.unshift({
    id: `notif-bill-${Date.now()}`,
    userId: user.id,
    type: "billing",
    title: `${plan.name} Activated`,
    body: `Payment confirmed (${invoiceNumber}, ₹${pricing.finalAmountInr}). Your ${plan.name} (${input.billingCycle}) benefits are active.`,
    link: "/pricing",
    isRead: false,
    createdAt: now.toISOString(),
  });

  db.auditLogs.unshift({
    id: `audit-bill-${Date.now()}`,
    actorId: user.id,
    actorName: user.name,
    action: "SUBSCRIPTION_UPGRADED",
    entityType: "subscription",
    entityId: subscription.id,
    metadata: {
      tier: input.tier,
      billingCycle: input.billingCycle,
      amountInr: pricing.finalAmountInr,
      invoiceNumber,
      promoCode: pricing.appliedPromo ?? null,
    },
    createdAt: now.toISOString(),
  });

  return { subscription, transaction };
}

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export const FREE_AI_MONTHLY_LIMIT = 5;
const QUOTA_CACHE_KEY = "__ai_quota__";

interface QuotaStoreMap {
  [userId: string]: {
    month: string;
    used: number;
  };
}

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getAiQuotaStatus(
  db: PortalDatabase,
  user: User
): {
  tier: SubscriptionTier;
  unlimited: boolean;
  monthlyLimit: number | null;
  usedThisMonth: number;
  remaining: number | null;
} {
  const tier = getUserEffectiveTier(db, user.id);
  const unlimited = tier !== "free" || user.role === "platform_admin";
  const month = getCurrentMonthKey();
  const store = (db.aiCache[QUOTA_CACHE_KEY]?.output as QuotaStoreMap | undefined) ?? {};
  const entry = store[user.id];
  const usedThisMonth = entry && entry.month === month ? entry.used : 0;

  return {
    tier,
    unlimited,
    monthlyLimit: unlimited ? null : FREE_AI_MONTHLY_LIMIT,
    usedThisMonth,
    remaining: unlimited ? null : Math.max(0, FREE_AI_MONTHLY_LIMIT - usedThisMonth),
  };
}

export function consumeAiQuota(
  db: PortalDatabase,
  user: User
): { allowed: boolean; status: ReturnType<typeof getAiQuotaStatus> } {
  const status = getAiQuotaStatus(db, user);
  if (status.unlimited) {
    return { allowed: true, status };
  }
  if (status.usedThisMonth >= FREE_AI_MONTHLY_LIMIT) {
    return { allowed: false, status };
  }

  const month = getCurrentMonthKey();
  const prev = (db.aiCache[QUOTA_CACHE_KEY]?.output as QuotaStoreMap | undefined) ?? {};
  const nextCount = status.usedThisMonth + 1;

  db.aiCache[QUOTA_CACHE_KEY] = {
    output: {
      ...prev,
      [user.id]: { month, used: nextCount },
    },
    provenance: { source: "quota_tracker" },
    createdAt: new Date().toISOString(),
  };

  return {
    allowed: true,
    status: {
      ...status,
      usedThisMonth: nextCount,
      remaining: Math.max(0, FREE_AI_MONTHLY_LIMIT - nextCount),
    },
  };
}

export function enforceAiQuota(
  db: PortalDatabase,
  user: User
): NextResponse | null {
  const { allowed, status } = consumeAiQuota(db, user);
  if (allowed) return null;
  return NextResponse.json(
    {
      error: `Free plan monthly limit reached (${status.usedThisMonth}/${FREE_AI_MONTHLY_LIMIT} AI runs). Upgrade to Pro for unlimited access.`,
      quotaExceeded: true,
      upgradeUrl: "/pricing",
      aiQuota: status,
    },
    { status: 402 }
  );
}
