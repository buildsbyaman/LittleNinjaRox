import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ACCESS_COOKIE, decodeAccessToken } from "@/lib/auth-session";
import { parentDatabase } from "@/lib/parent-registrations";
import { certificateEvent } from "@/lib/certificate-details";
import { boundedJson, limited, sameOriginMutation } from "@/lib/payment-security";

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  if (!user || !ObjectId.isValid(user.userId)) {
    return NextResponse.json({ error: "Your sign-in expired. Please sign in again." }, { status: 401 });
  }

  const body = await boundedJson(request, 512);
  if (!body) return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });

  const registrationId = typeof body.registrationId === "string" ? body.registrationId.trim() : "";
  if (!ObjectId.isValid(registrationId)) {
    return NextResponse.json({ error: "Invalid registration ID." }, { status: 400 });
  }

  const db = await parentDatabase();
  if (!await limited(db, "certificate-issue", user.userId, 60, 3600)) return NextResponse.json({ error: "Too many certificate requests." }, { status: 429 });
  const regId = new ObjectId(registrationId);
  const parentId = new ObjectId(user.userId);
  const registration = await db.collection("registrations").findOne({ _id: regId, parentUserId: parentId });
  if (!registration) {
    return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  }

  const [event, existingCert] = await Promise.all([
    db.collection("events").findOne(
      { _id: registration.eventId },
      { projection: { name: 1, startsAt: 1, endsAt: 1, venue: 1, location: 1, certificatePolicy: 1 } },
    ),
    db.collection("certificates").findOne({ registrationId: regId }),
  ]);
  const payment = await db.collection("payments").findOne({ registrationId: regId }, { sort: { createdAt: -1 } });
  const attempt = payment?.attemptId ? await db.collection("paymentAttempts").findOne({ _id: payment.attemptId, parentUserId: parentId }) : null;
  if (payment?.attemptId && (attempt?.state !== "paid" || payment.status !== "paid")) return NextResponse.json({ error: "Payment is not settled." }, { status: 403 });

  if (existingCert?.status === "revoked") {
    return NextResponse.json({ error: "This certificate has been revoked." }, { status: 403 });
  }

  const now = new Date();
  const eligible = certificateEvent(
    registration.status,
    existingCert?.status ?? null,
    event ?? undefined,
    now,
  );
  if (!eligible) {
    return NextResponse.json({ error: "This certificate is not eligible yet." }, { status: 403 });
  }

  if (existingCert?.status !== "issued") {
    await db.collection("certificates").updateOne(
      { registrationId: regId },
      {
        $set: {
          status: "issued",
          issuedAt: existingCert?.issuedAt ?? now,
          issuedBy: existingCert?.issuedBy ?? "parent-portal",
          updatedAt: now,
        },
        $setOnInsert: {
          registrationId: regId,
          eventId: registration.eventId ?? null,
          childId: registration.childId ?? null,
          parentUserId: parentId,
          createdAt: now,
        },
      },
      { upsert: true },
    );
  }

  return NextResponse.json({
    ok: true,
    status: "issued",
    certificateNumber: existingCert?.certificateNumber ?? null,
  });
}
