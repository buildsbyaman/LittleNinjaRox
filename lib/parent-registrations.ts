import { MongoClient, ObjectId } from "mongodb";
import type { AuthUser } from "./auth-session";

let connection: Promise<MongoClient> | undefined;

export async function parentRegistrations(parent: AuthUser) {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Missing registration database configuration");
  connection ??= new MongoClient(uri, { serverSelectionTimeoutMS: 5000, maxPoolSize: 5 }).connect().catch(error => {
    connection = undefined;
    throw error;
  });
  const db = (await connection).db();
  const parentId = new ObjectId(parent.userId);
  const registrations = await db.collection("registrations").find({ parentUserId: parentId }).sort({ createdAt: -1 }).toArray();
  if (!registrations.length) return [];
  const ids = registrations.map((registration) => registration._id);
  const [payments, certificates] = await Promise.all([
    db.collection("payments").find({ registrationId: { $in: ids } }).sort({ createdAt: -1 }).toArray(),
    db.collection("certificates").find({ registrationId: { $in: ids } }).toArray(),
  ]);
  const latestPayment = new Map<string, (typeof payments)[number]>();
  for (const payment of payments) if (!latestPayment.has(String(payment.registrationId))) latestPayment.set(String(payment.registrationId), payment);
  const certByRegistration = new Map(certificates.map((certificate) => [String(certificate.registrationId), certificate]));
  return registrations.map((registration) => {
    const payment = latestPayment.get(String(registration._id));
    const certificate = certByRegistration.get(String(registration._id));
    const child = registration.childSnapshot ?? {};
    const guardian = registration.guardianSnapshot ?? {};
    const consents = registration.consents ?? {};
    return {
      _id: registration._id,
      childName: child.name,
      dob: child.dateOfBirth,
      gender: child.gender,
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
      createdAt: registration.createdAt,
      payment: payment ? { status: payment.status, amount: payment.amountMinor / 100, paidAt: payment.paidAt, paymentId: payment.providerPaymentId, orderId: payment.providerOrderId } : null,
      certificateSentAt: certificate?.issuedAt,
      certificateFileUrl: certificate?.fileUrl,
    };
  });
}
