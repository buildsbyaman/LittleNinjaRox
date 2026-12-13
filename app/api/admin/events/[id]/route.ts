import { boundedJson } from "@/lib/request-security";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import { parentDatabase } from "@/lib/parent-registrations";
import { parseEventDate, startOfTomorrowIST, validateEventDates } from "@/lib/event-validation";
import { normalizeEventCategories } from "@/lib/event-categories";
import { parseAdminFee } from "@/lib/payment-security";
import { parseGoogleMapsUrl } from "@/lib/event-location";

type Context = { params: Promise<{ id: string }> };
const EVENT_STATUSES = ["draft", "open", "closed", "completed", "archived"] as const;

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export async function PATCH(request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });

  let body: Record<string, unknown>;
  try { const parsed = await boundedJson(request, 16384); if (!parsed) throw new Error("Invalid body"); body = parsed; } catch { return NextResponse.json({ error: "Invalid event payload." }, { status: 400 }); }

  if (typeof body.featured === "boolean") {
    try {
      const db = await parentDatabase();
      const events = db.collection("events");
      const eventId = new ObjectId(id);
      const event = await events.findOne({ _id: eventId }, { projection: { _id: 1 } });
      if (!event) return NextResponse.json({ error: "Event not found." }, { status: 404 });
      if (body.featured) await events.updateMany({ featured: true }, { $set: { featured: false, updatedAt: new Date() } });
      await events.updateOne({ _id: eventId }, { $set: { featured: body.featured, updatedAt: new Date() } });
      return NextResponse.json({ ok: true, featured: body.featured });
    } catch (error) {
      console.error("Admin featured event update failed", { type: error instanceof Error ? error.name : "UnknownError" });
      return NextResponse.json({ error: "Could not update the featured event." }, { status: 500 });
    }
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const venue = typeof body.venue === "string" ? body.venue.trim() : "";
  const googleMapsUrl = parseGoogleMapsUrl(body.googleMapsUrl);
  const slug = slugify(name);
  const status = typeof body.status === "string" ? body.status.trim() : "";
  if (!name || !slug || !EVENT_STATUSES.includes(status as (typeof EVENT_STATUSES)[number])) {
    return NextResponse.json({ error: "Provide a valid event name and status." }, { status: 400 });
  }
  if (!venue || !googleMapsUrl) return NextResponse.json({ error: "Enter an event venue and a valid HTTPS Google Maps link." }, { status: 400 });

  const feeMinor = parseAdminFee(body.fee);
  if (feeMinor === null) {
    return NextResponse.json({ error: "Enter ₹0 for a free event or a registration fee of at least ₹1.00." }, { status: 400 });
  }

  const startsAt = parseEventDate(body.startsAt);
  const endsAt = parseEventDate(body.endsAt);
  const registrationOpensAt = parseEventDate(body.registrationOpensAt);
  const registrationClosesAt = parseEventDate(body.registrationClosesAt);
  const certificateVisibleFrom = parseEventDate(body.certificateVisibleFrom);
  const dateError = validateEventDates({ startsAt, endsAt, registrationOpensAt, registrationClosesAt, certificateVisibleFrom });
  if (dateError) return NextResponse.json({ error: dateError }, { status: 400 });

  const { categories, error: categoryError } = normalizeEventCategories(body.categories);
  if (categoryError) return NextResponse.json({ error: categoryError }, { status: 400 });

  try {
    const db = await parentDatabase();
    const eventId = new ObjectId(id);
    const conflict = await db.collection("events").findOne({ slug, _id: { $ne: eventId } }, { projection: { _id: 1 } });
    if (conflict) return NextResponse.json({ error: "Another event already uses this slug." }, { status: 409 });

    const now = new Date();
    const effectiveStatus =
      endsAt && endsAt < startOfTomorrowIST(now) && (status === "open" || status === "closed")
        ? "completed"
        : status;
    const update = {
      name,
      slug,
      description: typeof body.description === "string" ? body.description.trim() : "",
      venue,
      googleMapsUrl,
      feeMinor,
      startsAt,
      endsAt,
      registrationOpensAt,
      registrationClosesAt,
      status: effectiveStatus,
      categories,
      "certificatePolicy.enabled": Boolean(body.certificateEnabled),
      "certificatePolicy.visibleFrom": certificateVisibleFrom,
      "certificatePolicy.updatedBy": auth.user.email,
      "certificatePolicy.updatedAt": now,
      updatedAt: now,
    };

    const result = await db.collection("events").updateOne({ _id: eventId }, { $set: update });
    if (!result.matchedCount) return NextResponse.json({ error: "Event not found." }, { status: 404 });

    return NextResponse.json({ ok: true, status: effectiveStatus });
  } catch (error) {
    console.error("Admin event update failed", { type: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "Could not save event. Please try again." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(_request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });

  const db = await parentDatabase();
  const result = await db.collection("events").updateOne({ _id: new ObjectId(id) }, { $set: { status: "archived", archivedAt: new Date(), archivedBy: auth.user.email, updatedAt: new Date() } });
  if (!result.matchedCount) return NextResponse.json({ error: "Event not found." }, { status: 404 });

  return NextResponse.json({ archived: true });
}
