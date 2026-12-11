import { boundedJson } from "@/lib/payment-security";
import { NextResponse } from "next/server";
import { getAuthenticatedAdmin, normalizeEmail } from "@/lib/admin-auth";
import { parentDatabase } from "@/lib/parent-registrations";

export async function POST(request: Request) {
  const auth = await getAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: Record<string, unknown>;
  try { const parsed = await boundedJson(request, 16384); if (!parsed) throw new Error("Invalid body"); body = parsed; } catch { return NextResponse.json({ error: "Invalid admin payload." }, { status: 400 }); }

  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid admin email address." }, { status: 400 });
  }

  const db = await parentDatabase();
  const existing = await db.collection("admins").findOne({ email });
  if (existing) {
    return NextResponse.json({ error: "This email is already in the admin list." }, { status: 409 });
  }

  const now = new Date();
  const inserted = await db.collection("admins").insertOne({
    email,
    name,
    active: true,
    addedBy: auth.user.email,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({
    admin: {
      id: String(inserted.insertedId),
      email,
      name,
      active: true,
      createdAt: now.toISOString(),
    },
  }, { status: 201 });
}
