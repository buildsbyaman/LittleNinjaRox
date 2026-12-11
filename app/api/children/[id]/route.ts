import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ACCESS_COOKIE, decodeAccessToken } from "@/lib/auth-session";
import { parentDatabase } from "@/lib/parent-registrations";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";
import { CHILD_GENDERS, normalizedChildGender } from "@/lib/child-gender";
import { boundedJson, limited, sameOriginMutation } from "@/lib/payment-security";

type Context = { params: Promise<{ id: string }> };

async function ownedChild(context: Context) {
  const user = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  const { id } = await context.params;
  if (!user || !ObjectId.isValid(id) || !ObjectId.isValid(user.userId)) return null;
  const db = await parentDatabase();
  const filter = { _id: new ObjectId(id), parentUserId: new ObjectId(user.userId) };
  const child = await db.collection("children").findOne(filter);
  return child ? { db, filter, child } : null;
}

export async function PATCH(request: Request, context: Context) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value)) return NextResponse.json({ error: "Your sign-in expired. Please try again." }, { status: 401 });
  const owned = await ownedChild(context);
  if (!owned) return NextResponse.json({ error: "Child profile not found." }, { status: 404 });
  if (!await limited(owned.db, "children-change", String(owned.filter.parentUserId), 60, 3600)) return NextResponse.json({ error: "Too many profile changes." }, { status: 429 });
  const body = await boundedJson(request, 4096);
  if (!body) return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const school = typeof body.school === "string" ? body.school.trim() : "";
  const gender = typeof body.gender === "string" ? body.gender.trim() : "";
  const shirtSize = typeof body.shirtSize === "string" ? body.shirtSize.trim() : "";
  const dateString = typeof body.dateOfBirth === "string" ? body.dateOfBirth : "";
  const dateOfBirth = /^\d{4}-\d{2}-\d{2}$/.test(dateString) ? new Date(`${dateString}T00:00:00.000Z`) : new Date(NaN);
  if (!name || name.length > 100 || school.length > 150 || !CHILD_GENDERS.includes(gender as typeof CHILD_GENDERS[number]) || !SHIRT_SIZES.includes(shirtSize as typeof SHIRT_SIZES[number]) || Number.isNaN(dateOfBirth.getTime()) || dateOfBirth.toISOString().slice(0, 10) !== dateString || dateOfBirth > new Date()) {
    return NextResponse.json({ error: "Enter a valid name, birthday and profile details." }, { status: 400 });
  }
  const update = { name, dateOfBirth, gender, school, shirtSize, updatedAt: new Date() };
  await owned.db.collection("children").updateOne(owned.filter, { $set: update });
  return NextResponse.json({ child: { id: String(owned.child._id), name, dateOfBirth: dateOfBirth.toISOString(), gender, school, shirtSize } });
}

export async function DELETE(_request: Request, context: Context) {
  if (!sameOriginMutation(_request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value)) return NextResponse.json({ error: "Your sign-in expired. Please try again." }, { status: 401 });
  const owned = await ownedChild(context);
  if (!owned) return NextResponse.json({ error: "Child profile not found." }, { status: 404 });
  if (!await limited(owned.db, "children-change", String(owned.filter.parentUserId), 60, 3600)) return NextResponse.json({ error: "Too many profile changes." }, { status: 429 });
  const registrations = owned.db.collection("registrations");
  const linked = await registrations.find({ childId: owned.child._id, parentUserId: owned.filter.parentUserId }).toArray();
  if (linked.length) {
    const keep = (snapshotValue: unknown, profileValue: unknown) => snapshotValue !== null && snapshotValue !== undefined && snapshotValue !== "" ? snapshotValue : profileValue ?? null;
    const saved = await registrations.bulkWrite(linked.map(registration => {
      const snapshot = registration.childSnapshot ?? {};
      return { updateOne: {
        filter: { _id: registration._id, childId: owned.child._id, parentUserId: owned.filter.parentUserId },
        update: { $set: { childSnapshot: {
          ...snapshot,
          name: keep(snapshot.name, owned.child.name),
          dateOfBirth: keep(snapshot.dateOfBirth, owned.child.dateOfBirth),
          gender: normalizedChildGender(String(keep(snapshot.gender, owned.child.gender) ?? "")),
          school: keep(snapshot.school, owned.child.school),
          shirtSize: keep(snapshot.shirtSize, owned.child.shirtSize),
        } } },
      } };
    }));
    if (saved.matchedCount !== linked.length) return NextResponse.json({ error: "The event registrations changed. Refresh the page and try again." }, { status: 409 });
  }
  await owned.db.collection("children").deleteOne(owned.filter);
  return NextResponse.json({ deleted: true });
}
