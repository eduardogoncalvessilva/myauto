export type CalendarRecurrence = "once" | "monthly" | "yearly";

function nextDayIso(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10);
}

function toCompactDate(dateIso: string): string {
  return dateIso.replace(/-/g, "");
}

/**
 * Generates a 1-click Google Calendar event link (no OAuth required).
 */
export function buildGoogleCalendarUrl({
  title,
  dateIso,
  details,
  recurrence = "once",
}: {
  title: string;
  dateIso: string;
  details?: string;
  recurrence?: CalendarRecurrence;
}): string {
  const start = toCompactDate(dateIso);
  const end = toCompactDate(nextDayIso(dateIso));

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${start}/${end}`,
  });

  if (details) {
    params.set("details", details);
  }

  if (recurrence === "monthly") {
    params.set("recur", "RRULE:FREQ=MONTHLY");
  } else if (recurrence === "yearly") {
    params.set("recur", "RRULE:FREQ=YEARLY");
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
