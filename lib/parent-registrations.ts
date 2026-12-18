import { MongoClient, ObjectId } from "mongodb";
import type { AuthUser } from "./auth-session";
import { normalizedChildGender } from "./child-gender";
import { certificateEvent, formatEventVenue } from "./certificate-details";
import { completePastEvents, startOfTodayIST } from "./event-validation";
import { paymentDisplayState } from "./payment-security";
import { parseGoogleMapsUrl } from "./event-location";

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
    db.collection("events").find({ _id: { $in: eventIds } }, { projection: { name: 1, startsAt: 1, endsAt: 1, venue: 1, location: 1, googleMapsUrl: 1, certificatePolicy: 1 } }).toArray(),
  ]);
  const attemptIds = payments.map(payment => payment.attemptId).filter((id): id is ObjectId => id instanceof ObjectId);
  const attempts = attemptIds.length ? await db.collection("paymentAttempts").find({ _id: { $in: attemptIds } }).toArray() : [];
  const attemptsById = new Map(attempts.map(attempt => [String(attempt._id), attempt]));
  const latestPayment = new Map<string, (typeof payments)[number]>();
  for (const payment of payments) if (!latestPayment.has(String(payment.registrationId))) latestPayment.set(String(payment.registrationId), payment);
  const revoked = new Set(revokedCertificates.map(certificate => String(certificate.registrationId)));
  const eventsById = new Map(events.map(event => [String(event._id), event]));
  const now = new Date();
  return registrations.map((registration) => {
    const payment = latestPayment.get(String(registration._id));
    const attempt = payment?.attemptId ? attemptsById.get(String(payment.attemptId)) : null;
    const paidForCertificate = !payment?.attemptId || (attempt?.state === "paid" && payment.status === "paid");
    const child = registration.childSnapshot ?? {};
    const guardian = registration.guardianSnapshot ?? {};
    const consents = registration.consents ?? {};
    return {
      _id: String(registration._id),
      childId: registration.childId ? String(registration.childId) : null,
      childName: child.name,
      eventStartsAt: isoOrNull(eventsById.get(String(registration.eventId))?.startsAt),
      eventName: String(eventsById.get(String(registration.eventId))?.name ?? "Event"),
      venue: formatEventVenue(eventsById.get(String(registration.eventId))?.venue ?? eventsById.get(String(registration.eventId))?.location),
      googleMapsUrl: parseGoogleMapsUrl(eventsById.get(String(registration.eventId))?.googleMapsUrl) ?? "",
      dob: child.dateOfBirth instanceof Date ? child.dateOfBirth.toISOString() : child.dateOfBirth ?? null,
      gender: normalizedChildGender(String(child.gender ?? "")),
      school: child.school,
      tshirt: child.shirtSize,
      category: registration.category,
      registrationOptionLabel: typeof registration.registrationOption?.label === "string" ? registration.registrationOption.label : null,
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
      payment: payment ? { status: paymentDisplayState(attempt, payment.status), amount: payment.amountMinor / 100, paidAt: payment.paidAt instanceof Date ? payment.paidAt.toISOString() : payment.paidAt ?? null, paymentId: attempt?.providerPaymentId ?? payment.providerPaymentId ?? null, orderId: attempt?.providerOrderId ?? payment.providerOrderId ?? null, canCheckProvider: Boolean(attempt?.providerOrderId) } : null,
      couponCode: payment?.couponCode ?? null,
      certificateEvent: paidForCertificate && typeof child.name === "string" && child.name.trim()
        ? certificateEvent(registration.status, revoked.has(String(registration._id)) ? "revoked" : null, eventsById.get(String(registration.eventId)), now)
        : null,
    };
  });
}

export type RegistrationOption = {
  id: string;
  label: string;
  description?: string;
  fee: number;
};

export type OpenEvent = {
  id: string;
  slug: string;
  name: string;
  description: string;
  venue: string;
  googleMapsUrl: string;
  fee: number;
  registrationOptions?: RegistrationOption[];
  startsAt: string | null;
  endsAt: string | null;
  registrationClosesAt: string | null;
  registrationUrl: string | null;
  featured?: boolean;
};

export type PublicEvent = OpenEvent & { registrationOpen: boolean };

function toOpenEvent(event: Record<string, unknown> & { _id: unknown }): OpenEvent {
  return {
    id: String(event._id),
    slug: String(event.slug ?? ""),
    name: String(event.name ?? "Upcoming event"),
    description: String(event.description ?? ""),
    venue: formatEventVenue(event.venue ?? event.location),
    googleMapsUrl: parseGoogleMapsUrl(event.googleMapsUrl) ?? "",
    fee: typeof event.feeMinor === "number" ? event.feeMinor / 100 : 0,
    registrationOptions: Array.isArray(event.registrationOptions)
      ? event.registrationOptions
          .filter((opt): opt is { id: string; label: string; description?: string; feeMinor: number } =>
            Boolean(opt && typeof opt === "object" && typeof opt.id === "string" && typeof opt.label === "string" && typeof opt.feeMinor === "number"))
          .map(opt => ({
            id: opt.id,
            label: opt.label,
            ...(typeof opt.description === "string" && opt.description.trim() ? { description: opt.description.trim() } : {}),
            fee: opt.feeMinor / 100,
          }))
      : undefined,
    startsAt: isoOrNull(event.startsAt),
    endsAt: isoOrNull(event.endsAt),
    registrationClosesAt: isoOrNull(event.registrationClosesAt),
    registrationUrl: typeof event.registrationUrl === "string" && event.registrationUrl.trim() ? event.registrationUrl.trim() : null,
    featured: Boolean(event.featured),
  };
}

function isoOrNull(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  const text = String(value).trim();
  return text || null;
}

export async function openEvents(): Promise<OpenEvent[]> {
  const db = await parentDatabase();
  await completePastEvents(db);
  const projection = { slug: 1, name: 1, description: 1, venue: 1, location: 1, googleMapsUrl: 1, feeMinor: 1, registrationOptions: 1, startsAt: 1, endsAt: 1, registrationClosesAt: 1, registrationUrl: 1, featured: 1 };
  const featured = await db.collection("events").findOne({ featured: true }, { projection });
  if (featured) return [toOpenEvent(featured)];
  const now = new Date();
  const todayIST = startOfTodayIST(now);
  const events = await db.collection("events").find(
    {
      status: "open",
      $and: [
        { $or: [{ registrationOpensAt: { $exists: false } }, { registrationOpensAt: null }, { registrationOpensAt: { $lte: now } }] },
        { $or: [{ registrationClosesAt: { $exists: false } }, { registrationClosesAt: null }, { registrationClosesAt: { $gte: todayIST } }] },
        {
          $or: [
            { endsAt: { $gte: todayIST } },
            { endsAt: { $exists: false }, startsAt: { $gte: todayIST } },
            { endsAt: null, startsAt: { $gte: todayIST } },
            { endsAt: { $exists: false }, startsAt: { $exists: false } },
            { endsAt: null, startsAt: null },
          ],
        },
      ],
    },
    {
      projection,
    },
  ).sort({ startsAt: 1, createdAt: -1 }).toArray();

  const selected = events[0];
  return selected ? [toOpenEvent(selected)] : [];
}

export async function publicEvents(): Promise<{ current: PublicEvent[]; past: PublicEvent[] }> {
  const registrationEvents = await openEvents();
  const db = await parentDatabase();
  const events = await db.collection("events").find(
    { status: { $in: ["open", "closed", "completed"] } },
    { projection: { slug: 1, name: 1, description: 1, venue: 1, location: 1, googleMapsUrl: 1, feeMinor: 1, registrationOptions: 1, startsAt: 1, endsAt: 1, registrationClosesAt: 1, registrationUrl: 1, status: 1 } },
  ).toArray();
  const openIds = new Set(registrationEvents.map(event => event.id));
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const current: PublicEvent[] = [];
  const past: PublicEvent[] = [];
  for (const record of events) {
    const event = { ...toOpenEvent(record), registrationOpen: openIds.has(String(record._id)) };
    const lastDate = record.endsAt instanceof Date ? record.endsAt : record.startsAt;
    const ended = record.status === "completed" || (lastDate instanceof Date && lastDate < today);
    (ended ? past : current).push(event);
  }
  current.sort((a, b) => (a.startsAt ? Date.parse(a.startsAt) : Infinity) - (b.startsAt ? Date.parse(b.startsAt) : Infinity));
  past.sort((a, b) => (Date.parse(b.endsAt ?? b.startsAt ?? "") || 0) - (Date.parse(a.endsAt ?? a.startsAt ?? "") || 0));
  return { current, past };
}
