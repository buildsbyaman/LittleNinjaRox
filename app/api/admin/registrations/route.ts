import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { boundedJson } from "@/lib/request-security";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import { parentDatabase } from "@/lib/parent-registrations";
import { CHILD_GENDERS } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";

const REGISTRATION_STATUSES = ["confirmed", "pending"] as const;
const PAYMENT_STATUSES = ["paid", "pending", "failed"] as const;
const PAYMENT_METHODS = ["cash", "online"] as const;
const MAX_AMOUNT_MINOR = 500_000_000;

function clean(body: Record<string, unknown>, key: string, maxLength = 500): string {
  return typeof body[key] === "string" ? body[key].trim().slice(0, maxLength) : "";
}

function parseDate(value: string): Date | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: Record<string, unknown>;
  try {
    const parsed = await boundedJson(request, 16384);
    if (!parsed) throw new Error("Invalid body");
    body = parsed;
  } catch {
    return NextResponse.json({ error: "Invalid manual registration details." }, { status: 400 });
  }

  const eventId = clean(body, "eventId", 64);
  if (!ObjectId.isValid(eventId)) {
    return NextResponse.json({ error: "Select a valid event." }, { status: 400 });
  }
  if ((body.childId !== undefined && body.childId !== null && body.childId !== "") || (body.parentUserId !== undefined && body.parentUserId !== null && body.parentUserId !== "")) {
    return NextResponse.json({ error: "Manual entries must be standalone and cannot link a child or parent account." }, { status: 400 });
  }

  const childName = clean(body, "childName", 100);
  const paymentStatus = clean(body, "paymentStatus", 20);
  const paymentMethod = clean(body, "paymentMethod", 20);
  const registrationStatus = clean(body, "status", 30);
  const dobInput = clean(body, "dob", 10);
  const dob = parseDate(dobInput);
  const gender = clean(body, "gender", 20);
  const tshirt = clean(body, "tshirt", 30);
  const guardianEmail = clean(body, "guardianEmail", 254).toLowerCase();
  if (!childName) return NextResponse.json({ error: "Enter the child’s name." }, { status: 400 });
  if (paymentStatus && paymentStatus !== "none" && !PAYMENT_STATUSES.includes(paymentStatus as (typeof PAYMENT_STATUSES)[number])) {
    return NextResponse.json({ error: "Select a valid payment status." }, { status: 400 });
  }
  if (paymentStatus && paymentStatus !== "none" && paymentMethod && !PAYMENT_METHODS.includes(paymentMethod as (typeof PAYMENT_METHODS)[number])) {
    return NextResponse.json({ error: "Select a valid payment method." }, { status: 400 });
  }
  if (registrationStatus && !REGISTRATION_STATUSES.includes(registrationStatus as (typeof REGISTRATION_STATUSES)[number])) return NextResponse.json({ error: "Select a valid registration status." }, { status: 400 });
  if (dobInput && !dob) return NextResponse.json({ error: "Enter a valid birthday." }, { status: 400 });
  if (dob && dob > new Date()) return NextResponse.json({ error: "Birthday cannot be in the future." }, { status: 400 });
  if (gender && !CHILD_GENDERS.includes(gender as (typeof CHILD_GENDERS)[number])) return NextResponse.json({ error: "Select a valid gender." }, { status: 400 });
  if (tshirt && !SHIRT_SIZES.includes(tshirt as (typeof SHIRT_SIZES)[number])) return NextResponse.json({ error: "Select a valid T-shirt size." }, { status: 400 });
  if (guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) return NextResponse.json({ error: "Enter a valid guardian email." }, { status: 400 });

  const db = await parentDatabase();
  const eventObjectId = new ObjectId(eventId);
  const event = await db.collection("events").findOne({ _id: eventObjectId }, { projection: { _id: 1, feeMinor: 1 } });
  if (!event) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  const hasPayment = PAYMENT_STATUSES.includes(paymentStatus as (typeof PAYMENT_STATUSES)[number]);
  const paymentAmountMinor = Number(event.feeMinor ?? 0);
  if (hasPayment && (!Number.isSafeInteger(paymentAmountMinor) || paymentAmountMinor < 0 || paymentAmountMinor > MAX_AMOUNT_MINOR)) {
    return NextResponse.json({ error: "This event has an invalid registration fee." }, { status: 409 });
  }

  const now = new Date();
  const finalRegistrationStatus = registrationStatus || (paymentStatus === "pending" || paymentStatus === "failed" ? "pending" : "confirmed");
  const insertedId = new ObjectId();
  const session = db.client.startSession();
  try {
    await session.withTransaction(async () => {
      await db.collection("registrations").insertOne({
        _id: insertedId,
        eventId: eventObjectId,
        category: clean(body, "category", 120) || "Manual entry",
        status: finalRegistrationStatus,
        bibNumber: clean(body, "bibNumber", 64) || null,
        heat: clean(body, "heat", 64) || null,
        course: clean(body, "course", 120) || null,
        position: clean(body, "position", 64) || null,
        checkedIn: body.checkedIn === true,
        checkedInAt: body.checkedIn === true ? now : null,
        medicalNotes: clean(body, "medicalNotes", 4000),
        childSnapshot: {
          name: childName,
          dateOfBirth: dob,
          gender,
          school: clean(body, "school", 150),
          shirtSize: tshirt,
        },
        guardianSnapshot: {
          name: clean(body, "guardianName", 100), email: guardianEmail,
          phone: clean(body, "guardianPhone", 40), relationship: clean(body, "relation", 100),
        },
        consents: {
          participation: body.consentParticipation === true,
          medical: body.consentMedical === true,
          photos: body.consentPhotos === true,
        },
        createdBy: auth.user.email,
        createdAt: now,
        updatedAt: now,
      }, { session });

      if (hasPayment) {
        await db.collection("payments").insertOne({
          registrationId: insertedId,
          provider: paymentMethod === "online" ? "online" : "cash",
          amountMinor: paymentAmountMinor,
          currency: "INR",
          status: paymentStatus,
          ...(paymentStatus === "paid" ? { paidAt: now } : {}),
          recordedBy: auth.user.email,
          createdAt: now,
          updatedAt: now,
        }, { session });
      }
    });
  } catch {
    return NextResponse.json({ error: "Could not create the manual entry. Refresh and try again." }, { status: 500 });
  } finally {
    await session.endSession();
  }

  return NextResponse.json({ ok: true, registrationId: String(insertedId) }, { status: 201 });
}
