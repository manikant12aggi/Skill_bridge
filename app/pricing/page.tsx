import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import {
  getAiQuotaStatus,
  getUserEffectiveTier,
  getUserSubscription,
  getUserTransactions,
  isStripeConfigured,
  PREMIUM_PLANS,
} from "@/lib/billing/plans";
import { PricingWorkspace } from "@/components/billing/PricingWorkspace";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const db = await hydrateDbFromSupabase();
  const user = await getCurrentUser();

  const initialTier = user ? getUserEffectiveTier(db, user.id) : "free";
  const initialSubscription = user ? getUserSubscription(db, user.id) : null;
  const initialTransactions = user ? getUserTransactions(db, user.id) : [];
  const initialAiQuota = user ? getAiQuotaStatus(db, user) : null;

  return (
    <PricingWorkspace
      user={user}
      plans={PREMIUM_PLANS}
      initialTier={initialTier}
      initialSubscription={initialSubscription}
      initialTransactions={initialTransactions}
      initialAiQuota={initialAiQuota}
      stripeConfigured={isStripeConfigured()}
    />
  );
}
