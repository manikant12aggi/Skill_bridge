import { describe, it, expect } from "vitest";
import { createInitialSeedData } from "@/lib/db/seed-data";
import {
  calculatePlanPrice,
  consumeAiQuota,
  FREE_AI_MONTHLY_LIMIT,
  getUserEffectiveTier,
  getUserTransactions,
  processSubscriptionCheckout,
} from "@/lib/billing/plans";
import { buildCalendarIcs } from "@/lib/calendar/ics";

describe("Premium Plans & Payment Processing", () => {
  it("calculates monthly, annual, and promo discounts accurately", () => {
    const monthly = calculatePlanPrice("student_pro", "monthly");
    expect(monthly.baseAmountInr).toBe(299);
    expect(monthly.finalAmountInr).toBe(299);

    const promo20 = calculatePlanPrice("student_pro", "monthly", "ayush20");
    expect(promo20.discountInr).toBe(60);
    expect(promo20.finalAmountInr).toBe(239);
    expect(promo20.appliedPromo).toBe("AYUSH20");

    const waiver = calculatePlanPrice("partner_pro", "annual", "SIH2026");
    expect(waiver.finalAmountInr).toBe(0);
    expect(waiver.appliedPromo).toBe("SIH2026");
  });

  it("activates subscription, generates invoice, and creates billing notification", () => {
    const db = createInitialSeedData();
    const student = db.users.find((u) => u.role === "student")!;

    expect(getUserEffectiveTier(db, student.id)).toBe("free");

    const { subscription, transaction } = processSubscriptionCheckout(db, student, {
      tier: "student_pro",
      billingCycle: "annual",
      paymentMethod: "upi",
      promoCode: "AYUSH20",
      providerReference: "UPI-TEST-123",
    });

    expect(subscription.status).toBe("active");
    expect(subscription.tier).toBe("student_pro");
    expect(transaction.invoiceNumber).toMatch(/^INV-SB-/);
    expect(transaction.amountInr).toBe(1999);
    expect(getUserEffectiveTier(db, student.id)).toBe("student_pro");
    expect(getUserTransactions(db, student.id).length).toBe(1);
    expect(db.notifications.some((n) => n.userId === student.id && n.type === "billing")).toBe(true);
  });

  it("enforces free monthly AI quota and unlocks unlimited access for Pro users", () => {
    const db = createInitialSeedData();
    const student = db.users.find((u) => u.role === "student")!;

    for (let i = 0; i < FREE_AI_MONTHLY_LIMIT; i++) {
      expect(consumeAiQuota(db, student).allowed).toBe(true);
    }
    const overLimit = consumeAiQuota(db, student);
    expect(overLimit.allowed).toBe(false);
    expect(overLimit.status.remaining).toBe(0);

    processSubscriptionCheckout(db, student, {
      tier: "student_pro",
      billingCycle: "monthly",
      paymentMethod: "upi",
    });

    const proCheck = consumeAiQuota(db, student);
    expect(proCheck.allowed).toBe(true);
    expect(proCheck.status.unlimited).toBe(true);
  });

  it("generates valid RFC 5545 .ics calendar events for interviews", () => {
    const ics = buildCalendarIcs({
      uid: "app-123",
      title: "Interview · AyurTech Diagnostics",
      description: "Technical round",
      scheduledAtText: "2027-01-15T10:30:00Z",
      meetingUrl: "https://meet.google.com/abc-defg-hij",
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:Interview");
    expect(ics).toContain("LOCATION:https://meet.google.com/abc-defg-hij");
    expect(ics).toContain("END:VCALENDAR");
  });
});
