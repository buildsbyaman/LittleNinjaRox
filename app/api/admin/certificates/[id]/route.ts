import { boundedJson } from "@/lib/payment-security";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import { parentDatabase } from "@/lib/parent-registrations";

type Context = { params: Promise<{ id: string }> };
const CERT_STATUSES = ["pending", "issued", "revoked"] as const;

export async function PATCH(request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid certificate ID." }, { status: 400 });

  let body: Record<string, unknown>;
  try { const parsed = await boundedJson(request, 16384); if (!parsed) throw new Error("Invalid body"); body = parsed; } catch { return NextResponse.json({ error: "Invalid certificate payload." }, { status: 400 }); }

  const status = typeof body.status === "string" ? body.status.trim() : "";
  const certificateNumber = typeof body.certificateNumber === "string" ? body.certificateNumber.trim() : "";
  if (!CERT_STATUSES.includes(status as (typeof CERT_STATUSES)[number])) {
    return NextResponse.json({ error: "Invalid certificate status." }, { status: 400 });
  }

  const db = await parentDatabase();
  const certId = new ObjectId(id);
  const now = new Date();
  const update: Record<string, unknown> = {
    status,
    updatedAt: now,
  };
  if (certificateNumber) update.certificateNumber = certificateNumber;
  if (status === "issued") {
    update.issuedAt = now;
    update.issuedBy = auth.user.email;
  }

  const result = await db.collection("certificates").updateOne({ _id: certId }, { $set: update });
  if (!result.matchedCount) return NextResponse.json({ error: "Certificate record not found." }, { status: 404 });

  return NextResponse.json({ ok: true });
}
