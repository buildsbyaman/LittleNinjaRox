import { boundedJson } from "@/lib/request-security";
import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import { parentDatabase } from "@/lib/parent-registrations";
import { parseEventDate, startOfTomorrowIST, validateEventDates } from "@/lib/event-validation";
import { normalizeEventCategories } from "@/lib/event-categories";
import { parseAdminFee } from "@/lib/payment-security";
import { parseGoogleMapsUrl } from "@/lib/event-location";

const EVENT_STATUSES = ["draft", "open", "closed", "completed", "archived"] as const;

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: Record<string, unknown>;
  try { const parsed = await boundedJson(request, 16384); if (!parsed) throw new Error("Invalid body"); body = parsed; } catch { return NextResponse.json({ error: "Invalid event payload." }, { status: 400 }); }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const venue = typeof body.venue === "string" ? body.venue.trim() : "";
  const googleMapsUrl = parseGoogleMapsUrl(body.googleMapsUrl);
  const slug = slugify(name);
  const status = typeof body.status === "string" ? body.status.trim() : "draft";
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

  const db = await parentDatabase();
  const duplicate = await db.collection("events").findOne({ slug }, { projection: { _id: 1 } });
  if (duplicate) return NextResponse.json({ error: "An event with this slug already exists." }, { status: 409 });

  const now = new Date();
  const effectiveStatus =
    endsAt && endsAt < startOfTomorrowIST(now) && (status === "open" || status === "closed")
      ? "completed"
      : status;
  const doc = {
    slug,
    name,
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
    certificatePolicy: {
      enabled: Boolean(body.certificateEnabled),
      visibleFrom: certificateVisibleFrom,
      updatedBy: auth.user.email,
      updatedAt: now,
    },
    createdAt: now,
    updatedAt: now,
  };

  const inserted = await db.collection("events").insertOne(doc);
  return NextResponse.json({
    event: {
      id: String(inserted.insertedId),
      slug: doc.slug,
      name: doc.name,
      description: doc.description,
      venue: doc.venue,
      googleMapsUrl: doc.googleMapsUrl,
      startsAt: doc.startsAt?.toISOString() ?? null,
      endsAt: doc.endsAt?.toISOString() ?? null,
      registrationOpensAt: doc.registrationOpensAt?.toISOString() ?? null,
      registrationClosesAt: doc.registrationClosesAt?.toISOString() ?? null,
      registrationUrl: "",
      fee: feeMinor / 100,
      status: doc.status,
      categories: doc.categories,
      certificateEnabled: doc.certificatePolicy.enabled,
      certificateVisibleFrom: doc.certificatePolicy.visibleFrom?.toISOString() ?? null,
      createdAt: doc.createdAt.toISOString(),
    },
  }, { status: 201 });
}
