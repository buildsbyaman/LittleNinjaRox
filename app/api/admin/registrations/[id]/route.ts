import { boundedJson } from "@/lib/payment-security";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import { parentDatabase } from "@/lib/parent-registrations";

type Context = { params: Promise<{ id: string }> };

function parseDateOrNull(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const d = new Date(value.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function PATCH(request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid registration ID." }, { status: 400 });

  let body: Record<string, unknown>;
  try { const parsed = await boundedJson(request, 16384); if (!parsed) throw new Error("Invalid body"); body = parsed; } catch { return NextResponse.json({ error: "Invalid request payload." }, { status: 400 }); }

  const db = await parentDatabase();
  const regId = new ObjectId(id);
  const existing = await db.collection("registrations").findOne({ _id: regId });
  if (!existing) return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  const activeAttempt = existing.activeAttemptId ? await db.collection("paymentAttempts").findOne({ _id: existing.activeAttemptId }) : null;
  if (existing.activeAttemptId && activeAttempt?.state !== "paid") return NextResponse.json({ error: "This registration's payment is still pending or under review. Cancel it or reconcile payment before editing." }, { status: 409 });

  const now = new Date();
  const str = (key: string, fallback = "") => typeof body[key] === "string" ? body[key].trim() : fallback;
  const bool = (key: string, fallback = false) => typeof body[key] === "boolean" ? body[key] : fallback;

  const allowedStatuses = ["pending", "confirmed", "cancelled"];
  const status = str("status", String(existing.status ?? "pending"));
  if (!allowedStatuses.includes(status)) {
    return NextResponse.json({ error: "Invalid registration status." }, { status: 400 });
  }
  if (body.paymentStatus !== undefined || body.paymentAmount !== undefined || body.couponCode !== undefined) {
    const financial = await db.collection("payments").findOne({ registrationId: regId }, { sort: { createdAt: -1 } });
    if (financial?.attemptId) return NextResponse.json({ error: "Online payment records are provider controlled. Use reconciliation." }, { status: 409 });
  }

  const checkedIn = bool("checkedIn", Boolean(existing.checkedIn));
  const dobDate = body.dob !== undefined ? parseDateOrNull(body.dob) : (existing.childSnapshot?.dateOfBirth ?? null);
  const updateFields = {
    category: str("category", String(existing.category ?? "")),
    status,
    bibNumber: str("bibNumber", existing.bibNumber != null ? String(existing.bibNumber) : "") || null,
    heat: str("heat", existing.heat != null ? String(existing.heat) : "") || null,
    course: str("course", existing.course != null ? String(existing.course) : "") || null,
    checkedIn,
    checkedInAt: checkedIn ? (existing.checkedInAt ?? now) : null,
    position: str("position", existing.position != null ? String(existing.position) : "") || null,
    medicalNotes: str("medicalNotes", String(existing.medicalNotes ?? "")),
    "childSnapshot.name": str("childName", String(existing.childSnapshot?.name ?? "")),
    "childSnapshot.dateOfBirth": dobDate,
    "childSnapshot.gender": str("gender", String(existing.childSnapshot?.gender ?? "")),
    "childSnapshot.school": str("school", String(existing.childSnapshot?.school ?? "")),
    "childSnapshot.shirtSize": str("tshirt", String(existing.childSnapshot?.shirtSize ?? "")),
    "guardianSnapshot.name": str("guardianName", String(existing.guardianSnapshot?.name ?? "")),
    "guardianSnapshot.email": str("guardianEmail", String(existing.guardianSnapshot?.email ?? "")).toLowerCase(),
    "guardianSnapshot.phone": str("guardianPhone", String(existing.guardianSnapshot?.phone ?? "")),
    "guardianSnapshot.relationship": str("relation", String(existing.guardianSnapshot?.relationship ?? "")),
    "consents.participation": bool("consentParticipation", Boolean(existing.consents?.participation)),
    "consents.medical": bool("consentMedical", Boolean(existing.consents?.medical)),
    "consents.photos": bool("consentPhotos", Boolean(existing.consents?.photos)),
    updatedAt: now,
  };

  await db.collection("registrations").updateOne({ _id: regId }, { $set: updateFields });

  if (body.paymentStatus !== undefined || body.paymentAmount !== undefined || body.couponCode !== undefined) {
    const payDoc = await db.collection("payments").findOne({ registrationId: regId }, { sort: { createdAt: -1 } });
    if (payDoc) {
      const amountNum = typeof body.paymentAmount === "number" ? body.paymentAmount : Number(body.paymentAmount);
      await db.collection("payments").updateOne(
        { _id: payDoc._id },
        {
          $set: {
            status: typeof body.paymentStatus === "string" ? body.paymentStatus.trim() : payDoc.status,
            amountMinor: Number.isFinite(amountNum) && amountNum >= 0 ? Math.round(amountNum * 100) : payDoc.amountMinor,
            couponCode: typeof body.couponCode === "string" ? body.couponCode.trim() : (payDoc.couponCode ?? ""),
            updatedAt: now,
          },
        },
      );
    }
  }

  return NextResponse.json({ ok: true, checkedIn });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(_request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid registration ID." }, { status: 400 });

  const db = await parentDatabase();
  const regId = new ObjectId(id);
  const res = await db.collection("registrations").updateOne({ _id: regId }, { $set: { status: "cancelled", cancelledAt: new Date(), cancelledBy: auth.user.email, updatedAt: new Date() } });
  if (!res.matchedCount) return NextResponse.json({ error: "Registration not found." }, { status: 404 });

  return NextResponse.json({ cancelled: true });
}
