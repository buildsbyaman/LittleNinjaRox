import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { decodeSession, SESSION_COOKIE } from "@/lib/auth-session";
import { parentRegistrations } from "@/lib/parent-registrations";
import "./dashboard.css";

export const metadata = { title: "Parent dashboard · LittleNinjaRox", robots: { index: false, follow: false } };

async function logout() {
  "use server";
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/");
}

function Fields({ values }: { values: Record<string, unknown> }) {
  return <dl className="parent-fields">{Object.entries(values).map(([label,value]) =>
    <div key={label}><dt>{label}</dt><dd>{value instanceof Date ? value.toLocaleDateString("en-IN", {timeZone:"Asia/Kolkata"}) : typeof value === "boolean" ? (value ? "Yes" : "No") : String(value ?? "").trim() || "—"}</dd></div>
  )}</dl>;
}

export default async function Dashboard() {
  const parent = decodeSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!parent) redirect("/");
  const entries = await parentRegistrations(parent).catch(() => null);
  return <main className="parent-page">
    <header><a className="brand" href="/"><img src="/logo.svg" alt="" width="34" height="34"/>LittleNinjaRox</a><form action={logout}><button>Sign out</button></form></header>
    <section className="parent-banner"><div><p>Parent dashboard</p><h1>Welcome, {parent.name.split(" ")[0]}</h1><span>{parent.email}</span></div></section>
    <section aria-label="Registrations"><h2>My registrations {entries && <small>{entries.length}</small>}</h2>
    {entries === null ? <article><p>Your registrations couldn’t be loaded.</p><a href="/dashboard">Try again <ArrowUpRight size={15}/></a></article> : entries.length === 0 ? <article><h3>No registrations yet</h3><p>Entries linked to your guardian account will appear here. If you registered with another Google account, sign in with that account.</p></article> : entries.map(r => <article key={String(r._id)}>
      <div className="parent-title"><div><p>{r.category || "Individual entry"}</p><h3>{r.childName}</h3></div><span>{r.payment?.status || "Payment status unavailable"}</span></div>
      <Fields values={{"Registration":r.reference, "Bib number":r.bibNumber ?? "Awaiting assignment", Heat:r.heat, Course:r.course, "Checked in":r.checkedIn, Position:r.position}}/>
      <details><summary>Child and guardian details</summary><Fields values={{Birthday:r.dob, Gender:r.gender, School:r.school, "T-shirt size":r.tshirt, Guardian:r.guardianName, Relationship:r.relation, Phone:r.guardianPhone, Email:r.guardianEmail, "Medical notes":r.medicalNotes}}/></details>
      <details><summary>Payment and registration details</summary><Fields values={{"Amount (₹)":r.payment?.amount, "Paid on":r.payment?.paidAt, "Payment ID":r.payment?.paymentId, "Order ID":r.payment?.orderId, Coupon:r.couponCode, "Discount (₹)":r.discountAmount, Registered:r.createdAt, "Checked in on":r.checkedInAt, "Certificate sent":r.certificateSentAt}}/></details>
      <details><summary>Permissions and consent</summary><Fields values={{Participation:r.consentParticipation, Medical:r.consentMedical, Photos:r.consentPhotos}}/></details>
    </article>)}</section></main>;
}
