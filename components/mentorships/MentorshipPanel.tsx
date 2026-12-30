"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MessageCircle, XCircle } from "lucide-react";
import type { Mentorship } from "@/lib/types/domain";
import { ThreadPanel } from "@/components/messages/ThreadPanel";

interface EnrichedMentorship extends Mentorship {
  mentorName: string;
  menteeName: string;
  opportunityTitle?: string;
}

export function MentorshipPanel({
  onStatusChanged,
}: {
  onStatusChanged?: (msg: string) => void;
}) {
  const [mentorships, setMentorships] = useState<EnrichedMentorship[]>([]);
  const [loading, setLoading] = useState(true);
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/mentorships", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { mentorships?: EnrichedMentorship[] };
        setMentorships(data.mentorships ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(
    id: string,
    payload: {
      status?: "active" | "completed" | "declined";
      scheduledAt?: string;
      meetingUrl?: string;
    }
  ) {
    const res = await fetch(`/api/mentorships/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      onStatusChanged?.(
        payload.status
          ? `Mentorship marked as "${payload.status}".`
          : "Mentorship schedule saved."
      );
      await load();
    }
  }

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
          <MessageCircle className="h-5 w-5 text-neutral-900" />
          Mentorship Requests &amp; Active Sessions ({mentorships.length})
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-neutral-500">Loading mentorship requests...</p>
      ) : mentorships.length === 0 ? (
        <p className="text-xs text-neutral-500">
          No mentorship requests yet. Student requests sent to you will appear here.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {mentorships.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-bold text-neutral-950">{m.topic}</div>
                  <div className="text-neutral-600">
                    Student: <strong>{m.menteeName}</strong> ·{" "}
                    {new Date(m.createdAt).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase text-neutral-800">
                    {m.status}
                  </span>
                  {m.status === "requested" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => updateStatus(m.id, { status: "active" })}
                        className="inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStatus(m.id, { status: "declined" })}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3 w-3" />
                        Decline
                      </button>
                    </>
                  ) : null}
                  {m.status === "active" ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenThreadId(openThreadId === m.id ? null : m.id)
                        }
                        className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-800 hover:bg-neutral-100"
                      >
                        {openThreadId === m.id ? "Hide Thread" : "Messages & Schedule"}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStatus(m.id, { status: "completed" })}
                        className="rounded-lg border border-neutral-950 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-950 hover:bg-neutral-100"
                      >
                        Mark Completed
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              {openThreadId === m.id ? (
                <ThreadPanel
                  contextType="mentorship"
                  contextId={m.id}
                  title="Mentorship Messages & Scheduling"
                  scheduledAt={m.scheduledAt}
                  meetingUrl={m.meetingUrl}
                  canSchedule={true}
                  onSaveSchedule={async (scheduledAt, meetingUrl) => {
                    await updateStatus(m.id, { scheduledAt, meetingUrl });
                  }}
                />
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
