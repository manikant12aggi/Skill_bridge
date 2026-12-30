"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CalendarClock, Download, MessageSquare, Send } from "lucide-react";
import type { PortalMessage } from "@/lib/types/domain";
import { buildCalendarIcs } from "@/lib/calendar/ics";

export function ThreadPanel({
  contextType,
  contextId,
  title,
  scheduledAt,
  meetingUrl,
  canSchedule = false,
  onSaveSchedule,
}: {
  contextType: "application" | "mentorship";
  contextId: string;
  title: string;
  scheduledAt?: string;
  meetingUrl?: string;
  canSchedule?: boolean;
  onSaveSchedule?: (scheduledAt: string, meetingUrl: string) => Promise<void>;
}) {
  const [messages, setMessages] = useState<PortalMessage[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [slotInput, setSlotInput] = useState(scheduledAt ?? "");
  const [linkInput, setLinkInput] = useState(meetingUrl ?? "");
  const [savingSlot, setSavingSlot] = useState(false);

  const loadMessages = useCallback(async () => {
    const res = await fetch(
      `/api/messages?contextType=${encodeURIComponent(
        contextType
      )}&contextId=${encodeURIComponent(contextId)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = (await res.json()) as { messages?: PortalMessage[] };
      setMessages(data.messages ?? []);
    }
  }, [contextType, contextId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contextType, contextId, body }),
      });
      if (res.ok) {
        setBody("");
        await loadMessages();
      }
    } finally {
      setSending(false);
    }
  }

  async function handleSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!onSaveSchedule) return;
    setSavingSlot(true);
    try {
      await onSaveSchedule(slotInput, linkInput);
    } finally {
      setSavingSlot(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-neutral-900">
          <MessageSquare className="h-3.5 w-3.5" />
          {title}
        </span>
        {scheduledAt ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-neutral-800">
              <CalendarClock className="h-3 w-3" />
              {scheduledAt}
              {meetingUrl ? (
                <a
                  href={meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-1 font-bold text-neutral-950 underline"
                >
                  Join link
                </a>
              ) : null}
            </span>
            <button
              type="button"
              onClick={() => {
                const ics = buildCalendarIcs({
                  uid: `${contextType}-${contextId}`,
                  title,
                  description: `Scheduled ${contextType} session via Ayush SkillBridge (${scheduledAt})`,
                  scheduledAtText: scheduledAt,
                  meetingUrl,
                });
                const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `skillbridge-${contextType}.ics`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-neutral-800 hover:bg-neutral-100"
            >
              <Download className="h-3 w-3" />
              Calendar (.ics)
            </button>
          </div>
        ) : null}
      </div>

      {canSchedule && onSaveSchedule ? (
        <form
          onSubmit={handleSchedule}
          className="grid gap-2 rounded-lg border border-neutral-200 bg-white p-2.5 sm:grid-cols-3"
        >
          <input
            type="text"
            value={slotInput}
            onChange={(e) => setSlotInput(e.target.value)}
            placeholder="Slot e.g. Jan 5, 4:00 PM IST"
            className="rounded-md border border-neutral-300 px-2 py-1 text-xs"
          />
          <input
            type="url"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="https://meet.google.com/..."
            className="rounded-md border border-neutral-300 px-2 py-1 text-xs"
          />
          <button
            type="submit"
            disabled={savingSlot}
            className="rounded-md bg-neutral-950 px-3 py-1 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {savingSlot ? "Saving..." : "Save Slot & Link"}
          </button>
        </form>
      ) : null}

      <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="text-neutral-500">
            No messages yet. Start the conversation below.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-2"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-neutral-900">
                  {m.senderName}{" "}
                  <span className="font-normal text-neutral-500">
                    ({m.senderRole.replace("_", " ")})
                  </span>
                </span>
                <span className="text-neutral-400">
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="mt-0.5 text-neutral-700">{m.body}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a message..."
          className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs focus:border-neutral-950 focus:outline-hidden"
        />
        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          <Send className="h-3 w-3" />
          Send
        </button>
      </form>
    </div>
  );
}
