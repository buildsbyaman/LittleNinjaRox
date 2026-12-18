import { parentDatabase } from "@/lib/parent-registrations";
import { ObjectId } from "mongodb";
import { normalizedChildGender } from "@/lib/child-gender";
import { certificateEvent, formatEventVenue, type CertificateDetails } from "@/lib/certificate-details";
import { completePastEvents } from "@/lib/event-validation";
import { mapStoredCategories, type EventCategoryRule } from "@/lib/event-categories";
import { paymentDisplayState } from "@/lib/payment-security";
import { parseGoogleMapsUrl } from "@/lib/event-location";

function isoOrNull(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  const text = String(value).trim();
  return text || null;
}

export type AdminRegistration = {
  id: string;
  eventId: string;
  eventName: string;
  venue: string;
  googleMapsUrl: string;
  childId: string | null;
  parentUserId: string | null;
  category: string;
  registrationOptionLabel: string | null;
  status: string;
  bibNumber: string;
  heat: string;
  course: string;
  checkedIn: boolean;
  position: string;
  childName: string;
  dob: string | null;
  gender: string;
  school: string;
  tshirt: string;
  guardianName: string;
  guardianEmail: string;
  guardianPhone: string;
  relation: string;
  medicalNotes: string;
  consentParticipation: boolean;
  consentMedical: boolean;
  consentPhotos: boolean;
  payment: {
    id: string;
    attemptId?: string;
    provider: string;
    providerPaymentId: string;
    providerOrderId: string;
    status: string;
    amount: number;
    discountAmount: number;
    couponCode: string;
    paidAt: string | null;
  } | null;
  createdAt: string | null;
};

export type AdminEvent = {
  id: string;
  slug: string;
  name: string;
  description: string;
  venue: string;
  googleMapsUrl: string;
  startsAt: string | null;
  endsAt: string | null;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  registrationUrl: string;
  fee: number;
  status: string;
  categories: EventCategoryRule[];
  certificateEnabled: boolean;
  featured: boolean;
  certificateVisibleFrom: string | null;
  createdAt: string | null;
};

export type AdminChild = {
  id: string;
  parentUserId: string | null;
  parentName: string;
  parentEmail: string;
  name: string;
  dateOfBirth: string;
  gender: string;
  school: string;
  shirtSize: string;
  createdAt: string | null;
};

export type AdminCertificate = {
  id: string;
  registrationId: string;
  childName: string;
  eventName: string;
  category: string;
  bibNumber: string;
  status: string;
  certificateNumber: string;
  issuedAt: string | null;
  details: CertificateDetails | null;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  googleId: string;
  createdAt: string | null;
};

export type AdminAccount = {
  id: string;
  email: string;
  name: string;
  active: boolean;
  createdAt: string | null;
};

export type AdminDashboardData = {
  registrations: AdminRegistration[];
  events: AdminEvent[];
  children: AdminChild[];
  certificates: AdminCertificate[];
  users: AdminUser[];
  admins: AdminAccount[];
};

export async function loadAdminDashboardData(): Promise<AdminDashboardData> {
  const db = await parentDatabase();
  await completePastEvents(db);
  const [regDocs, payDocs, eventDocs, childDocs, certDocs, userDocs, adminDocs] = await Promise.all([
    db.collection("registrations").find({}).sort({ createdAt: -1 }).toArray(),
    db.collection("payments").find({}).sort({ createdAt: -1 }).toArray(),
    db.collection("events").find({}).sort({ startsAt: -1, createdAt: -1 }).toArray(),
    db.collection("children").find({}).sort({ createdAt: -1 }).toArray(),
    db.collection("certificates").find({}).sort({ createdAt: -1 }).toArray(),
    db.collection("users").find({}).sort({ createdAt: -1 }).toArray(),
    db.collection("admins").find({}).sort({ createdAt: 1 }).toArray(),
  ]);
  const attemptIds = payDocs.map(pay => pay.attemptId).filter((id): id is ObjectId => id instanceof ObjectId);
  const attemptDocs = attemptIds.length ? await db.collection("paymentAttempts").find({ _id: { $in: attemptIds } }).toArray() : [];
  const attemptsById = new Map(attemptDocs.map(attempt => [String(attempt._id), attempt]));

  const eventsById = new Map(eventDocs.map(doc => [String(doc._id), doc]));
  const usersById = new Map(userDocs.map(doc => [String(doc._id), doc]));
  const latestPaymentByReg = new Map<string, (typeof payDocs)[number]>();
  for (const pay of payDocs) {
    const key = String(pay.registrationId);
    if (!latestPaymentByReg.has(key)) latestPaymentByReg.set(key, pay);
  }
  const regsById = new Map(regDocs.map(doc => [String(doc._id), doc]));
  const now = new Date();

  const registrations: AdminRegistration[] = regDocs.map(reg => {
    const pay = latestPaymentByReg.get(String(reg._id));
    const attempt = pay?.attemptId ? attemptsById.get(String(pay.attemptId)) : null;
    const ev = eventsById.get(String(reg.eventId));
    const child = reg.childSnapshot ?? {};
    const guardian = reg.guardianSnapshot ?? {};
    const consents = reg.consents ?? {};
    return {
      id: String(reg._id),
      eventId: reg.eventId ? String(reg.eventId) : "",
      eventName: String(ev?.name ?? reg.category ?? "Event"),
      venue: formatEventVenue(ev?.venue ?? ev?.location),
      googleMapsUrl: parseGoogleMapsUrl(ev?.googleMapsUrl) ?? "",
      childId: reg.childId ? String(reg.childId) : null,
      parentUserId: reg.parentUserId ? String(reg.parentUserId) : null,
      category: String(reg.category ?? ""),
      registrationOptionLabel: typeof reg.registrationOption?.label === "string" ? reg.registrationOption.label : null,
      status: String(reg.status ?? "pending"),
      bibNumber: reg.bibNumber != null ? String(reg.bibNumber) : "",
      heat: reg.heat != null ? String(reg.heat) : "",
      course: reg.course != null ? String(reg.course) : "",
      checkedIn: Boolean(reg.checkedIn),
      position: reg.position != null ? String(reg.position) : "",
      childName: String(child.name ?? ""),
      dob: isoOrNull(child.dateOfBirth),
      gender: normalizedChildGender(String(child.gender ?? "")),
      school: String(child.school ?? ""),
      tshirt: String(child.shirtSize ?? ""),
      guardianName: String(guardian.name ?? ""),
      guardianEmail: String(guardian.email ?? ""),
      guardianPhone: String(guardian.phone ?? ""),
      relation: String(guardian.relationship ?? ""),
      medicalNotes: String(reg.medicalNotes ?? ""),
      consentParticipation: Boolean(consents.participation),
      consentMedical: Boolean(consents.medical),
      consentPhotos: Boolean(consents.photos),
      payment: pay ? {
        id: String(pay._id),
        attemptId: pay.attemptId ? String(pay.attemptId) : undefined,
        provider: String(pay.provider ?? ""),
        providerPaymentId: String(attempt?.providerPaymentId ?? pay.providerPaymentId ?? ""),
        providerOrderId: String(attempt?.providerOrderId ?? pay.providerOrderId ?? ""),
        status: paymentDisplayState(attempt, String(pay.status ?? "")),
        amount: typeof pay.amountMinor === "number" ? pay.amountMinor / 100 : 0,
        discountAmount: typeof pay.discountAmountMinor === "number" ? pay.discountAmountMinor / 100 : 0,
        couponCode: String(pay.couponCode ?? ""),
        paidAt: isoOrNull(pay.paidAt),
      } : null,
      createdAt: isoOrNull(reg.createdAt),
    };
  });

  const events: AdminEvent[] = eventDocs.map(ev => ({
    id: String(ev._id),
    slug: String(ev.slug ?? ""),
    name: String(ev.name ?? ""),
    description: String(ev.description ?? ""),
    venue: formatEventVenue(ev.venue ?? ev.location),
    googleMapsUrl: parseGoogleMapsUrl(ev.googleMapsUrl) ?? "",
    startsAt: isoOrNull(ev.startsAt),
    endsAt: isoOrNull(ev.endsAt),
    registrationOpensAt: isoOrNull(ev.registrationOpensAt),
    registrationClosesAt: isoOrNull(ev.registrationClosesAt),
    registrationUrl: String(ev.registrationUrl ?? ""),
    fee: typeof ev.feeMinor === "number" ? ev.feeMinor / 100 : 0,
    status: String(ev.status ?? "draft"),
    categories: mapStoredCategories(ev.categories),
    certificateEnabled: Boolean(ev.certificatePolicy?.enabled),
    featured: Boolean(ev.featured),
    certificateVisibleFrom: isoOrNull(ev.certificatePolicy?.visibleFrom),
    createdAt: isoOrNull(ev.createdAt),
  }));

  const children: AdminChild[] = childDocs.map(child => {
    const parent = usersById.get(String(child.parentUserId));
    return {
      id: String(child._id),
      parentUserId: child.parentUserId ? String(child.parentUserId) : null,
      parentName: String(parent?.name ?? ""),
      parentEmail: String(parent?.email ?? ""),
      name: String(child.name ?? ""),
      dateOfBirth: isoOrNull(child.dateOfBirth) ?? "",
      gender: normalizedChildGender(String(child.gender ?? "")),
      school: String(child.school ?? ""),
      shirtSize: String(child.shirtSize ?? ""),
      createdAt: isoOrNull(child.createdAt),
    };
  });

  const certificates: AdminCertificate[] = certDocs.map(cert => {
    const reg = regsById.get(String(cert.registrationId));
    const ev = eventsById.get(String(cert.eventId ?? reg?.eventId));
    const childName = String(reg?.childSnapshot?.name ?? "");
    const certEvent = reg && childName ? certificateEvent(reg.status, cert.status === "revoked" ? "revoked" : null, ev, now) : null;
    return {
      id: String(cert._id),
      registrationId: cert.registrationId ? String(cert.registrationId) : "",
      childName: childName || "Participant",
      eventName: String(ev?.name ?? reg?.category ?? "Event"),
      category: String(reg?.category ?? ""),
      bibNumber: reg?.bibNumber != null ? String(reg.bibNumber) : "",
      status: String(cert.status ?? "pending"),
      certificateNumber: String(cert.certificateNumber ?? ""),
      issuedAt: isoOrNull(cert.issuedAt),
      details: certEvent ? {
        ...certEvent,
        participant: childName,
        school: String(reg?.childSnapshot?.school ?? ""),
        category: String(reg?.category ?? ""),
        bibNumber: reg?.bibNumber != null ? String(reg.bibNumber) : "",
        heat: reg?.heat != null ? String(reg.heat) : "",
        course: reg?.course != null ? String(reg.course) : "",
        position: reg?.position != null ? String(reg.position) : "",
      } : null,
    };
  });

  const users: AdminUser[] = userDocs.map(u => ({
    id: String(u._id),
    name: String(u.name ?? ""),
    email: String(u.email ?? ""),
    googleId: String(u.googleId ?? ""),
    createdAt: isoOrNull(u.createdAt),
  }));

  const admins: AdminAccount[] = adminDocs.map(a => ({
    id: String(a._id),
    email: String(a.email ?? ""),
    name: String(a.name ?? ""),
    active: a.active !== false,
    createdAt: isoOrNull(a.createdAt),
  }));

  return { registrations, events, children, certificates, users, admins };
}
