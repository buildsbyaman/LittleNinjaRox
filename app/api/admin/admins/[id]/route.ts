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
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid admin ID." }, { status: 400 });

  let body: Record<string, unknown>;
  try { const parsed = await boundedJson(request, 16384); if (!parsed) throw new Error("Invalid body"); body = parsed; } catch { return NextResponse.json({ error: "Invalid admin payload." }, { status: 400 }); }

  const db = await parentDatabase();
  const adminId = new ObjectId(id);
  const target = await db.collection("admins").findOne({ _id: adminId });
  if (!target) return NextResponse.json({ error: "Admin record not found." }, { status: 404 });

  const nextActive = typeof body.active === "boolean" ? body.active : target.active !== false;
  if (!nextActive && normalizeEmail(String(target.email ?? "")) === normalizeEmail(auth.user.email)) {
    return NextResponse.json({ error: "You cannot deactivate your own admin access." }, { status: 400 });
  }

  await db.collection("admins").updateOne(
    { _id: adminId },
    {
      $set: {
        name: typeof body.name === "string" ? body.name.trim() : String(target.name ?? ""),
        active: nextActive,
        updatedAt: new Date(),
      },
    },
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(_request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid admin ID." }, { status: 400 });

  const db = await parentDatabase();
  const adminId = new ObjectId(id);
  const target = await db.collection("admins").findOne({ _id: adminId });
  if (!target) return NextResponse.json({ error: "Admin record not found." }, { status: 404 });

  if (normalizeEmail(String(target.email ?? "")) === normalizeEmail(auth.user.email)) {
    return NextResponse.json({ error: "You cannot remove your own admin access." }, { status: 400 });
  }

  await db.collection("admins").deleteOne({ _id: adminId });
  return NextResponse.json({ deleted: true });
}
