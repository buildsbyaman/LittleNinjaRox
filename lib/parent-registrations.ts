import { MongoClient, ObjectId } from "mongodb";
import type { AuthUser } from "./auth-session";
import { normalizedChildGender } from "./child-gender";
import { certificateEvent } from "./certificate-details";

let connection: Promise<MongoClient> | undefined;

export async function parentDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Missing registration database configuration");
  connection ??= new MongoClient(uri, { serverSelectionTimeoutMS: 5000, maxPoolSize: 5 }).connect().catch(error => {
    connection = undefined;
    throw error;
  });
  return (await connection).db();
}

export async function parentChildren(parent: AuthUser) {
  const db = await parentDatabase();
  const children = await db.collection("children").find({ parentUserId: new ObjectId(parent.userId) }).sort({ createdAt: 1 }).toArray();
  return children.map(child => ({
    id: String(child._id),
    name: String(child.name ?? ""),
    dateOfBirth: child.dateOfBirth instanceof Date ? child.dateOfBirth.toISOString() : String(child.dateOfBirth ?? ""),
    gender: normalizedChildGender(String(child.gender ?? "")),
    school: String(child.school ?? ""),
    shirtSize: String(child.shirtSize ?? ""),
  }));
}

export async function parentRegistrations(parent: AuthUser) {
  const db = await parentDatabase();
  const parentId = new ObjectId(parent.userId);
  const registrations = await db.collection("registrations").find({ parentUserId: parentId }).sort({ createdAt: -1 }).toArray();
  if (!registrations.length) return [];
  const ids = registrations.map((registration) => registration._id);
  const eventIds = registrations.map(registration => registration.eventId);
  const [payments, revokedCertificates, events] = await Promise.all([
    db.collection("payments").find({ registrationId: { $in: ids } }).sort({ createdAt: -1 }).toArray(),
    db.collection("certificates").find({ parentUserId: parentId, registrationId: { $in: ids }, status: "revoked" }, { projection: { registrationId: 1 } }).toArray(),
    db.collection("events").find({ _id: { $in: eventIds } }, { projection: { name: 1, startsAt: 1, endsAt: 1, venue: 1, location: 1, certificatePolicy: 1 } }).toArray(),
  ]);
  const latestPayment = new Map<string, (typeof payments)[number]>();
  for (const payment of payments) if (!latestPayment.has(String(payment.registrationId))) latestPayment.set(String(payment.registrationId), payment);
  const revoked = new Set(revokedCertificates.map(certificate => String(certificate.registrationId)));
  const eventsById = new Map(events.map(event => [String(event._id), event]));
  const now = new Date();
  return registrations.map((registration) => {
    const payment = latestPayment.get(String(registration._id));
    const child = registration.childSnapshot ?? {};
    const guardian = registration.guardianSnapshot ?? {};
    const consents = registration.consents ?? {};
    return {
      _id: String(registration._id),
      childId: registration.childId ? String(registration.childId) : null,
      childName: child.name,
      dob: child.dateOfBirth instanceof Date ? child.dateOfBirth.toISOString() : child.dateOfBirth ?? null,
      gender: normalizedChildGender(String(child.gender ?? "")),
      school: child.school,
      tshirt: child.shirtSize,
      category: registration.category,
      bibNumber: registration.bibNumber,
      heat: registration.heat,
      course: registration.course,
      checkedIn: registration.checkedIn,
      position: registration.position,
      guardianName: guardian.name,
      guardianEmail: guardian.email,
      guardianPhone: guardian.phone,
      relation: guardian.relationship,
      medicalNotes: registration.medicalNotes,
      consentParticipation: consents.participation,
      consentMedical: consents.medical,
      consentPhotos: consents.photos,
      createdAt: registration.createdAt instanceof Date ? registration.createdAt.toISOString() : registration.createdAt ?? null,
      payment: payment ? { status: payment.status, amount: payment.amountMinor / 100, paidAt: payment.paidAt instanceof Date ? payment.paidAt.toISOString() : payment.paidAt ?? null, paymentId: payment.providerPaymentId ?? null, orderId: payment.providerOrderId ?? null } : null,
      couponCode: payment?.couponCode ?? null,
      certificateEvent: typeof child.name === "string" && child.name.trim()
        ? certificateEvent(registration.status, revoked.has(String(registration._id)) ? "revoked" : null, eventsById.get(String(registration.eventId)), now)
        : null,
    };
  });
}

export type OpenEvent = {
  id: string;
  slug: string;
  name: string;
  description: string;
  venue: string;
  startsAt: string | null;
  endsAt: string | null;
  registrationClosesAt: string | null;
  registrationUrl: string | null;
};

function isoOrNull(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  const text = String(value).trim();
  return text || null;
}

export async function openEvents(): Promise<OpenEvent[]> {
  const db = await parentDatabase();
  const now = new Date();
  const events = await db.collection("events").find(
    {
      status: "open",
      $and: [
        { $or: [{ registrationOpensAt: { $exists: false } }, { registrationOpensAt: null }, { registrationOpensAt: { $lte: now } }] },
        { $or: [{ registrationClosesAt: { $exists: false } }, { registrationClosesAt: null }, { registrationClosesAt: { $gte: now } }] },
      ],
    },
    {
      projection: {
        slug: 1,
        name: 1,
        description: 1,
        venue: 1,
        location: 1,
        startsAt: 1,
        endsAt: 1,
        registrationClosesAt: 1,
        registrationUrl: 1,
      },
    },
  ).sort({ startsAt: 1, createdAt: -1 }).toArray();

  return events.map(event => ({
    id: String(event._id),
    slug: String(event.slug ?? ""),
    name: String(event.name ?? "Upcoming event"),
    description: String(event.description ?? ""),
    venue: String(event.venue ?? event.location ?? ""),
    startsAt: isoOrNull(event.startsAt),
    endsAt: isoOrNull(event.endsAt),
    registrationClosesAt: isoOrNull(event.registrationClosesAt),
    registrationUrl: typeof event.registrationUrl === "string" && event.registrationUrl.trim() ? event.registrationUrl.trim() : null,
  }));
}
