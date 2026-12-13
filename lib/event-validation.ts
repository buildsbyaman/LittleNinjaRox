import type { Db } from "mongodb";

export function parseEventDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (dateOnly) return new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])) - 330 * 60_000);
  const d = new Date(value.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

export function startOfTodayIST(now = new Date()): Date {
  const ist = new Date(now.getTime() + 330 * 60_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 330 * 60_000);
}

export function startOfTomorrowIST(now = new Date()): Date {
  return new Date(startOfTodayIST(now).getTime() + 24 * 60 * 60_000);
}

export function isEventEligibleForFeatured(event: { status?: unknown; startsAt?: unknown; endsAt?: unknown; registrationOpensAt?: unknown; registrationClosesAt?: unknown }, now = new Date()): boolean {
  const today = startOfTodayIST(now);
  const tomorrow = startOfTomorrowIST(now);
  const start = event.startsAt instanceof Date ? event.startsAt : null;
  const end = event.endsAt instanceof Date ? event.endsAt : null;
  const opens = event.registrationOpensAt instanceof Date ? event.registrationOpensAt : null;
  const closes = event.registrationClosesAt instanceof Date ? event.registrationClosesAt : null;
  return event.status === "open" && (!start || start >= today) && (!end || end >= today) && (!opens || opens < tomorrow) && (!closes || closes >= today);
}

export function effectiveEventStatus(status: string, endsAt: Date | null, now = new Date()): string {
  if (endsAt && endsAt < startOfTomorrowIST(now) && (status === "open" || status === "closed")) {
    return "completed";
  }
  return status;
}

export async function completePastEvents(db: Db): Promise<void> {
  const now = new Date();
  await db.collection("events").updateMany(
    {
      status: { $in: ["open", "closed"] },
      endsAt: { $lt: startOfTomorrowIST(now) },
    },
    { $set: { status: "completed", updatedAt: now } },
  );
}

export function validateEventDates(dates: {
  startsAt: Date | null;
  endsAt: Date | null;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  certificateVisibleFrom: Date | null;
}): string | null {
  const { startsAt, endsAt, registrationOpensAt, registrationClosesAt, certificateVisibleFrom } = dates;

  if (startsAt && endsAt && endsAt < startsAt) {
    return "Event end date cannot be before the start date.";
  }
  if (registrationOpensAt && registrationClosesAt && registrationClosesAt < registrationOpensAt) {
    return "Registration close date cannot be before the open date.";
  }
  if (startsAt && registrationOpensAt && registrationOpensAt > startsAt) {
    return "Registration cannot open after the event start date.";
  }
  if (startsAt && registrationClosesAt && registrationClosesAt > startsAt) {
    return "Registration cannot stay open after the event start date.";
  }
  if (startsAt && certificateVisibleFrom && certificateVisibleFrom < startsAt) {
    return "Certificates cannot be visible before the event start date.";
  }
  return null;
}
