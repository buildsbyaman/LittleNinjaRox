"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Award, CalendarDays, Download, Eye, Mail, MessageCircle, RefreshCw } from "lucide-react";
import { ChildProfiles, type ChildProfile } from "./child-profiles";
import { normalizedChildGender } from "@/lib/child-gender";
import type { CertificateDetails } from "@/lib/certificate-details";
import type { OpenEvent, parentRegistrations } from "@/lib/parent-registrations";
import { notify } from "./action-toast";
import { EventRegisterButton } from "./event-register-button";
import { RetryPaymentButton } from "./retry-payment-button";
import { EventLocation } from "./event-location";
import styles from "./dashboard-tabs.module.css";

type Entry = Awaited<ReturnType<typeof parentRegistrations>>[number];
type Tab = "registrations" | "children" | "certificates" | "events" | "support";

function paymentStatusTone(value: unknown): "pending" | "failed" | "paid" | "neutral" {
  const status = String(value ?? "").toLowerCase();
  if (status === "pending" || status === "creating" || status === "authorized") return "pending";
  if (status === "failed" || status === "review" || status === "refunded" || status === "no_payment" || status === "checkout_closed") return "failed";
  if (status === "paid" || status === "captured") return "paid";
  return "neutral";
}

function CertificateRow({ registrationId, details }: { registrationId: string; details: CertificateDetails }) {
  const [busy, setBusy] = useState(false);

  async function openCertificate(action: "view" | "download") {
    if (busy) return;
    const preview = action === "view" ? window.open("about:blank", "_blank") : null;
    if (action === "view" && !preview) {
      notify("Allow pop-ups to view the certificate, or use Download.", "error");
      return;
    }
    if (preview) preview.opener = null;
    setBusy(true);
    try {
      const [issueRes, { generateCertificate }] = await Promise.all([
        fetch("/api/certificates/issue", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ registrationId }),
        }),
        import("@/lib/certificate-pdf"),
      ]);
      if (!issueRes.ok) {
        const body = (await issueRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not issue the certificate.");
      }
      const pdf = await generateCertificate(details);
      if (preview?.closed) return;
      const url = URL.createObjectURL(pdf);
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      if (preview) {
        preview.location.replace(url);
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = `LittleNinjaRox - ${details.participant} - ${details.name}.pdf`;
        document.body.append(link);
        link.click();
        link.remove();
      }
    } catch {
      preview?.close();
      notify("Could not create the certificate. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  const position = details.position?.trim() ?? "";
  return <article className="certificate-card">
    <div className="certificate-card-head">
      <div>
        <p>{details.name} · {details.dates}{position ? ` · Achievement (${position})` : ""}</p>
        <h3>{details.participant}</h3>
      </div>
      <span className="certificate-badge" aria-hidden="true"><Award size={18} /></span>
    </div>
    <div className="certificate-actions" aria-busy={busy}>
      <button type="button" disabled={busy} onClick={() => openCertificate("view")} aria-label={`View certificate for ${details.participant} (opens in a new tab)`}><Eye size={16} aria-hidden="true" /> View</button>
      <button type="button" disabled={busy} onClick={() => openCertificate("download")} aria-label={`Download certificate for ${details.participant}`}><Download size={16} aria-hidden="true" /> Download</button>
    </div>
  </article>;
}
function displayDate(value: unknown) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}
function displayPaymentTime(value: unknown) {
  if (!value) return "—";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(date);
}
function Fields({ values }: { values: Record<string, unknown> }) {
  return <dl className="parent-fields">{Object.entries(values).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{label === "Birthday" ? displayDate(value) : label === "Gender" ? normalizedChildGender(String(value ?? "")) || "—" : value instanceof Date ? displayDate(value) : typeof value === "boolean" ? (value ? "Yes" : "No") : String(value ?? "").trim() || "—"}</dd></div>)}</dl>;
}
function displayEventDates(startsAt: string | null, endsAt: string | null) {
  if (!startsAt) return "Dates to be announced";
  const start = displayDate(startsAt);
  if (!endsAt) return start;
  const end = displayDate(endsAt);
  return start === end ? start : `${start} – ${end}`;
}
export function DashboardTabs({ entries, profiles: children, events, loadError }: { entries: Entry[] | null; profiles: ChildProfile[] | null; events: OpenEvent[] | null; loadError: boolean }) {
  const router = useRouter();
  const [active, setActive] = useState<Tab>("registrations");
  const [currentEntries, setCurrentEntries] = useState(entries);
  const [currentChildren, setCurrentChildren] = useState(children);
  const [checkingPayment, setCheckingPayment] = useState<string | null>(null);
  const [previousProps, setPreviousProps] = useState({ entries, children });
  if (entries !== previousProps.entries || children !== previousProps.children) {
    setPreviousProps({ entries, children });
    setCurrentEntries(entries);
    setCurrentChildren(children);
  }
  const hasUnresolvedPayment = currentEntries?.some(entry => entry.payment?.canCheckProvider && ["pending", "failed", "no_payment", "checkout_closed", "review"].includes(String(entry.payment.status).toLowerCase())) ?? false;
  useEffect(() => {
    if (!hasUnresolvedPayment) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 60_000);
    return () => window.clearInterval(timer);
  }, [hasUnresolvedPayment, router]);
  async function checkPayment(registrationId: string) {
    if (checkingPayment) return;
    setCheckingPayment(registrationId);
    try {
      const response = await fetch("/api/payments/razorpay/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ registrationId }), cache: "no-store" });
      const data = await response.json() as { state?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Payment status is temporarily unavailable.");
      if (data.state && data.state !== "pending") router.refresh();
      else notify("Payment is still pending. Please check again later.", "success");
    } catch (error) { notify(error instanceof Error ? error.message : "Could not check payment status.", "error"); }
    finally { setCheckingPayment(null); }
  }
  const certificateEntries = currentEntries?.filter((entry): entry is Entry & { certificateEvent: NonNullable<Entry["certificateEvent"]> } => Boolean(entry.certificateEvent)) ?? [];
  const registrationGroups = (() => {
    if (!currentEntries?.length) return [];
    const groups = new Map<string, Entry[]>();
    for (const entry of currentEntries) {
      const status = String(entry.payment?.status ?? "Payment status unavailable").trim();
      const key = status.toLowerCase();
      const group = groups.get(key) ?? [];
      group.push(entry);
      groups.set(key, group);
    }
    const statusPriority = (status: string) => status === "paid" ? 0 : status === "pending" ? 1 : status === "failed" ? 3 : 2;
    return [...groups.entries()]
      .sort(([a], [b]) => statusPriority(a) - statusPriority(b) || a.localeCompare(b))
      .map(([status, group]) => ({ status, label: status === "payment status unavailable" ? "Payment status unavailable" : status.replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase()), entries: group.sort((a, b) => {
        const startA = a.eventStartsAt ? Date.parse(String(a.eventStartsAt)) : Number.POSITIVE_INFINITY;
        const startB = b.eventStartsAt ? Date.parse(String(b.eventStartsAt)) : Number.POSITIVE_INFINITY;
        return startA - startB;
      }) }));
  })();
  const tabsRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = tabsRef.current;
    const selected = root?.querySelector<HTMLButtonElement>("[aria-selected=true]");
    if (!root || !selected) return;
    root.style.setProperty("--active-tab-left", `${selected.offsetLeft}px`);
    root.style.setProperty("--active-tab-width", `${selected.offsetWidth}px`);
  }, [active]);
  const tabs: { id: Tab; label: string }[] = [
    { id: "registrations", label: "Registrations" },
    { id: "children", label: "Children" },
    { id: "certificates", label: "Certificates" },
    { id: "events", label: "Latest events" },
    { id: "support", label: "Support" },
  ];
  return <section className="dashboard-section" aria-label="Parent account information">
    <div className="dashboard-tabs" ref={tabsRef} role="tablist" aria-label="Dashboard sections">
      {tabs.map(({ id, label }) => <button key={id} id={`tab-${id}`} role="tab" aria-selected={active === id} aria-controls={`panel-${id}`} className={active === id ? "is-active" : ""} onClick={() => setActive(id)}>{label}</button>)}
    </div>
    <div className="dashboard-panel-viewport">
    <div className="dashboard-panel-track" style={{ transform: `translateX(-${tabs.findIndex((tab) => tab.id === active) * 100}%)` }}>
    {active === "registrations" && <div id="panel-registrations" className="dashboard-panel registrations-grid" role="tabpanel" aria-labelledby="tab-registrations">
      {loadError ? <article className="registration-empty"><p>Your registrations couldn’t be loaded.</p><a href="/dashboard">Try again <ArrowUpRight size={15}/></a></article> : currentEntries?.length === 0 ? <article className="registration-empty"><h3>No registrations yet</h3><p>Entries linked to your guardian account will appear here. If you registered with another Google account, sign in with that account.</p></article> : registrationGroups.map(({ status, label, entries: group }) => <section className="registration-status-section" key={status} aria-labelledby={`registration-status-${status.replace(/[^a-z0-9]+/g, "-")}`}>
      <h2 className="registration-status-heading" id={`registration-status-${status.replace(/[^a-z0-9]+/g, "-")}`}>{label}</h2>
      <div className="registration-status-grid">{group.map((r, i) => <article key={String(r._id ?? i)} className="registration-card">
        <div className="parent-title registration-title">
          <div className="registration-identity"><h3>{r.childName}</h3><p className="registration-summary">BIB {r.bibNumber ?? "Not assigned yet"}</p></div>
          <div className="registration-payment-controls">
            <div className="registration-status-group"><span role="status" aria-live="polite" className={`payment-status payment-status--${paymentStatusTone(r.payment?.status)}`}>{r.payment?.status === "checkout_closed" ? "Checkout closed" : r.payment?.status === "no_payment" ? "Payment incomplete" : r.payment?.status || "Payment status unavailable"}</span>{r.payment?.canCheckProvider && ["pending", "failed", "checkout_closed", "no_payment"].includes(String(r.payment?.status ?? "").toLowerCase()) && <button type="button" className={styles.statusCheck} disabled={Boolean(checkingPayment)} aria-label={`Refresh payment status for ${r.childName}`} onClick={() => void checkPayment(String(r._id))}><RefreshCw size={15} aria-hidden="true" className={checkingPayment === String(r._id) ? styles.spinner : undefined} />{checkingPayment === String(r._id) ? "Checking…" : "Refresh"}</button>}</div>
            {r.payment?.canCheckProvider && ["no_payment", "checkout_closed", "failed"].includes(String(r.payment?.status ?? "").toLowerCase()) && <RetryPaymentButton registrationId={String(r._id)} />}
          </div>
        </div>
        <p className="registration-event-name">{r.eventName}</p>
        <EventLocation venue={r.venue} googleMapsUrl={r.googleMapsUrl} className="registration-event-location" />
        <details name={`registration-details-${i}`}><summary>Race details</summary><Fields values={{ Heat: r.heat, Course: r.course, "Checked in": r.checkedIn, Position: r.position }}/></details>
        <details name={`registration-details-${i}`}><summary>Child and guardian details</summary><Fields values={{ Birthday: r.dob, Gender: r.gender, School: r.school, "T-shirt size": r.tshirt, Guardian: r.guardianName, Relationship: r.relation, Phone: r.guardianPhone, Email: r.guardianEmail, "Medical notes": r.medicalNotes }}/></details>
        <details name={`registration-details-${i}`}><summary>Payment details</summary><Fields values={{ "Amount (₹)": r.payment?.amount, "Paid on": displayPaymentTime(r.payment?.paidAt), ...(r.couponCode ? { "Coupon code": r.couponCode } : {}) }}/></details>
        <details name={`registration-details-${i}`}><summary>Permissions and consent</summary><Fields values={{ Participation: r.consentParticipation, Medical: r.consentMedical, Photos: r.consentPhotos }}/></details>
      </article>)}</div>
      </section>)}
    </div>}
    {active === "children" && (currentChildren === null ? <div id="panel-children" className="dashboard-panel children-grid" role="tabpanel" aria-labelledby="tab-children"><article><h3>Child profiles couldn’t be loaded</h3><a href="/dashboard">Try again <ArrowUpRight size={15}/></a></article></div> : <ChildProfiles profiles={currentChildren} onChildrenChange={setCurrentChildren} />)}
    {active === "certificates" && <div id="panel-certificates" className="dashboard-panel certificates-grid" role="tabpanel" aria-labelledby="tab-certificates">
      {currentEntries === null ? <article className="certificate-empty"><p>Certificates couldn’t be loaded. <a href="/dashboard">Try again</a></p></article>
        : certificateEntries.length === 0 ? <article className="certificate-empty"><h3>No certificates yet</h3><p>No certificates are available yet.</p></article>
        : certificateEntries.map(entry => <CertificateRow key={entry._id} registrationId={String(entry._id)} details={{
          ...entry.certificateEvent,
          participant: entry.childName,
          school: typeof entry.school === "string" ? entry.school : "",
          category: typeof entry.category === "string" ? entry.category : "",
            bibNumber: String(entry.bibNumber ?? ""),
            heat: String(entry.heat ?? ""),
            course: String(entry.course ?? ""),
            position: typeof entry.position === "string" ? entry.position : entry.position != null ? String(entry.position) : "",
        }} />)}
    </div>}
    {active === "events" && <div id="panel-events" className="dashboard-panel events-grid" role="tabpanel" aria-labelledby="tab-events">
      {events === null ? <article className="event-empty"><p>Latest events couldn’t be loaded.</p><a href="/dashboard">Try again <ArrowUpRight size={15}/></a></article>
        : events.length === 0 ? <article className="event-empty"><h3>No open events right now</h3><p>New LittleNinjaRox events open for registration will appear here.</p></article>
        : events.map(event => (
          <article key={event.id} className="event-card">
            <div className="parent-title">
              <div>
                <p className="event-dates"><CalendarDays size={14} aria-hidden="true" /> {displayEventDates(event.startsAt, event.endsAt)}</p>
                <h3>{event.name}</h3>
              </div>
              <span>{event.fee > 0 ? `₹${event.fee.toLocaleString("en-IN")}` : "Open"}</span>
            </div>
            <EventLocation venue={event.venue} googleMapsUrl={event.googleMapsUrl} className="dashboard-event-location" />
            {event.description && <p className="event-description">{event.description}</p>}
            {event.registrationClosesAt && <p className="event-deadline">Registration closes {displayDate(event.registrationClosesAt)}</p>}
            <div className="event-actions">
              <EventRegisterButton event={event} variant="dashboard" />
            </div>
          </article>
        ))}
    </div>}
    {active === "support" && <div id="panel-support" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-support">
      <article className="support-card">
        <h3>How can we help?</h3>
        <p>For help with a registration or certificate, reach out to the LittleNinjaRox team.</p>
        <div className="support-actions">
          <a href="mailto:help@littleninjarox.in"><Mail size={16} aria-hidden="true" /> help@littleninjarox.in</a>
          <a href="https://wa.me/917389505338" target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden="true" /> WhatsApp (+91 73895 05338)</a>
        </div>
      </article>
    </div>}
    </div>
    </div>
  </section>;
}
