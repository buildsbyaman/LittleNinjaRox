import { boundedJson } from "@/lib/payment-security";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import { parentDatabase } from "@/lib/parent-registrations";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";
import { CHILD_GENDERS, normalizedChildGender } from "@/lib/child-gender";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid child ID." }, { status: 400 });

  let body: Record<string, unknown>;
  try { const parsed = await boundedJson(request, 16384); if (!parsed) throw new Error("Invalid body"); body = parsed; } catch { return NextResponse.json({ error: "Invalid profile details." }, { status: 400 }); }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const school = typeof body.school === "string" ? body.school.trim() : "";
  const gender = typeof body.gender === "string" ? body.gender.trim() : "";
  const shirtSize = typeof body.shirtSize === "string" ? body.shirtSize.trim() : "";
  const dateString = typeof body.dateOfBirth === "string" ? body.dateOfBirth : "";
  const dateOfBirth = /^\d{4}-\d{2}-\d{2}$/.test(dateString) ? new Date(`${dateString}T00:00:00.000Z`) : new Date(NaN);

  if (!name || name.length > 100 || school.length > 150 || (gender && !CHILD_GENDERS.includes(gender as typeof CHILD_GENDERS[number])) || (shirtSize && !SHIRT_SIZES.includes(shirtSize as typeof SHIRT_SIZES[number])) || Number.isNaN(dateOfBirth.getTime())) {
    return NextResponse.json({ error: "Enter a valid name, birthday, and profile details." }, { status: 400 });
  }

  const db = await parentDatabase();
  const childId = new ObjectId(id);
  const now = new Date();
  const result = await db.collection("children").updateOne(
    { _id: childId },
    { $set: { name, dateOfBirth, gender, school, shirtSize, updatedAt: now } },
  );
  if (!result.matchedCount) return NextResponse.json({ error: "Child profile not found." }, { status: 404 });


  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await getAuthenticatedAdmin(_request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid child ID." }, { status: 400 });

  const db = await parentDatabase();
  const childId = new ObjectId(id);
  const child = await db.collection("children").findOne({ _id: childId });
  if (!child) return NextResponse.json({ error: "Child profile not found." }, { status: 404 });

  const linked = await db.collection("registrations").find({ childId }).toArray();
  if (linked.length) {
    const keep = (snapshotValue: unknown, profileValue: unknown) => snapshotValue !== null && snapshotValue !== undefined && snapshotValue !== "" ? snapshotValue : profileValue ?? null;
    await db.collection("registrations").bulkWrite(linked.map(reg => {
      const snapshot = reg.childSnapshot ?? {};
      return {
        updateOne: {
          filter: { _id: reg._id },
          update: {
            $set: {
              childSnapshot: {
                ...snapshot,
                name: keep(snapshot.name, child.name),
                dateOfBirth: keep(snapshot.dateOfBirth, child.dateOfBirth),
                gender: normalizedChildGender(String(keep(snapshot.gender, child.gender) ?? "")),
                school: keep(snapshot.school, child.school),
                shirtSize: keep(snapshot.shirtSize, child.shirtSize),
              },
            },
          },
        },
      };
    }));
  }

  await db.collection("children").deleteOne({ _id: childId });
  return NextResponse.json({ deleted: true });
}
