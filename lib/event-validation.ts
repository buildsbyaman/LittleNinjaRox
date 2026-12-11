import type { Db } from "mongodb";

export function parseEventDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const d = new Date(value.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

export function startOfTodayUtc(now = new Date()): Date {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function effectiveEventStatus(status: string, endsAt: Date | null, now = new Date()): string {
  if (endsAt && endsAt < startOfTodayUtc(now) && (status === "draft" || status === "open" || status === "closed")) {
    return "completed";
  }
  return status;
}

export async function completePastEvents(db: Db): Promise<void> {
  const now = new Date();
  await db.collection("events").updateMany(
    {
      status: { $in: ["draft", "open", "closed"] },
      endsAt: { $lt: startOfTodayUtc(now) },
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
