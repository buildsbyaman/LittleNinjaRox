import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { ACCESS_COOKIE, decodeAccessToken } from "@/lib/auth-session";
import { parentChildren, parentDatabase } from "@/lib/parent-registrations";
import { CHILD_GENDERS } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";
import { boundedJson, limited, sameOriginMutation } from "@/lib/payment-security";

export async function GET() {
  const user = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  if (!user || !ObjectId.isValid(user.userId)) {
    return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  }
  const children = await parentChildren(user);
  return NextResponse.json({ children });
}

export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = decodeAccessToken((await cookies()).get(ACCESS_COOKIE)?.value);
  if (!user || !ObjectId.isValid(user.userId)) {
    return NextResponse.json({ error: "Your sign-in expired. Please sign in again." }, { status: 401 });
  }

  const body = await boundedJson(request, 4096);
  if (!body) return NextResponse.json({ error: "Invalid child profile details." }, { status: 400 });

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const school = typeof body.school === "string" ? body.school.trim() : "";
  const gender = typeof body.gender === "string" ? body.gender.trim() : "";
  const shirtSize = typeof body.shirtSize === "string" ? body.shirtSize.trim() : "";
  const dateString = typeof body.dateOfBirth === "string" ? body.dateOfBirth : "";
  const dateOfBirth = /^\d{4}-\d{2}-\d{2}$/.test(dateString) ? new Date(`${dateString}T00:00:00.000Z`) : new Date(NaN);

  if (
    !name ||
    name.length > 100 ||
    school.length > 150 ||
    !CHILD_GENDERS.includes(gender as typeof CHILD_GENDERS[number]) ||
    !SHIRT_SIZES.includes(shirtSize as typeof SHIRT_SIZES[number]) ||
    Number.isNaN(dateOfBirth.getTime()) ||
    dateOfBirth.toISOString().slice(0, 10) !== dateString ||
    dateOfBirth > new Date()
  ) {
    return NextResponse.json({ error: "Enter a valid child name, birthday, gender, and T-shirt size." }, { status: 400 });
  }

  const db = await parentDatabase();
  if (!await limited(db, "children-create", user.userId, 30, 3600)) return NextResponse.json({ error: "Too many profile changes." }, { status: 429 });
  const now = new Date();
  const doc = {
    parentUserId: new ObjectId(user.userId),
    name,
    dateOfBirth,
    gender,
    school,
    shirtSize,
    createdAt: now,
    updatedAt: now,
  };
  const inserted = await db.collection("children").insertOne(doc);

  return NextResponse.json({
    child: {
      id: String(inserted.insertedId),
      name,
      dateOfBirth: dateOfBirth.toISOString(),
      gender,
      school,
      shirtSize,
    },
  }, { status: 201 });
}
