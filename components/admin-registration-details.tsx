import type { AdminRegistration } from "@/lib/admin-data";
import { formatPersonName, paymentMethodLabel } from "@/lib/admin-formatting";
import { AdminFields } from "./admin-fields";

export function AdminRegistrationDetails({ registration, onClose, onEdit }: {
  registration: AdminRegistration;
  onClose: () => void;
  onEdit: () => void;
}) {
  return <>
    <h2>{formatPersonName(registration.childName, "Registration details")}</h2>
    <p>{registration.eventName}{registration.category ? ` · ${registration.category}` : ""}</p>
    <div className="admin-details-sections">
      <AdminFields values={{ Status: registration.status, BIB: registration.bibNumber, Heat: registration.heat, Course: registration.course, "Checked in": registration.checkedIn, Position: registration.position }} />
      <AdminFields values={{ Birthday: registration.dob, Gender: registration.gender, School: registration.school, "T-shirt size": registration.tshirt, "Medical notes": registration.medicalNotes }} />
      <AdminFields values={{ Guardian: formatPersonName(registration.guardianName), Relationship: registration.relation, Email: registration.guardianEmail, Phone: registration.guardianPhone }} />
      <AdminFields values={{ "Payment status": registration.payment?.status, Method: registration.payment ? paymentMethodLabel(registration.payment.provider) : "—", "Amount (₹)": registration.payment?.amount, "Payment ID": registration.payment?.providerPaymentId, "Order ID": registration.payment?.providerOrderId, Coupon: registration.payment?.couponCode, Participation: registration.consentParticipation, Medical: registration.consentMedical, Photos: registration.consentPhotos }} />
    </div>
    <div className="child-modal-actions">
      <button type="button" onClick={onClose}>Close</button>
      <button type="button" className="primary" onClick={onEdit}>Edit</button>
    </div>
  </>;
}
