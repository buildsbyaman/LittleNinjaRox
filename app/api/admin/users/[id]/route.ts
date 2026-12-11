import { boundedJson } from "@/lib/payment-security";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAuthenticatedAdmin, normalizeEmail } from "@/lib/admin-auth";
import { parentDatabase } from "@/lib/parent-registrations";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });

  let body: Record<string, unknown>;
  try { const parsed = await boundedJson(request, 16384); if (!parsed) throw new Error("Invalid body"); body = parsed; } catch { return NextResponse.json({ error: "Invalid user payload." }, { status: 400 }); }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  if (!name || !email || !email.includes("@")) {
    return NextResponse.json({ error: "Provide a valid name and email." }, { status: 400 });
  }

  const db = await parentDatabase();
  const result = await db.collection("users").updateOne(
    { _id: new ObjectId(id) },
    { $set: { name, email, updatedAt: new Date() } },
  );
  if (!result.matchedCount) return NextResponse.json({ error: "User not found." }, { status: 404 });

  return NextResponse.json({ ok: true });
}
