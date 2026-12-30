"use client";

import React from "react";
import { LogOut, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export async function performWebsiteLogout(): Promise<void> {
  await fetch("/api/auth/session", { method: "DELETE" });
  try {
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    }
  } catch {
    // Ignore client-side Supabase signout errors when running locally
  }
}

export function LogoutConfirmModal({
  open,
  loading = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
    >
      <div className="relative w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-950 shadow-2xl">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          aria-label="Close logout confirmation"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-950">
            <LogOut className="h-5 w-5" />
          </span>
          <div>
            <h2
              id="logout-confirm-title"
              className="text-base font-bold text-neutral-950"
            >
              Confirm Log Out
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600">
              Are you sure you want to log out from the website?
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 transition hover:bg-neutral-100 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
          >
            {loading ? "Logging out..." : "Yes, Log out"}
          </button>
        </div>
      </div>
    </div>
  );
}
