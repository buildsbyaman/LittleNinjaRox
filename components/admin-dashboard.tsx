"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, Plus } from "lucide-react";
import type {
  AdminCertificate,
  AdminChild,
  AdminDashboardData,
  AdminEvent,
  AdminRegistration,
  AdminUser,
} from "@/lib/admin-data";
import { parseEventDate, validateEventDates } from "@/lib/event-validation";
import { notify } from "@/components/action-toast";
import { isCashProvider, paymentMethodLabel } from "@/lib/admin-formatting";
import { AdminRegistrationDetails } from "@/components/admin-registration-details";
import { AdminChildEditor } from "@/components/admin-child-editor";
import { AdminRegistrationEditor } from "@/components/admin-registration-editor";
import { AdminManualRegistrationEditor } from "@/components/admin-manual-registration-editor";
import { AdminEventEditor } from "@/components/admin-event-editor";
import { AdminCertificateEditor } from "@/components/admin-certificate-editor";
import { AdminUserEditor } from "@/components/admin-user-editor";
import { AdminConfirmAction } from "@/components/admin-confirm-action";
import { AdminRegistrationsTable } from "@/components/admin-registrations-table";
import { AdminEventsTable } from "@/components/admin-events-table";
import { AdminChildrenTable } from "@/components/admin-children-table";
import { AdminCertificatesTable } from "@/components/admin-certificates-table";
import { AdminUsersTable } from "@/components/admin-users-table";
import { AdminPaymentsTable } from "@/components/admin-payments-table";
import { useDialogFocus } from "@/components/use-dialog-focus";
import { childDraft as makeChildDraft, emptyChildDraft, emptyManualRegistrationDraft, emptyRegistrationDraft, eventDraft as makeEventDraft, registrationDraft as makeRegistrationDraft, type ChildDraft, type EventDraft, type ManualRegistrationDraft, type RegistrationDraft } from "@/lib/admin-drafts";

type AdminTab = "registrations" | "events" | "children" | "certificates" | "users" | "payments" | "analytics";

// Frontend-only admin lock controlled entirely by NEXT_PUBLIC_ADMIN_LOCKED=true|false
const ADMIN_LOCKED = process.env.NEXT_PUBLIC_ADMIN_LOCKED === "true";

function adminSortIcon(selected: boolean, direction: "asc" | "desc") {
  if (!selected) return <ArrowUpDown size={13} aria-hidden="true" className="admin-sort-icon is-idle" />;
  return direction === "asc"
    ? <ArrowUp size={13} aria-hidden="true" className="admin-sort-icon" />
    : <ArrowDown size={13} aria-hidden="true" className="admin-sort-icon" />;
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    const value: unknown = await res.json();
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function responseError(body: Record<string, unknown>, fallback: string): string {
  return typeof body.error === "string" ? body.error : fallback;
}

type ModalState =
  | { kind: "view-registration"; item: AdminRegistration }
  | { kind: "registration"; item: AdminRegistration }
  | { kind: "manual-registration" }
  | { kind: "delete-registration"; item: AdminRegistration }
  | { kind: "remove-checkin"; item: AdminRegistration }
  | { kind: "event"; item: AdminEvent | null }
  | { kind: "delete-event"; item: AdminEvent }
  | { kind: "child"; item: AdminChild }
  | { kind: "delete-child"; item: AdminChild }
  | { kind: "certificate"; item: AdminCertificate }
  | { kind: "user"; item: AdminUser }
  | null;

export function AdminDashboard({
  initialData,
}: {
  initialData: AdminDashboardData | null;
  currentAdminEmail?: string;
}) {
  const router = useRouter();
  const [data, setData] = useState<AdminDashboardData | null>(initialData);
  const [previousInitialData, setPreviousInitialData] = useState(initialData);
  if (initialData !== previousInitialData) {
    setPreviousInitialData(initialData);
    setData(initialData);
  }
  const [active, setActive] = useState<AdminTab>("registrations");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");
  const [regSort, setRegSort] = useState<"newest" | "name" | "bib" | "event" | "category" | "status" | "checkedIn">("newest");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [childSort, setChildSort] = useState<"newest" | "name" | "dob" | "gender" | "school" | "shirtSize" | "parent">("newest");
  const [childSortDir, setChildSortDir] = useState<"asc" | "desc">("asc");
  const [userSort, setUserSort] = useState<"newest" | "name" | "email" | "joined">("newest");
  const [userSortDir, setUserSortDir] = useState<"asc" | "desc">("asc");
  const [certSort, setCertSort] = useState<"newest" | "name" | "event" | "category" | "status" | "number">("newest");
  const [certSortDir, setCertSortDir] = useState<"asc" | "desc">("asc");
  const [eventSort, setEventSort] = useState<"newest" | "name" | "dates" | "venue" | "status" | "certificates">("newest");
  const [eventSortDir, setEventSortDir] = useState<"asc" | "desc">("asc");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<"all" | "online" | "cash">("all");
  const [paymentSort, setPaymentSort] = useState<"newest" | "name" | "event" | "method" | "amount" | "status" | "paidAt">("newest");
  const [paymentSortDir, setPaymentSortDir] = useState<"asc" | "desc">("asc");
  const [modal, setModal] = useState<ModalState>(null);
  const [busy, setBusy] = useState(false);
  const modalRef = useDialogFocus(Boolean(modal), !busy, () => setModal(null));

  // Draft states for modals
  const [regDraft, setRegDraft] = useState<RegistrationDraft>(emptyRegistrationDraft);
  const [manualRegistrationDraft, setManualRegistrationDraft] = useState<ManualRegistrationDraft>(emptyManualRegistrationDraft);
  const [eventDraft, setEventDraft] = useState<EventDraft>(makeEventDraft(null));
  const [childDraft, setChildDraft] = useState<ChildDraft>(emptyChildDraft);
  const [certDraft, setCertDraft] = useState<{ status: string; certificateNumber: string }>({ status: "pending", certificateNumber: "" });
  const [userDraft, setUserDraft] = useState<{ name: string; email: string }>({ name: "", email: "" });
  const [initialDraft, setInitialDraft] = useState("");

  const tabsRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = tabsRef.current;
    const selected = root?.querySelector<HTMLButtonElement>("[aria-selected=true]");
    if (!root || !selected) return;
    root.style.setProperty("--active-tab-left", `${selected.offsetLeft}px`);
    root.style.setProperty("--active-tab-width", `${selected.offsetWidth}px`);
  }, [active]);

  const switchTab = (tab: AdminTab) => {
    setActive(tab);
    setQuery("");
    setStatusFilter("all");
    setEventFilter("all");
    setPaymentMethodFilter("all");
  };

  const normalizedQuery = query.trim().toLowerCase();

  const eventOptions = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, string>();
    for (const ev of data.events) map.set(ev.id, ev.name || ev.slug || "Untitled event");
    for (const r of data.registrations) {
      if (r.eventId && !map.has(r.eventId)) map.set(r.eventId, r.eventName || "Event");
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [data]);

  const filteredRegistrations = useMemo(() => {
    if (!data) return [];
    const list = data.registrations.filter(r => {
      if (eventFilter !== "all" && r.eventId !== eventFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      return [r.childName, r.bibNumber, r.category, r.registrationOptionLabel ?? "", r.eventName, r.guardianName, r.guardianEmail, r.guardianPhone, r.school]
        .some(v => v.toLowerCase().includes(normalizedQuery));
    });
    if (regSort === "newest") return list;
    const factor = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (regSort === "name") cmp = a.childName.localeCompare(b.childName);
      else if (regSort === "bib") cmp = a.bibNumber.localeCompare(b.bibNumber, undefined, { numeric: true });
      else if (regSort === "event") cmp = a.eventName.localeCompare(b.eventName) || a.category.localeCompare(b.category);
      else if (regSort === "category") cmp = a.category.localeCompare(b.category) || a.childName.localeCompare(b.childName);
      else if (regSort === "checkedIn") cmp = Number(b.checkedIn) - Number(a.checkedIn);
      else cmp = a.status.localeCompare(b.status);
      return cmp * factor;
    });
  }, [data, eventFilter, normalizedQuery, regSort, sortDir, statusFilter]);

  const toggleSort = (col: typeof regSort) => {
    if (regSort === col) {
      setSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setRegSort(col);
      setSortDir("asc");
    }
  };

  const sortIcon = (col: typeof regSort) => adminSortIcon(regSort === col, sortDir);

  const showEventColumn = eventFilter === "all";

  const filteredEvents = useMemo(() => {
    if (!data) return [];
    const list = data.events.filter(ev => {
      if (statusFilter !== "all" && ev.status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      return [ev.name, ev.slug, ev.venue, ev.description].some(v => v.toLowerCase().includes(normalizedQuery));
    });
    if (eventSort === "newest") return list;
    const factor = eventSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (eventSort === "name") cmp = a.name.localeCompare(b.name);
      else if (eventSort === "dates") cmp = (a.startsAt ?? "").localeCompare(b.startsAt ?? "");
      else if (eventSort === "venue") cmp = a.venue.localeCompare(b.venue);
      else if (eventSort === "certificates") cmp = Number(b.certificateEnabled) - Number(a.certificateEnabled);
      else cmp = a.status.localeCompare(b.status);
      return cmp * factor;
    });
  }, [data, eventSort, eventSortDir, normalizedQuery, statusFilter]);

  const toggleEventSort = (col: typeof eventSort) => {
    if (eventSort === col) {
      setEventSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setEventSort(col);
      setEventSortDir("asc");
    }
  };

  const eventSortIcon = (col: typeof eventSort) => adminSortIcon(eventSort === col, eventSortDir);

  async function toggleFeaturedEvent(item: AdminEvent) {
    const featured = !item.featured;
    try {
      const response = await fetch(`/api/admin/events/${item.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ featured }) });
      const body = await readJsonSafe(response);
      if (!response.ok) throw new Error(responseError(body, "Could not update featured event."));
      setData(prev => prev ? { ...prev, events: prev.events.map(event => ({ ...event, featured: event.id === item.id && featured })) } : prev);
      notify(featured ? `${item.name} is featured on the home page.` : "Automatic event selection restored.");
      router.refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update featured event.", "error");
    }
  }

  const filteredChildren = useMemo(() => {
    if (!data) return [];
    const list = data.children.filter(c => {
      if (!normalizedQuery) return true;
      return [c.name, c.school, c.parentName, c.parentEmail].some(v => v.toLowerCase().includes(normalizedQuery));
    });
    if (childSort === "newest") return list;
    const factor = childSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (childSort === "name") cmp = a.name.localeCompare(b.name);
      else if (childSort === "dob") cmp = a.dateOfBirth.localeCompare(b.dateOfBirth);
      else if (childSort === "gender") cmp = a.gender.localeCompare(b.gender);
      else if (childSort === "school") cmp = a.school.localeCompare(b.school);
      else if (childSort === "shirtSize") cmp = a.shirtSize.localeCompare(b.shirtSize);
      else cmp = (a.parentName || a.parentEmail).localeCompare(b.parentName || b.parentEmail);
      return cmp * factor;
    });
  }, [childSort, childSortDir, data, normalizedQuery]);

  const toggleChildSort = (col: typeof childSort) => {
    if (childSort === col) {
      setChildSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setChildSort(col);
      setChildSortDir("asc");
    }
  };

  const childSortIcon = (col: typeof childSort) => adminSortIcon(childSort === col, childSortDir);

  const filteredCertificates = useMemo(() => {
    if (!data) return [];
    const list = data.certificates.filter(c => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!normalizedQuery) return true;
      return [c.childName, c.eventName, c.category, c.bibNumber, c.certificateNumber].some(v => v.toLowerCase().includes(normalizedQuery));
    });
    if (certSort === "newest") return list;
    const factor = certSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (certSort === "name") cmp = a.childName.localeCompare(b.childName);
      else if (certSort === "event") cmp = a.eventName.localeCompare(b.eventName);
      else if (certSort === "category") cmp = a.category.localeCompare(b.category);
      else if (certSort === "number") cmp = a.certificateNumber.localeCompare(b.certificateNumber, undefined, { numeric: true });
      else cmp = a.status.localeCompare(b.status);
      return cmp * factor;
    });
  }, [certSort, certSortDir, data, normalizedQuery, statusFilter]);

  const toggleCertSort = (col: typeof certSort) => {
    if (certSort === col) {
      setCertSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setCertSort(col);
      setCertSortDir("asc");
    }
  };

  const certSortIcon = (col: typeof certSort) => adminSortIcon(certSort === col, certSortDir);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const list = data.users.filter(u => {
      if (!normalizedQuery) return true;
      return [u.name, u.email, u.googleId].some(v => v.toLowerCase().includes(normalizedQuery));
    });
    if (userSort === "newest") return list;
    const factor = userSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (userSort === "name") cmp = a.name.localeCompare(b.name);
      else if (userSort === "email") cmp = a.email.localeCompare(b.email);
      else cmp = (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
      return cmp * factor;
    });
  }, [data, normalizedQuery, userSort, userSortDir]);

  const toggleUserSort = (col: typeof userSort) => {
    if (userSort === col) {
      setUserSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setUserSort(col);
      setUserSortDir("asc");
    }
  };

  const userSortIcon = (col: typeof userSort) => adminSortIcon(userSort === col, userSortDir);

  function openRegistrationEdit(item: AdminRegistration) {
    const draft = makeRegistrationDraft(item);
    setRegDraft(draft);
    setInitialDraft(JSON.stringify(draft));
    setModal({ kind: "registration", item });
  }

  function openManualRegistration() {
    const draft = emptyManualRegistrationDraft();
    setManualRegistrationDraft(draft);
    setInitialDraft(JSON.stringify(draft));
    setModal({ kind: "manual-registration" });
  }

  function openEventModal(item: AdminEvent | null) {
    const draft = makeEventDraft(item);
    setEventDraft(draft);
    setInitialDraft(JSON.stringify(draft));
    setModal({ kind: "event", item });
  }

  function openChildModal(item: AdminChild) {
    const draft = makeChildDraft(item);
    setChildDraft(draft);
    setInitialDraft(JSON.stringify(draft));
    setModal({ kind: "child", item });
  }

  async function openCertificatePdf(cert: AdminCertificate, action: "view" | "download") {
    if (!cert.details || busy) return;
    const preview = action === "view" ? window.open("about:blank", "_blank") : null;
    if (action === "view" && !preview) {
      notify("Allow pop-ups to view the certificate, or use Download.", "error");
      return;
    }
    if (preview) preview.opener = null;
    setBusy(true);
    try {
      const { generateCertificate } = await import("@/lib/certificate-pdf");
      const pdf = await generateCertificate(cert.details);
      if (preview?.closed) return;
      const url = URL.createObjectURL(pdf);
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      if (preview) {
        preview.location.replace(url);
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = `LittleNinjaRox - ${cert.details.participant} - ${cert.details.name}.pdf`;
        document.body.append(link);
        link.click();
        link.remove();
      }
    } catch {
      preview?.close();
      notify("Could not create the certificate.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function submitModal() {
    if (!modal || !data || busy) return;
    setBusy(true);
    try {
      if (modal.kind === "manual-registration") {
        const res = await fetch("/api/admin/registrations", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(manualRegistrationDraft),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not create manual entry."));
        router.refresh();
        notify("Manual event entry created.");
      } else if (modal.kind === "registration") {
        const payload = modal.item.payment?.attemptId
          ? Object.fromEntries(Object.entries(regDraft).filter(([key]) => !["paymentStatus", "paymentAmount"].includes(key)))
          : { ...regDraft, paymentAmount: regDraft.paymentAmount === "" ? undefined : Number(regDraft.paymentAmount) };
        const res = await fetch(`/api/admin/registrations/${modal.item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not update registration."));
        setData(prev => prev ? {
          ...prev,
          registrations: prev.registrations.map(r => r.id === modal.item.id ? {
            ...r,
            ...regDraft,
            checkedIn: Boolean(regDraft.checkedIn),
            dob: regDraft.dob ? `${regDraft.dob}T00:00:00.000Z` : null,
            payment: r.payment?.attemptId ? r.payment : r.payment ? {
              ...r.payment,
              status: regDraft.paymentStatus,
              amount: Number(regDraft.paymentAmount) || 0,
            } : null,
          } : r),
        } : prev);
        router.refresh();
        notify("Registration updated.");
      } else if (modal.kind === "delete-registration") {
        const res = await fetch(`/api/admin/registrations/${modal.item.id}`, { method: "DELETE" });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not cancel registration."));
        setData(prev => prev ? { ...prev, registrations: prev.registrations.map(r => r.id === modal.item.id ? { ...r, status: "cancelled" } : r) } : prev);
        notify("Registration cancelled; payment history retained.");
      } else if (modal.kind === "event") {
        const dateError = validateEventDates({
          startsAt: parseEventDate(eventDraft.startsAt),
          endsAt: parseEventDate(eventDraft.endsAt),
          registrationOpensAt: parseEventDate(eventDraft.registrationOpensAt),
          registrationClosesAt: parseEventDate(eventDraft.registrationClosesAt),
          certificateVisibleFrom: parseEventDate(eventDraft.certificateVisibleFrom),
        });
        if (dateError) throw new Error(dateError);
        const cleanedCategories = (Array.isArray(eventDraft.categories) ? eventDraft.categories : [])
          .filter((c: Record<string, unknown>) =>
            String(c.name ?? "").trim() !== "" ||
            String(c.minAge ?? "").trim() !== "" ||
            String(c.maxAge ?? "").trim() !== "",
          )
          .map((c: Record<string, unknown>) => ({
            name: String(c.name ?? "").trim(),
            minAge: c.minAge === "" || c.minAge === null || c.minAge === undefined ? null : Number(c.minAge),
            maxAge: c.maxAge === "" || c.maxAge === null || c.maxAge === undefined ? null : Number(c.maxAge),
            gender: (c.gender === "Male" || c.gender === "Female" ? c.gender : "Any") as "Any" | "Male" | "Female",
          }));
        const isEdit = Boolean(modal.item);
        const url = isEdit ? `/api/admin/events/${modal.item!.id}` : "/api/admin/events";
        const res = await fetch(url, {
          method: isEdit ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...eventDraft, categories: cleanedCategories, fee: eventDraft.fee }),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not save event."));
        if (isEdit) {
          setData(prev => prev ? {
            ...prev,
            events: prev.events.map(ev => ev.id === modal.item!.id ? {
              ...ev,
              ...eventDraft,
              categories: cleanedCategories,
              fee: Number(eventDraft.fee) || 0,
              status: typeof body.status === "string" ? body.status : eventDraft.status,
              startsAt: eventDraft.startsAt ? `${eventDraft.startsAt}T00:00:00+05:30` : null,
              endsAt: eventDraft.endsAt ? `${eventDraft.endsAt}T00:00:00+05:30` : null,
              registrationOpensAt: eventDraft.registrationOpensAt ? `${eventDraft.registrationOpensAt}T00:00:00+05:30` : null,
              registrationClosesAt: eventDraft.registrationClosesAt ? `${eventDraft.registrationClosesAt}T00:00:00+05:30` : null,
              certificateVisibleFrom: eventDraft.certificateVisibleFrom ? `${eventDraft.certificateVisibleFrom}T00:00:00+05:30` : null,
            } : ev),
          } : prev);
          notify("Event updated.");
        } else {
          const createdEvent = body.event && typeof body.event === "object" ? body.event as AdminEvent : null;
          if (createdEvent) setData(prev => prev ? { ...prev, events: [createdEvent, ...prev.events] } : prev);
          notify("Event created.");
        }
      } else if (modal.kind === "delete-event") {
        const res = await fetch(`/api/admin/events/${modal.item.id}`, { method: "DELETE" });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not archive event."));
        setData(prev => prev ? { ...prev, events: prev.events.map(ev => ev.id === modal.item.id ? { ...ev, status: "archived" } : ev) } : prev);
        notify("Event archived; registration history retained.");
      } else if (modal.kind === "child") {
        const res = await fetch(`/api/admin/children/${modal.item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(childDraft),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not update child profile."));
        const dobIso = `${childDraft.dateOfBirth}T00:00:00.000Z`;
        setData(prev => prev ? {
          ...prev,
          children: prev.children.map(c => c.id === modal.item.id ? { ...c, ...childDraft, dateOfBirth: dobIso } : c),
        } : prev);
        notify("Child profile updated.");
      } else if (modal.kind === "delete-child") {
        const res = await fetch(`/api/admin/children/${modal.item.id}`, { method: "DELETE" });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not delete child profile."));
        setData(prev => prev ? { ...prev, children: prev.children.filter(c => c.id !== modal.item.id) } : prev);
        notify("Child profile deleted.");
      } else if (modal.kind === "certificate") {
        const res = await fetch(`/api/admin/certificates/${modal.item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(certDraft),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not update certificate."));
        setData(prev => prev ? {
          ...prev,
          certificates: prev.certificates.map(c => c.id === modal.item.id ? { ...c, ...certDraft } : c),
        } : prev);
        notify("Certificate updated.");
      } else if (modal.kind === "user") {
        const res = await fetch(`/api/admin/users/${modal.item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(userDraft),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not update user."));
        setData(prev => prev ? {
          ...prev,
          users: prev.users.map(u => u.id === modal.item.id ? { ...u, name: userDraft.name.trim(), email: userDraft.email.trim().toLowerCase() } : u),
        } : prev);
        notify("User updated.");
      } else if (modal.kind === "remove-checkin") {
        const res = await fetch(`/api/admin/registrations/${modal.item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ checkedIn: false }),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(responseError(body, "Could not remove check-in."));
        setData(prev => prev ? { ...prev, registrations: prev.registrations.map(r => r.id === modal.item.id ? { ...r, checkedIn: false } : r) } : prev);
        router.refresh();
        notify(`Check-in removed for ${modal.item.childName}.`);
      }
      setModal(null);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not save changes.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function checkInRegistration(reg: AdminRegistration) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/registrations/${reg.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ checkedIn: true }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not check in participant.");
      setData(prev => prev ? { ...prev, registrations: prev.registrations.map(r => r.id === reg.id ? { ...r, checkedIn: true } : r) } : prev);
      router.refresh();
      notify(`${reg.childName} checked in.`);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not check in participant.", "error");
    } finally {
      setBusy(false);
    }
  }

  const analytics = useMemo(() => {
    if (!data) return null;
    const regs = eventFilter === "all"
      ? data.registrations
      : data.registrations.filter(r => r.eventId === eventFilter);

    let confirmed = 0;
    let pending = 0;
    let cancelled = 0;
    let checkedIn = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let totalRevenue = 0;

    const byCategory = new Map<string, { count: number; confirmed: number; checkedIn: number; revenue: number }>();
    const byPaymentStatus = new Map<string, { count: number; amount: number }>();
    const byEvent = new Map<string, { name: string; count: number; confirmed: number; checkedIn: number; paid: number; revenue: number }>();

    for (const r of regs) {
      if (r.status === "confirmed") confirmed += 1;
      else if (r.status === "cancelled") cancelled += 1;
      else pending += 1;

      if (r.checkedIn) checkedIn += 1;

      const payStatus = r.payment?.status?.toLowerCase() || "unpaid";
      const payAmount = r.payment?.amount ?? 0;
      const isPaid = payStatus === "paid";
      if (isPaid) {
        paidCount += 1;
        totalRevenue += payAmount;
      } else {
        unpaidCount += 1;
      }

      const payEntry = byPaymentStatus.get(payStatus) ?? { count: 0, amount: 0 };
      payEntry.count += 1;
      payEntry.amount += payAmount;
      byPaymentStatus.set(payStatus, payEntry);

      const catKey = r.category || "Uncategorized";
      const catEntry = byCategory.get(catKey) ?? { count: 0, confirmed: 0, checkedIn: 0, revenue: 0 };
      catEntry.count += 1;
      if (r.status === "confirmed") catEntry.confirmed += 1;
      if (r.checkedIn) catEntry.checkedIn += 1;
      if (isPaid) catEntry.revenue += payAmount;
      byCategory.set(catKey, catEntry);

      const evKey = r.eventId || r.eventName || "unknown";
      const evEntry = byEvent.get(evKey) ?? { name: r.eventName || "Event", count: 0, confirmed: 0, checkedIn: 0, paid: 0, revenue: 0 };
      evEntry.count += 1;
      if (r.status === "confirmed") evEntry.confirmed += 1;
      if (r.checkedIn) evEntry.checkedIn += 1;
      if (isPaid) {
        evEntry.paid += 1;
        evEntry.revenue += payAmount;
      }
      byEvent.set(evKey, evEntry);
    }

    const total = regs.length;
    const avgRevenue = paidCount > 0 ? Math.round(totalRevenue / paidCount) : 0;
    const checkInRate = confirmed > 0 ? Math.round((checkedIn / confirmed) * 100) : 0;

    return {
      total,
      confirmed,
      pending,
      cancelled,
      checkedIn,
      checkInRate,
      paidCount,
      unpaidCount,
      totalRevenue,
      avgRevenue,
      categories: Array.from(byCategory.entries()).sort((a, b) => b[1].count - a[1].count),
      paymentStatuses: Array.from(byPaymentStatus.entries()).sort((a, b) => b[1].count - a[1].count),
      events: Array.from(byEvent.values()).sort((a, b) => b.count - a.count),
    };
  }, [data, eventFilter]);

  const filteredPayments = useMemo(() => {
    if (!data) return [];
    const list = data.registrations.filter((r): r is AdminRegistration & { payment: NonNullable<AdminRegistration["payment"]> } => {
      if (!r.payment) return false;
      if (eventFilter !== "all" && r.eventId !== eventFilter) return false;
      if (statusFilter !== "all" && r.payment.status.toLowerCase() !== statusFilter) return false;
      const isCash = isCashProvider(r.payment.provider);
      if (paymentMethodFilter === "cash" && !isCash) return false;
      if (paymentMethodFilter === "online" && isCash) return false;
      if (!normalizedQuery) return true;
      return [r.childName, r.eventName, r.category, r.registrationOptionLabel ?? "", r.bibNumber, r.guardianName, r.guardianEmail, r.payment.provider, r.payment.providerPaymentId, r.payment.providerOrderId]
        .some(v => v.toLowerCase().includes(normalizedQuery));
    });
    if (paymentSort === "newest") return list;
    const factor = paymentSortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (paymentSort === "name") cmp = a.childName.localeCompare(b.childName);
      else if (paymentSort === "event") cmp = a.eventName.localeCompare(b.eventName);
      else if (paymentSort === "method") cmp = paymentMethodLabel(a.payment.provider).localeCompare(paymentMethodLabel(b.payment.provider));
      else if (paymentSort === "amount") cmp = a.payment.amount - b.payment.amount;
      else if (paymentSort === "paidAt") cmp = (a.payment.paidAt ?? "").localeCompare(b.payment.paidAt ?? "");
      else cmp = a.payment.status.localeCompare(b.payment.status);
      return cmp * factor;
    });
  }, [data, eventFilter, normalizedQuery, paymentMethodFilter, paymentSort, paymentSortDir, statusFilter]);

  const togglePaymentSort = (col: typeof paymentSort) => {
    if (paymentSort === col) {
      setPaymentSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setPaymentSort(col);
      setPaymentSortDir("asc");
    }
  };

  const paymentSortIcon = (col: typeof paymentSort) => adminSortIcon(paymentSort === col, paymentSortDir);

  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: "registrations", label: "Registrations", count: data?.registrations.length },
    { id: "events", label: "Events", count: data?.events.length },
    { id: "children", label: "Children", count: data?.children.length },
    { id: "certificates", label: "Certificates", count: data?.certificates.length },
    { id: "users", label: "Users", count: data?.users.length },
    { id: "payments", label: "Payments made", count: data?.registrations.filter(r => r.payment).length },
    { id: "analytics", label: "Analytics" },
  ];

  if (!data && !ADMIN_LOCKED) {
    return (
      <section className="dashboard-section" aria-label="Admin portal">
        <article>
          <h3>Admin data couldn’t be loaded</h3>
          <a href="/admin">Try again <ArrowUpRight size={15} /></a>
        </article>
      </section>
    );
  }

  const isTabLocked = ADMIN_LOCKED;

  return (
    <>
      <section className="dashboard-section" aria-label="Admin management">
        {ADMIN_LOCKED && (
          <div className="admin-capacity-banner" role="status">
            <AlertTriangle size={18} aria-hidden="true" />
            <p>
              <strong>Low server capacity mode:</strong> The server is currently running at very low capacity, so admin operations are temporarily paused to keep the main site responsive.
            </p>
          </div>
        )}

        <div className="dashboard-tabs" ref={tabsRef} role="tablist" aria-label="Admin sections">
          {tabs.map(({ id, label, count }) => (
            <button
              key={id}
              id={`tab-${id}`}
              role="tab"
              aria-selected={active === id}
              aria-controls={`panel-${id}`}
              className={active === id ? "is-active" : ""}
              onClick={() => switchTab(id)}
            >
              {label}
              {count !== undefined && <span className="tab-count">{count}</span>}
            </button>
          ))}
        </div>

        <div className={`admin-lock-shell${isTabLocked ? " is-locked" : ""}`}>
          <div className="admin-lock-content" aria-hidden={isTabLocked || undefined} inert={isTabLocked || undefined}>
            <div className="admin-toolbar">
          <div className="admin-toolbar-filters">
            {active !== "analytics" && (
              <input
                type="search"
                className="admin-search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={`Search ${active}...`}
                aria-label={`Search ${active}`}
              />
            )}
            {active === "payments" && (
              <>
                <select className="admin-select" value={eventFilter} onChange={e => setEventFilter(e.target.value)} aria-label="Filter payments by event">
                  <option value="all">All events</option>
                  {eventOptions.map(ev => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
                </select>
                <select className="admin-select" value={paymentMethodFilter} onChange={e => setPaymentMethodFilter(e.target.value as typeof paymentMethodFilter)} aria-label="Filter by payment method">
                  <option value="all">All methods</option>
                  <option value="online">Online</option>
                  <option value="cash">Cash</option>
                </select>
                <select className="admin-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by payment status">
                  <option value="all">All statuses</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                </select>
              </>
            )}
            {active === "analytics" && (
              <select className="admin-select" value={eventFilter} onChange={e => setEventFilter(e.target.value)} aria-label="Filter analytics by event">
                <option value="all">All events</option>
                {eventOptions.map(ev => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
              </select>
            )}
            {active === "registrations" && (
              <>
                <select className="admin-select" value={eventFilter} onChange={e => setEventFilter(e.target.value)} aria-label="Filter by event">
                  <option value="all">All events</option>
                  {eventOptions.map(ev => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
                </select>
                <select className="admin-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter registration status">
                  <option value="all">All statuses</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="pending">Pending</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select className="admin-select" value={regSort} onChange={e => { setRegSort(e.target.value as typeof regSort); setSortDir("asc"); }} aria-label="Sort registrations">
                  <option value="newest">Sort: Newest</option>
                  <option value="event">Sort: Event</option>
                  <option value="category">Sort: Category</option>
                  <option value="name">Sort: Child (A–Z)</option>
                  <option value="bib">Sort: BIB</option>
                  <option value="status">Sort: Status</option>
                  <option value="checkedIn">Sort: Check-in</option>
                </select>
              </>
            )}
            {active === "events" && (
              <select className="admin-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter event status">
                <option value="all">All statuses</option>
                <option value="open">Open</option>
                <option value="draft">Draft</option>
                <option value="closed">Closed</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            )}
            {active === "certificates" && (
              <select className="admin-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter certificate status">
                <option value="all">All statuses</option>
                <option value="issued">Issued</option>
                <option value="pending">Pending</option>
                <option value="revoked">Revoked</option>
              </select>
            )}
          </div>
          {active === "events" && (
            <button type="button" className="admin-primary-btn" onClick={() => openEventModal(null)}>
              <Plus size={16} aria-hidden="true" /> Create event
            </button>
          )}
          {active === "registrations" && (
            <button type="button" className="admin-primary-btn" onClick={openManualRegistration}>
              <Plus size={16} aria-hidden="true" /> Add manual entry
            </button>
          )}
        </div>

        <div className="dashboard-panel-viewport">
          <div className="dashboard-panel-track">
            {active === "registrations" && <AdminRegistrationsTable items={filteredRegistrations} toggleSort={toggleSort} sortIcon={sortIcon} showEventColumn={showEventColumn} busy={busy} onRemoveCheckIn={(item) => setModal({ kind: "remove-checkin", item })} onCheckIn={(item) => void checkInRegistration(item)} onView={(item) => setModal({ kind: "view-registration", item })} onEdit={openRegistrationEdit} onDelete={(item) => setModal({ kind: "delete-registration", item })} />}
            {active === "events" && <AdminEventsTable items={filteredEvents} toggleEventSort={toggleEventSort} eventSortIcon={eventSortIcon} onEdit={openEventModal} onDelete={(item) => setModal({ kind: "delete-event", item })} onFeature={(item) => void toggleFeaturedEvent(item)} />}
            {active === "children" && <AdminChildrenTable items={filteredChildren} toggleChildSort={toggleChildSort} childSortIcon={childSortIcon} onEdit={openChildModal} onDelete={(item) => setModal({ kind: "delete-child", item })} />}
            {active === "certificates" && <AdminCertificatesTable items={filteredCertificates} toggleCertSort={toggleCertSort} certSortIcon={certSortIcon} busy={busy} onOpenPdf={(item, action) => void openCertificatePdf(item, action)} onEdit={(cert) => { const draft = { status: cert.status, certificateNumber: cert.certificateNumber }; setCertDraft(draft); setInitialDraft(JSON.stringify(draft)); setModal({ kind: "certificate", item: cert }); }} />}
            {active === "users" && <AdminUsersTable items={filteredUsers} toggleUserSort={toggleUserSort} userSortIcon={userSortIcon} onEdit={(u) => { const draft = { name: u.name, email: u.email }; setUserDraft(draft); setInitialDraft(JSON.stringify(draft)); setModal({ kind: "user", item: u }); }} />}
            {active === "payments" && <AdminPaymentsTable items={filteredPayments} togglePaymentSort={togglePaymentSort} paymentSortIcon={paymentSortIcon} showEventColumn={showEventColumn} onView={(item) => setModal({ kind: "view-registration", item })} onEdit={openRegistrationEdit} />}
            {active === "analytics" && analytics && (
              <div id="panel-analytics" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-analytics">
                <div className="analytics-kpi-grid">
                  <article className="analytics-kpi-card">
                    <p>Total revenue</p>
                    <h3>₹{analytics.totalRevenue.toLocaleString("en-IN")}</h3>
                    <span>Avg ₹{analytics.avgRevenue.toLocaleString("en-IN")} per paid entry</span>
                  </article>
                  <article className="analytics-kpi-card">
                    <p>Registrations</p>
                    <h3>{analytics.total}</h3>
                    <span>{analytics.confirmed} confirmed · {analytics.pending} pending · {analytics.cancelled} cancelled</span>
                  </article>
                  <article className="analytics-kpi-card">
                    <p>Checked in</p>
                    <h3>{analytics.checkedIn}</h3>
                    <span>{analytics.checkInRate}% of confirmed entries</span>
                  </article>
                  <article className="analytics-kpi-card">
                    <p>Payments</p>
                    <h3>{analytics.paidCount} paid</h3>
                    <span>{analytics.unpaidCount} unpaid / pending</span>
                  </article>
                </div>

                <div className="analytics-panels-grid">
                  <div className="admin-table-wrap">
                    <table className="admin-table analytics-table">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Entries</th>
                          <th>Confirmed</th>
                          <th>Checked in</th>
                          <th>Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.categories.length === 0 ? (
                          <tr><td colSpan={5}>No registrations in this selection.</td></tr>
                        ) : analytics.categories.map(([cat, stats]) => (
                          <tr key={cat}>
                            <td><strong>{cat}</strong></td>
                            <td>{stats.count}</td>
                            <td>{stats.confirmed}</td>
                            <td>{stats.checkedIn}</td>
                            <td>₹{stats.revenue.toLocaleString("en-IN")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="admin-table-wrap">
                    <table className="admin-table analytics-table">
                      <thead>
                        <tr>
                          <th>Payment status</th>
                          <th>Entries</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.paymentStatuses.length === 0 ? (
                          <tr><td colSpan={3}>No payment records in this selection.</td></tr>
                        ) : analytics.paymentStatuses.map(([status, stats]) => (
                          <tr key={status}>
                            <td style={{ textTransform: "capitalize" }}><strong>{status}</strong></td>
                            <td>{stats.count}</td>
                            <td>₹{stats.amount.toLocaleString("en-IN")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {eventFilter === "all" && analytics.events.length > 0 && (
                  <div className="admin-table-wrap" style={{ marginTop: 16 }}>
                    <table className="admin-table analytics-table">
                      <thead>
                        <tr>
                          <th>Event</th>
                          <th>Entries</th>
                          <th>Confirmed</th>
                          <th>Checked in</th>
                          <th>Paid</th>
                          <th>Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.events.map(ev => (
                          <tr key={ev.name}>
                            <td><strong>{ev.name}</strong></td>
                            <td>{ev.count}</td>
                            <td>{ev.confirmed}</td>
                            <td>{ev.checkedIn}</td>
                            <td>{ev.paid}</td>
                            <td>₹{ev.revenue.toLocaleString("en-IN")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
          </div>

          {isTabLocked && (
            <div className="admin-lock-overlay" role="region" aria-label="Low server capacity notice">
              <div className="admin-lock-card">
                <span className="admin-lock-icon" aria-hidden="true">
                  <AlertTriangle size={22} />
                </span>
                <h3>Server running at low capacity</h3>
                <p>
                  The server is currently running at very low capacity and cannot handle admin operations reliably right now. These sections are temporarily paused to keep the main site fast and stable.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {modal && createPortal(
        <div className="child-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setModal(null); }}>
          <section ref={modalRef} tabIndex={-1} className={`child-modal${modal.kind === "view-registration" || modal.kind === "registration" || modal.kind === "manual-registration" || modal.kind === "event" ? " admin-modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label="Admin action">
            {modal.kind === "view-registration" && (
              <AdminRegistrationDetails registration={modal.item} onClose={() => setModal(null)} onEdit={() => openRegistrationEdit(modal.item)} />
            )}
            {modal.kind === "registration" && <AdminRegistrationEditor item={modal.item} regDraft={regDraft} onChange={setRegDraft} busy={busy} initialDraft={initialDraft} onCancel={() => setModal(null)} onSave={() => void submitModal()} />}
            {modal.kind === "manual-registration" && <AdminManualRegistrationEditor events={data?.events ?? []} draft={manualRegistrationDraft} onChange={setManualRegistrationDraft} busy={busy} initialDraft={initialDraft} onCancel={() => setModal(null)} onSave={() => void submitModal()} />}

            {modal.kind === "event" && <AdminEventEditor item={modal.item} eventDraft={eventDraft} onChange={setEventDraft} busy={busy} initialDraft={initialDraft} onCancel={() => setModal(null)} onSave={() => void submitModal()} />}

            {modal.kind === "child" && (
              <AdminChildEditor name={modal.item.name} draft={childDraft} setDraft={setChildDraft} busy={busy} unchanged={JSON.stringify(childDraft) === initialDraft} onCancel={() => setModal(null)} onSave={() => void submitModal()} />
            )}

            {modal.kind === "certificate" && <AdminCertificateEditor item={modal.item} certDraft={certDraft} onChange={setCertDraft} busy={busy} initialDraft={initialDraft} onCancel={() => setModal(null)} onSave={() => void submitModal()} />}

            {modal.kind === "user" && <AdminUserEditor userDraft={userDraft} onChange={setUserDraft} busy={busy} initialDraft={initialDraft} onCancel={() => setModal(null)} onSave={() => void submitModal()} />}

            {(modal.kind === "delete-registration" || modal.kind === "remove-checkin" || modal.kind === "delete-event" || modal.kind === "delete-child") && <AdminConfirmAction action={modal} busy={busy} onCancel={() => setModal(null)} onConfirm={() => void submitModal()} />}
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
