import type { AdminChild, AdminEvent, AdminRegistration } from "./admin-data";
import { adminDateInput } from "./admin-formatting";

export type RegistrationDraft = Pick<AdminRegistration,
  "category" | "status" | "bibNumber" | "heat" | "course" | "position" | "checkedIn" |
  "childName" | "gender" | "school" | "tshirt" | "guardianName" | "guardianEmail" |
  "guardianPhone" | "relation" | "medicalNotes" | "consentParticipation" |
  "consentMedical" | "consentPhotos"> & {
    dob: string;
    paymentStatus: string;
    paymentAmount: string;
  };

export function emptyRegistrationDraft(): RegistrationDraft {
  return {
    category: "", status: "", bibNumber: "", heat: "", course: "", position: "",
    checkedIn: false, childName: "", dob: "", gender: "", school: "", tshirt: "",
    guardianName: "", guardianEmail: "", guardianPhone: "", relation: "",
    medicalNotes: "", consentParticipation: false, consentMedical: false,
    consentPhotos: false, paymentStatus: "", paymentAmount: "",
  };
}

export type ManualRegistrationDraft = Omit<RegistrationDraft, "paymentStatus" | "paymentAmount"> & {
  eventId: string;
  paymentStatus: "none" | "paid" | "pending" | "failed";
  paymentMethod: "cash" | "online";
};

export function emptyManualRegistrationDraft(): ManualRegistrationDraft {
  return {
    eventId: "", childName: "", category: "", status: "confirmed", bibNumber: "", heat: "", course: "", position: "",
    checkedIn: false, dob: "", gender: "", school: "", tshirt: "", guardianName: "", guardianEmail: "", guardianPhone: "",
    relation: "", medicalNotes: "", consentParticipation: false, consentMedical: false, consentPhotos: false, paymentStatus: "none",
    paymentMethod: "cash",
  };
}

export function registrationDraft(item: AdminRegistration): RegistrationDraft {
  return {
    category: item.category, status: item.status, bibNumber: item.bibNumber,
    heat: item.heat, course: item.course, position: item.position, checkedIn: item.checkedIn,
    childName: item.childName, dob: adminDateInput(item.dob), gender: item.gender,
    school: item.school, tshirt: item.tshirt, guardianName: item.guardianName,
    guardianEmail: item.guardianEmail, guardianPhone: item.guardianPhone,
    relation: item.relation, medicalNotes: item.medicalNotes,
    consentParticipation: item.consentParticipation, consentMedical: item.consentMedical,
    consentPhotos: item.consentPhotos, paymentStatus: item.payment?.status ?? "",
    paymentAmount: item.payment ? String(item.payment.amount) : "",
  };
}

export type EventCategoryDraft = { name: string; minAge: string | number; maxAge: string | number; gender: string };
export type EventDraft = {
  name: string; description: string; venue: string; googleMapsUrl: string; fee: string;
  startsAt: string; endsAt: string; registrationOpensAt: string;
  registrationClosesAt: string; status: string; categories: EventCategoryDraft[];
  certificateEnabled: boolean; certificateVisibleFrom: string;
};

export function eventDraft(item: AdminEvent | null): EventDraft {
  return item ? {
    name: item.name, description: item.description, venue: item.venue, googleMapsUrl: item.googleMapsUrl,
    fee: String(item.fee ?? 0), startsAt: adminDateInput(item.startsAt),
    endsAt: adminDateInput(item.endsAt), registrationOpensAt: adminDateInput(item.registrationOpensAt),
    registrationClosesAt: adminDateInput(item.registrationClosesAt), status: item.status,
    categories: (item.categories ?? []).map(c => ({
      name: c.name, minAge: c.minAge ?? "", maxAge: c.maxAge ?? "", gender: c.gender ?? "Any",
    })),
    certificateEnabled: item.certificateEnabled,
    certificateVisibleFrom: adminDateInput(item.certificateVisibleFrom),
  } : {
    name: "", description: "", venue: "", googleMapsUrl: "", fee: "", startsAt: "", endsAt: "",
    registrationOpensAt: "", registrationClosesAt: "", status: "open",
    categories: [{ name: "", minAge: "", maxAge: "", gender: "Any" }],
    certificateEnabled: false, certificateVisibleFrom: "",
  };
}

export type ChildDraft = Pick<AdminChild, "name" | "school" | "gender" | "shirtSize"> & { dateOfBirth: string };
export function emptyChildDraft(): ChildDraft {
  return { name: "", dateOfBirth: "", school: "", gender: "", shirtSize: "" };
}
export function childDraft(item: AdminChild): ChildDraft {
  return { name: item.name, dateOfBirth: adminDateInput(item.dateOfBirth), school: item.school, gender: item.gender, shirtSize: item.shirtSize };
}
