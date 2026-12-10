"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, Award } from "lucide-react";

type Entry = Record<string, any>;
type Tab = "registrations" | "children" | "certificates" | "support";
function Fields({ values }: { values: Record<string, unknown> }) {
  return <dl className="parent-fields">{Object.entries(values).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value instanceof Date ? value.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : typeof value === "boolean" ? (value ? "Yes" : "No") : String(value ?? "").trim() || "—"}</dd></div>)}</dl>;
}
export function DashboardTabs({ entries, loadError }: { entries: Entry[] | null; loadError: boolean }) {
  const [active, setActive] = useState<Tab>("registrations");
  const tabsRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = tabsRef.current;
    const selected = root?.querySelector<HTMLButtonElement>("[aria-selected=true]");
    if (!root || !selected) return;
    root.style.setProperty("--active-tab-left", `${selected.offsetLeft}px`);
    root.style.setProperty("--active-tab-width", `${selected.offsetWidth}px`);
  }, [active]);
  const children = Array.from(new Map((entries ?? []).map((entry) => [String(entry.childName ?? "").trim().toLocaleLowerCase(), entry])).values()).filter((entry) => entry.childName);
  const tabs: { id: Tab; label: string }[] = [
    { id: "registrations", label: "Registrations" },
    { id: "children", label: "Children" },
    { id: "certificates", label: "Certificates" },
    { id: "support", label: "Support" },
  ];
  return <section className="dashboard-section" aria-label="Parent account information">
    <div className="dashboard-tabs" ref={tabsRef} role="tablist" aria-label="Dashboard sections">
      {tabs.map(({ id, label }) => <button key={id} id={`tab-${id}`} role="tab" aria-selected={active === id} aria-controls={`panel-${id}`} className={active === id ? "is-active" : ""} onClick={() => setActive(id)}>{label}</button>)}
    </div>
    <div className="dashboard-panel-viewport">
    <div className="dashboard-panel-track" style={{ transform: `translateX(-${tabs.findIndex((tab) => tab.id === active) * 100}%)` }}>
    {active === "registrations" && <div id="panel-registrations" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-registrations">
      {loadError ? <article><p>Your registrations couldn’t be loaded.</p><a href="/dashboard">Try again <ArrowUpRight size={15}/></a></article> : entries?.length === 0 ? <article><h3>No registrations yet</h3><p>Entries linked to your guardian account will appear here. If you registered with another Google account, sign in with that account.</p></article> : entries?.map((r, i) => <article key={String(r._id ?? i)}>
        <div className="parent-title"><div><p>{r.category || "Individual entry"}</p><h3>{r.childName}</h3></div><span>{r.payment?.status || "Payment status unavailable"}</span></div>
        <Fields values={{ "Bib number": r.bibNumber ?? "Awaiting assignment", Heat: r.heat, Course: r.course, "Checked in": r.checkedIn, Position: r.position }}/>
        <details><summary>Child and guardian details</summary><Fields values={{ Birthday: r.dob, Gender: r.gender, School: r.school, "T-shirt size": r.tshirt, Guardian: r.guardianName, Relationship: r.relation, Phone: r.guardianPhone, Email: r.guardianEmail, "Medical notes": r.medicalNotes }}/></details>
        <details><summary>Payment and registration details</summary><Fields values={{ "Amount (₹)": r.payment?.amount, "Paid on": r.payment?.paidAt, "Payment ID": r.payment?.paymentId, "Order ID": r.payment?.orderId, Coupon: r.couponCode, "Discount (₹)": r.discountAmount, Registered: r.createdAt, "Checked in on": r.checkedInAt, "Certificate sent": r.certificateSentAt }}/></details>
        <details><summary>Permissions and consent</summary><Fields values={{ Participation: r.consentParticipation, Medical: r.consentMedical, Photos: r.consentPhotos }}/></details>
      </article>)}
    </div>}
    {active === "children" && <div id="panel-children" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-children">{children.length ? children.map((child, i) => <article key={`${child.childName}-${i}`}><h3>{child.childName}</h3><Fields values={{ Birthday: child.dob, School: child.school, Gender: child.gender, "T-shirt size": child.tshirt }}/></article>) : <article><h3>No child profiles yet</h3><p>Child details will appear here when they’re included in a linked registration.</p></article>}</div>}
    {active === "certificates" && <div id="panel-certificates" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-certificates"><article><h3>Certificates</h3><p>Available certificates for your child’s activities will appear here.</p>{(entries ?? []).filter((entry) => entry.certificateSentAt).map((entry, i) => <div className="certificate-row" key={`${entry._id ?? entry.childName}-${i}`}><Award size={18}/><span>{entry.childName} · {entry.category || "Program"}</span><small>Sent {String(entry.certificateSentAt)}</small></div>)}</article></div>}
    {active === "support" && <div id="panel-support" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-support"><article><h3>How can we help?</h3><p>For help with a registration or certificate, contact the LittleNinjaRox team using the contact details in your program confirmation.</p></article></div>}
    </div>
    </div>
  </section>;
}
