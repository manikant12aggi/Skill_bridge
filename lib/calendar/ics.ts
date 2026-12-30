export function buildCalendarIcs(input: {
  uid: string;
  title: string;
  description: string;
  scheduledAtText: string;
  durationMinutes?: number;
  meetingUrl?: string;
}): string {
  const parsed = Date.parse(input.scheduledAtText);
  const start = Number.isNaN(parsed) ? new Date(Date.now() + 24 * 60 * 60 * 1000) : new Date(parsed);
  const end = new Date(start.getTime() + (input.durationMinutes ?? 30) * 60 * 1000);

  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const escape = (v: string) =>
    v.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");

  const desc = input.meetingUrl
    ? `${input.description}\nMeeting Link: ${input.meetingUrl}`
    : input.description;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ayush SkillBridge//Portal Calendar//EN",
    "BEGIN:VEVENT",
    `UID:${escape(input.uid)}@skillbridge.local`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${escape(input.title)}`,
    `DESCRIPTION:${escape(desc)}`,
    input.meetingUrl ? `LOCATION:${escape(input.meetingUrl)}` : "LOCATION:Online",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
