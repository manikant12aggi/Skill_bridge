"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Crown,
  Download,
  Landmark,
  LogIn,
  Printer,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AuthModal } from "@/components/auth/AuthModal";
import AnimatedContent from "@/components/ui/AnimatedContent";
import { ErrorBanner, SuccessBanner } from "@/components/ui/StatusStates";
import type {
  BillingCycle,
  PaymentMethodType,
  PaymentTransaction,
  SubscriptionRecord,
  SubscriptionTier,
  User,
} from "@/lib/types/domain";
import type { PremiumPlanDefinition } from "@/lib/billing/plans";

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function downloadInvoiceHtml(txn: PaymentTransaction, userEmail: string, userName: string) {
  const planName = txn.tier === "student_pro" ? "Scholar Pro" : "Partner Growth";
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${txn.invoiceNumber}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:680px;margin:40px auto;padding:24px;border:1px solid #e5e5e5;border-radius:12px;">
  <h1 style="margin:0 0 4px;">Ayush SkillBridge — Tax Invoice</h1>
  <p style="color:#525252;margin:0 0 24px;">Invoice #${txn.invoiceNumber} · ${new Date(txn.createdAt).toLocaleString()}</p>
  <table style="width:100%;border-collapse:collapse;font-size:14px;">
    <tr><td style="padding:8px 0;color:#525252;">Billed To</td><td style="padding:8px 0;font-weight:700;">${userName} (${userEmail})</td></tr>
    <tr><td style="padding:8px 0;color:#525252;">Plan</td><td style="padding:8px 0;font-weight:700;">${planName} (${txn.billingCycle})</td></tr>
    <tr><td style="padding:8px 0;color:#525252;">Payment Method</td><td style="padding:8px 0;">${txn.paymentMethod.toUpperCase()} · ${txn.paymentReference}</td></tr>
    <tr><td style="padding:8px 0;color:#525252;">Promo Discount</td><td style="padding:8px 0;">${txn.discountInr > 0 ? `-₹${txn.discountInr} (${txn.promoCode ?? ""})` : "₹0"}</td></tr>
    <tr><td style="padding:12px 0;border-top:2px solid #171717;font-weight:700;">Total Paid</td><td style="padding:12px 0;border-top:2px solid #171717;font-weight:800;">₹${txn.amountInr} (${txn.currency})</td></tr>
  </table>
</body>
</html>`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${txn.invoiceNumber}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function PricingWorkspace({
  user,
  plans,
  initialTier,
  initialSubscription,
  initialTransactions,
  initialAiQuota,
  stripeConfigured,
}: {
  user: User | null;
  plans: PremiumPlanDefinition[];
  initialTier: SubscriptionTier;
  initialSubscription: SubscriptionRecord | null;
  initialTransactions: PaymentTransaction[];
  initialAiQuota: {
    tier: SubscriptionTier;
    unlimited: boolean;
    monthlyLimit: number | null;
    usedThisMonth: number;
    remaining: number | null;
  } | null;
  stripeConfigured: boolean;
}) {
  const [tier, setTier] = useState<SubscriptionTier>(initialTier);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(
    initialSubscription
  );
  const [transactions, setTransactions] =
    useState<PaymentTransaction[]>(initialTransactions);

  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [checkoutTier, setCheckoutTier] = useState<Exclude<
    SubscriptionTier,
    "free"
  > | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>("upi");
  const [payerVpa, setPayerVpa] = useState("");
  const [cardLast4, setCardLast4] = useState("");
  const [promoCode, setPromoCode] = useState("");

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [receiptTxn, setReceiptTxn] = useState<PaymentTransaction | null>(null);

  const checkoutPlan = useMemo(
    () => plans.find((p) => p.id === checkoutTier) ?? null,
    [plans, checkoutTier]
  );

  const pricePreview = useMemo(() => {
    if (!checkoutPlan) return { base: 0, discount: 0, final: 0, appliedPromo: "" };
    const base =
      cycle === "annual"
        ? checkoutPlan.annualPriceInr
        : checkoutPlan.monthlyPriceInr;
    const code = promoCode.trim().toUpperCase();
    let discount = 0;
    let appliedPromo = "";
    if (code === "AYUSH20") {
      discount = Math.round(base * 0.2);
      appliedPromo = "AYUSH20";
    } else if (code === "SIH2026") {
      discount = base;
      appliedPromo = "SIH2026";
    }
    return {
      base,
      discount,
      final: Math.max(0, base - discount),
      appliedPromo,
    };
  }, [checkoutPlan, cycle, promoCode]);

  function openCheckout(targetTier: Exclude<SubscriptionTier, "free">) {
    setError(null);
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setCheckoutTier(targetTier);
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutTier) return;
    setProcessing(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "checkout",
          tier: checkoutTier,
          billingCycle: cycle,
          paymentMethod,
          promoCode: promoCode.trim() || undefined,
          payerVpa: paymentMethod === "upi" ? payerVpa.trim() || undefined : undefined,
          cardLast4:
            paymentMethod === "card" ? cardLast4.replace(/\D/g, "").slice(-4) || undefined : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Payment failed. Please verify details.");
        return;
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      setTier(data.tier ?? checkoutTier);
      setSubscription(data.subscription ?? null);
      setTransactions(data.transactions ?? []);
      setReceiptTxn(data.transaction ?? null);
      setCheckoutTier(null);
      setSuccess(
        `Upgrade confirmed! Invoice ${data.transaction?.invoiceNumber ?? ""} issued and ${checkoutPlan?.name} is now active.`
      );
    } catch {
      setError("Network error while processing payment.");
    } finally {
      setProcessing(false);
    }
  }

  async function handleSubscriptionAction(
    action: "cancel" | "reactivate" | "downgrade_free"
  ) {
    setProcessing(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not update subscription.");
        return;
      }
      setTier(data.tier ?? "free");
      setSubscription(data.subscription ?? null);
      setTransactions(data.transactions ?? []);
      setSuccess(
        action === "cancel"
          ? "Auto-renewal canceled. Your paid features have been paused."
          : action === "reactivate"
          ? "Subscription reactivated."
          : "Switched back to Campus Starter (Free)."
      );
    } finally {
      setProcessing(false);
    }
  }

  const activePlanObj = plans.find((p) => p.id === tier) ?? plans[0];

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader user={user} activePage="pricing" />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        {/* Hero Header */}
        <AnimatedContent trigger="mount" distance={28} duration={0.6}>
          <section className="relative overflow-hidden rounded-2xl border border-neutral-900 bg-neutral-950 p-6 text-white shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-neutral-200">
                  <Crown className="h-3.5 w-3.5" />
                  SkillBridge Premium Membership
                </span>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Plans built for Students, Recruiters &amp; Institutions
                </h1>
                <p className="mt-1.5 text-sm text-neutral-300">
                  Start free forever with deterministic matching, or unlock unlimited AI Mock Interview Coach runs,
                  resume parsing, shortlist briefs, and institutional readiness exports.
                </p>
              </div>

              <div className="flex flex-col items-start gap-3 sm:items-end">
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Current Plan
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-sm font-extrabold text-white">
                    {activePlanObj.name}
                    {tier !== "free" ? (
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase text-neutral-950">
                        PRO
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Billing Cycle Switch */}
                <div className="inline-flex items-center rounded-xl border border-white/15 bg-white/5 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCycle("monthly")}
                    className={`rounded-lg px-3.5 py-1.5 transition ${
                      cycle === "monthly"
                        ? "bg-white text-neutral-950"
                        : "text-neutral-300 hover:text-white"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setCycle("annual")}
                    className={`rounded-lg px-3.5 py-1.5 transition ${
                      cycle === "annual"
                        ? "bg-white text-neutral-950"
                        : "text-neutral-300 hover:text-white"
                    }`}
                  >
                    Annual (Save ~30%)
                  </button>
                </div>
              </div>
            </div>
          </section>
        </AnimatedContent>

        {error ? <ErrorBanner message={error} /> : null}
        {success ? (
          <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />
        ) : null}

        {/* Pricing Tier Cards */}
        <AnimatedContent
          trigger="mount"
          distance={30}
          duration={0.6}
          stagger={0.07}
          className="grid gap-6 lg:grid-cols-3"
        >
          {plans.map((plan) => {
            const isCurrent = tier === plan.id;
            const displayPrice =
              cycle === "annual" ? plan.annualPriceInr : plan.monthlyPriceInr;
            const monthlyEquivalent =
              cycle === "annual" && plan.annualPriceInr > 0
                ? Math.round(plan.annualPriceInr / 12)
                : null;
            const isDark = Boolean(plan.highlighted);

            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition ${
                  isDark
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-white text-neutral-950"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                        isDark
                          ? "bg-white text-neutral-950"
                          : "bg-neutral-100 text-neutral-800"
                      }`}
                    >
                      {plan.badge}
                    </span>
                    {isCurrent ? (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          isDark ? "text-emerald-300" : "text-neutral-950"
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Active
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <h2 className="text-xl font-extrabold">{plan.name}</h2>
                    <p
                      className={`mt-1 text-xs ${
                        isDark ? "text-neutral-300" : "text-neutral-600"
                      }`}
                    >
                      {plan.tagline}
                    </p>
                  </div>

                  <div className="border-y border-current/10 py-4">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold">
                        {formatInr(displayPrice)}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          isDark ? "text-neutral-400" : "text-neutral-500"
                        }`}
                      >
                        {displayPrice === 0
                          ? "forever"
                          : cycle === "annual"
                          ? "/ year"
                          : "/ month"}
                      </span>
                    </div>
                    {monthlyEquivalent ? (
                      <p
                        className={`mt-1 text-[11px] ${
                          isDark ? "text-neutral-300" : "text-neutral-600"
                        }`}
                      >
                        Effective {formatInr(monthlyEquivalent)}/month billed annually
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div
                      className={`font-semibold uppercase tracking-wider text-[10px] ${
                        isDark ? "text-neutral-400" : "text-neutral-500"
                      }`}
                    >
                      {plan.recommendedFor}
                    </div>
                    <ul className="space-y-2">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              isDark ? "text-white" : "text-neutral-900"
                            }`}
                          />
                          <span
                            className={
                              isDark ? "text-neutral-200" : "text-neutral-700"
                            }
                          >
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-6 pt-2">
                  {plan.id === "free" ? (
                    isCurrent ? (
                      <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-center text-xs font-bold text-neutral-700">
                        Current Starter Plan
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={processing}
                        onClick={() => handleSubscriptionAction("downgrade_free")}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs font-bold text-neutral-900 transition hover:bg-neutral-100 disabled:opacity-50"
                      >
                        Switch to Free Tier
                      </button>
                    )
                  ) : isCurrent ? (
                    <div className="space-y-2">
                      <div
                        className={`rounded-xl px-4 py-2.5 text-center text-xs font-bold ${
                          isDark
                            ? "bg-white/15 text-white"
                            : "bg-neutral-100 text-neutral-950"
                        }`}
                      >
                        Current Active Plan
                      </div>
                      {subscription?.status === "active" ? (
                        <button
                          type="button"
                          disabled={processing}
                          onClick={() => handleSubscriptionAction("cancel")}
                          className={`w-full rounded-xl border px-3 py-2 text-[11px] font-semibold transition ${
                            isDark
                              ? "border-white/25 text-neutral-200 hover:bg-white/10"
                              : "border-neutral-300 text-neutral-700 hover:bg-neutral-100"
                          }`}
                        >
                          Cancel Auto-Renewal
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={processing}
                          onClick={() => handleSubscriptionAction("reactivate")}
                          className="w-full rounded-xl bg-white px-3 py-2 text-[11px] font-bold text-neutral-950"
                        >
                          Reactivate Plan
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openCheckout(plan.id as Exclude<SubscriptionTier, "free">)}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                        isDark
                          ? "bg-white text-neutral-950 hover:bg-neutral-200"
                          : "bg-neutral-950 text-white hover:bg-neutral-800"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {user ? `Upgrade to ${plan.name}` : "Sign in to Upgrade"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </AnimatedContent>

        {/* Active Subscription & Payment History */}
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-neutral-950">
              <ShieldCheck className="h-4 w-4" />
              Subscription Summary
            </h2>
            {!user ? (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600 space-y-3">
                <p>
                  Sign in with Google or email to view your active plan, apply campus promo codes (
                  <code className="font-bold text-neutral-950">AYUSH20</code> or{" "}
                  <code className="font-bold text-neutral-950">SIH2026</code>), and download invoices.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 font-bold text-white"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In / Create Account
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Account</span>
                    <span className="font-bold text-neutral-950">{user.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Plan Tier</span>
                    <span className="font-bold text-neutral-950">{activePlanObj.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Billing Status</span>
                    <span className="font-bold uppercase text-neutral-950">
                      {subscription?.status ?? "active (free)"}
                    </span>
                  </div>
                  {subscription && tier !== "free" ? (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Period Ends</span>
                      <span className="font-semibold text-neutral-800">
                        {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                      </span>
                    </div>
                  ) : null}
                  {initialAiQuota ? (
                    <div className="flex justify-between border-t border-neutral-200 pt-2">
                      <span className="text-neutral-500">AI Monthly Quota</span>
                      <span className="font-bold text-neutral-950">
                        {tier !== "free" || initialAiQuota.unlimited
                          ? "Unlimited Pro"
                          : `${initialAiQuota.usedThisMonth} / ${initialAiQuota.monthlyLimit ?? 5} used`}
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-3 text-neutral-700">
                  <strong>Campus &amp; Hackathon Promo Codes:</strong> Use{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 font-bold ring-1 ring-neutral-200">
                    AYUSH20
                  </code>{" "}
                  for 20% academic discount or{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 font-bold ring-1 ring-neutral-200">
                    SIH2026
                  </code>{" "}
                  for 100% verified evaluation pass.
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-neutral-950">
                <Receipt className="h-4 w-4" />
                Invoices &amp; Payment History ({transactions.length})
              </h2>
              {receiptTxn ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Latest Receipt
                </button>
              ) : null}
            </div>

            {transactions.length === 0 ? (
              <p className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600">
                No payment transactions recorded yet. Upgrade to Scholar Pro or Partner Growth above to generate an instant tax invoice.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500">
                      <th className="py-2 pr-3 font-semibold">Invoice</th>
                      <th className="py-2 pr-3 font-semibold">Plan</th>
                      <th className="py-2 pr-3 font-semibold">Method</th>
                      <th className="py-2 pr-3 font-semibold">Amount</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 pr-3 font-semibold">Date</th>
                      <th className="py-2 font-semibold">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {transactions.map((txn) => (
                      <tr key={txn.id} className="hover:bg-neutral-50">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-neutral-950">
                          {txn.invoiceNumber}
                        </td>
                        <td className="py-2.5 pr-3">
                          {txn.tier === "student_pro" ? "Scholar Pro" : "Partner Growth"} (
                          {txn.billingCycle})
                        </td>
                        <td className="py-2.5 pr-3 uppercase text-neutral-600">
                          {txn.paymentMethod}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-neutral-950">
                          {formatInr(txn.amountInr)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            {txn.status}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-neutral-500">
                          {new Date(txn.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              user && downloadInvoiceHtml(txn, user.email, user.name)
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 py-1 text-[11px] font-semibold text-neutral-800 hover:bg-neutral-100"
                          >
                            <Download className="h-3 w-3" />
                            Invoice
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-5 py-4 text-xs text-neutral-600">
          <span>
            Want to test your upgraded AI Interview Studio right away?
          </span>
          <Link
            href="/interview-coach"
            className="inline-flex items-center gap-1 font-bold text-neutral-950 hover:underline"
          >
            Launch AI Mock Interview Coach
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </main>

      {/* Checkout Modal */}
      {checkoutPlan ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Premium Checkout"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Secure Checkout
                </p>
                <h2 className="text-lg font-extrabold text-neutral-950">
                  {checkoutPlan.name} ({cycle})
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close checkout"
                onClick={() => setCheckoutTier(null)}
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCheckoutSubmit} className="space-y-4 text-xs">
              {/* Payment Method Selector */}
              <div className="space-y-1.5">
                <span className="block font-bold text-neutral-900">
                  Select Payment Method
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "upi", label: "UPI", icon: Smartphone },
                    { id: "card", label: "Card", icon: CreditCard },
                    { id: "netbanking", label: "NetBanking", icon: Landmark },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id as PaymentMethodType)}
                        className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-2.5 font-semibold transition ${
                          active
                            ? "border-neutral-950 bg-neutral-950 text-white"
                            : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-400"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
                {stripeConfigured ? (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("stripe")}
                    className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-semibold transition ${
                      paymentMethod === "stripe"
                        ? "border-neutral-950 bg-neutral-950 text-white"
                        : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Pay via Stripe Checkout
                  </button>
                ) : null}
              </div>

              {paymentMethod === "upi" ? (
                <div>
                  <label className="block font-semibold text-neutral-800 mb-1">
                    UPI ID (GPay / PhonePe / BHIM)
                  </label>
                  <input
                    type="text"
                    value={payerVpa}
                    onChange={(e) => setPayerVpa(e.target.value)}
                    placeholder="student@okaxis"
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs focus:border-neutral-950 focus:outline-hidden"
                  />
                </div>
              ) : null}

              {paymentMethod === "card" ? (
                <div>
                  <label className="block font-semibold text-neutral-800 mb-1">
                    Card Last 4 Digits (or Test Card)
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value)}
                    placeholder="4242"
                    className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs focus:border-neutral-950 focus:outline-hidden"
                  />
                </div>
              ) : null}

              <div>
                <label className="block font-semibold text-neutral-800 mb-1">
                  Promo / Campus Code (Optional)
                </label>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Try AYUSH20 or SIH2026"
                  className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-xs uppercase focus:border-neutral-950 focus:outline-hidden"
                />
              </div>

              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-1.5">
                <div className="flex justify-between text-neutral-600">
                  <span>Plan Subtotal</span>
                  <span>{formatInr(pricePreview.base)}</span>
                </div>
                {pricePreview.discount > 0 ? (
                  <div className="flex justify-between font-semibold text-neutral-900">
                    <span>Promo ({pricePreview.appliedPromo})</span>
                    <span>-{formatInr(pricePreview.discount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-neutral-200 pt-1.5 text-sm font-extrabold text-neutral-950">
                  <span>Total Due</span>
                  <span>{formatInr(pricePreview.final)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={processing}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {processing
                  ? "Confirming Payment..."
                  : `Pay ${formatInr(pricePreview.final)} & Activate`}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <SiteFooter />
      <AuthModal open={authOpen} initialMode="login" onClose={() => setAuthOpen(false)} />
    </div>
  );
}
