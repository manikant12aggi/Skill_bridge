"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  Crown,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import {
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from "@/components/ui/StatusStates";
import type {
  AuditLog,
  Opportunity,
  PaymentTransaction,
  SubscriptionTier,
  User,
  UserRole,
} from "@/lib/types/domain";

interface AdminUserRow extends User {
  tier: SubscriptionTier;
}

interface AdminStats {
  totalUsers: number;
  openOpportunities: number;
  paidSubscriptions: number;
  totalRevenueInr: number;
}

export function AdminPortal({ initialUser }: { initialUser: User }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [stats, setStats] = useState<AdminStats>({
    totalUsers: 0,
    openOpportunities: 0,
    paidSubscriptions: 0,
    totalRevenueInr: 0,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin");
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? "Failed to load admin console.");
      }
      const data = await res.json();
      setUsers(data.users ?? []);
      setOpportunities(data.opportunities ?? []);
      setTransactions(data.transactions ?? []);
      setAuditLogs(data.auditLogs ?? []);
      setStats(data.stats ?? stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function mutate(payload: Record<string, unknown>, message: string) {
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Action failed.");
      return;
    }
    setSuccess(message);
    await loadAll();
  }

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader user={initialUser} activePage="admin" />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-neutral-900 bg-neutral-950 p-6 text-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-neutral-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                Platform Governance
              </span>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
                Platform Admin Console
              </h1>
              <p className="mt-1 text-sm text-neutral-300">
                Manage user access, moderate listings, and monitor subscription billing &amp; audit events.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center">
              <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                <div className="text-[10px] font-bold uppercase text-neutral-400">Users</div>
                <div className="text-lg font-extrabold">{stats.totalUsers}</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                <div className="text-[10px] font-bold uppercase text-neutral-400">Open Jobs</div>
                <div className="text-lg font-extrabold">{stats.openOpportunities}</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                <div className="text-[10px] font-bold uppercase text-neutral-400">Paid Pro</div>
                <div className="text-lg font-extrabold">{stats.paidSubscriptions}</div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                <div className="text-[10px] font-bold uppercase text-neutral-400">Revenue</div>
                <div className="text-lg font-extrabold">₹{stats.totalRevenueInr.toLocaleString("en-IN")}</div>
              </div>
            </div>
          </div>
        </section>

        {error ? <ErrorBanner message={error} onRetry={loadAll} /> : null}
        {success ? <SuccessBanner message={success} onDismiss={() => setSuccess(null)} /> : null}

        {loading ? (
          <LoadingState label="Loading platform governance console..." />
        ) : (
          <div className="space-y-6">
            {/* User Management */}
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-neutral-950">
                <Users className="h-4 w-4" />
                User Directory &amp; Access Controls ({users.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500">
                      <th className="py-2 pr-3 font-semibold">User</th>
                      <th className="py-2 pr-3 font-semibold">Role</th>
                      <th className="py-2 pr-3 font-semibold">Plan</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-neutral-50">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-neutral-950">{u.name}</div>
                          <div className="text-neutral-500">{u.email}</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <select
                            aria-label={`Change role for ${u.email}`}
                            value={u.role}
                            onChange={(e) =>
                              mutate(
                                {
                                  action: "set_user_role",
                                  userId: u.id,
                                  role: e.target.value as UserRole,
                                },
                                `Updated ${u.name}'s role.`
                              )
                            }
                            className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs"
                          >
                            <option value="student">student</option>
                            <option value="industry">industry</option>
                            <option value="academic">academic</option>
                            <option value="institution_admin">institution_admin</option>
                            <option value="platform_admin">platform_admin</option>
                          </select>
                        </td>
                        <td className="py-2.5 pr-3 uppercase font-semibold">
                          {u.tier}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              u.status === "suspended"
                                ? "bg-neutral-200 text-neutral-800"
                                : "bg-neutral-950 text-white"
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              mutate(
                                {
                                  action: "set_user_status",
                                  userId: u.id,
                                  status: u.status === "suspended" ? "active" : "suspended",
                                },
                                `Account ${u.email} updated.`
                              )
                            }
                            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-800 hover:bg-neutral-100"
                          >
                            {u.status === "suspended" ? "Reactivate" : "Suspend"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Opportunity Moderation & Billing Overview */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-neutral-950">
                  <Briefcase className="h-4 w-4" />
                  Opportunity Moderation ({opportunities.length})
                </h2>
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
                  {opportunities.map((opp) => (
                    <div
                      key={opp.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-neutral-950">{opp.title}</div>
                        <div className="text-neutral-500">
                          {opp.companyName ?? opp.type} · {opp.status}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          mutate(
                            {
                              action: "set_opportunity_status",
                              opportunityId: opp.id,
                              status: opp.status === "open" ? "closed" : "open",
                            },
                            `Listing "${opp.title}" marked ${opp.status === "open" ? "closed" : "open"}.`
                          )
                        }
                        className="shrink-0 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 font-semibold hover:bg-neutral-100"
                      >
                        {opp.status === "open" ? "Close" : "Reopen"}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-neutral-950">
                  <Crown className="h-4 w-4" />
                  Recent Transactions &amp; Audit Events
                </h2>
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
                  {transactions.slice(0, 6).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-bold text-neutral-950">
                          {t.invoiceNumber}
                        </span>{" "}
                        · {t.tier}
                      </div>
                      <span className="font-bold">₹{t.amountInr}</span>
                    </div>
                  ))}
                  {auditLogs.slice(0, 8).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-3 py-2"
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-800">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {log.action}
                      </span>
                      <span className="text-neutral-500">
                        {new Date(log.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
