"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, Check, Download, Info, Pencil, Plus, ScanEye, Trash2 } from "lucide-react";
import type {
  AdminCertificate,
  AdminChild,
  AdminDashboardData,
  AdminEvent,
  AdminRegistration,
  AdminUser,
} from "@/lib/admin-data";
import { CHILD_GENDERS, normalizedChildGender } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";
import { parseEventDate, validateEventDates } from "@/lib/event-validation";
import { notify } from "@/components/action-toast";

type AdminTab = "registrations" | "events" | "children" | "certificates" | "users" | "payments" | "analytics";

function isCashProvider(provider: string) {
  const p = provider.trim().toLowerCase();
  return p === "cash" || p === "offline" || p === "in-person";
}

function paymentMethodLabel(provider: string) {
  const clean = provider.trim();
  if (!clean) return "Online";
  if (isCashProvider(clean)) return "Cash";
  return `Online (${clean})`;
}

function displayDate(value: unknown) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function dateInput(value: string | null | undefined) {
  if (!value) return "";
  return value.slice(0, 10);
}

async function readJsonSafe(res: Response): Promise<Record<string, any>> {
  try {
    return (await res.json()) as Record<string, any>;
  } catch {
    return {};
  }
}

function formatPersonName(value: string | null | undefined, fallback = "—") {
  const trimmed = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!trimmed) return fallback;
  return trimmed
    .split(" ")
    .map(word => (word === word.toUpperCase() || word === word.toLowerCase())
      ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      : word)
    .join(" ");
}

function Fields({ values }: { values: Record<string, unknown> }) {
  return (
    <dl className="parent-fields">
      {Object.entries(values).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {label === "Birthday"
              ? displayDate(value)
              : label === "Gender"
                ? normalizedChildGender(String(value ?? "")) || "—"
                : typeof value === "boolean"
                  ? (value ? "Yes" : "No")
                  : String(value ?? "").trim() || "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

type ModalState =
  | { kind: "view-registration"; item: AdminRegistration }
  | { kind: "registration"; item: AdminRegistration }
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

  useEffect(() => {
    setData(initialData);
  }, [initialData]);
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

  // Draft states for modals
  const [regDraft, setRegDraft] = useState<Record<string, any>>({});
  const [eventDraft, setEventDraft] = useState<Record<string, any>>({});
  const [childDraft, setChildDraft] = useState<Record<string, any>>({});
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
      return [r.childName, r.bibNumber, r.category, r.eventName, r.guardianName, r.guardianEmail, r.guardianPhone, r.school]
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

  const sortIcon = (col: typeof regSort) => {
    if (regSort !== col) return <ArrowUpDown size={13} aria-hidden="true" className="admin-sort-icon is-idle" />;
    return sortDir === "asc"
      ? <ArrowUp size={13} aria-hidden="true" className="admin-sort-icon" />
      : <ArrowDown size={13} aria-hidden="true" className="admin-sort-icon" />;
  };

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

  const eventSortIcon = (col: typeof eventSort) => {
    if (eventSort !== col) return <ArrowUpDown size={13} aria-hidden="true" className="admin-sort-icon is-idle" />;
    return eventSortDir === "asc"
      ? <ArrowUp size={13} aria-hidden="true" className="admin-sort-icon" />
      : <ArrowDown size={13} aria-hidden="true" className="admin-sort-icon" />;
  };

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

  const childSortIcon = (col: typeof childSort) => {
    if (childSort !== col) return <ArrowUpDown size={13} aria-hidden="true" className="admin-sort-icon is-idle" />;
    return childSortDir === "asc"
      ? <ArrowUp size={13} aria-hidden="true" className="admin-sort-icon" />
      : <ArrowDown size={13} aria-hidden="true" className="admin-sort-icon" />;
  };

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

  const certSortIcon = (col: typeof certSort) => {
    if (certSort !== col) return <ArrowUpDown size={13} aria-hidden="true" className="admin-sort-icon is-idle" />;
    return certSortDir === "asc"
      ? <ArrowUp size={13} aria-hidden="true" className="admin-sort-icon" />
      : <ArrowDown size={13} aria-hidden="true" className="admin-sort-icon" />;
  };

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

  const userSortIcon = (col: typeof userSort) => {
    if (userSort !== col) return <ArrowUpDown size={13} aria-hidden="true" className="admin-sort-icon is-idle" />;
    return userSortDir === "asc"
      ? <ArrowUp size={13} aria-hidden="true" className="admin-sort-icon" />
      : <ArrowDown size={13} aria-hidden="true" className="admin-sort-icon" />;
  };

  function openRegistrationEdit(item: AdminRegistration) {
    const draft = {
      category: item.category,
      status: item.status,
      bibNumber: item.bibNumber,
      heat: item.heat,
      course: item.course,
      position: item.position,
      checkedIn: item.checkedIn,
      childName: item.childName,
      dob: dateInput(item.dob),
      gender: item.gender,
      school: item.school,
      tshirt: item.tshirt,
      guardianName: item.guardianName,
      guardianEmail: item.guardianEmail,
      guardianPhone: item.guardianPhone,
      relation: item.relation,
      medicalNotes: item.medicalNotes,
      consentParticipation: item.consentParticipation,
      consentMedical: item.consentMedical,
      consentPhotos: item.consentPhotos,
      paymentStatus: item.payment?.status ?? "",
      paymentAmount: item.payment ? String(item.payment.amount) : "",
      couponCode: item.payment?.couponCode ?? "",
    };
    setRegDraft(draft);
    setInitialDraft(JSON.stringify(draft));
    setModal({ kind: "registration", item });
  }

  function openEventModal(item: AdminEvent | null) {
    const draft = item
      ? {
          name: item.name,
          description: item.description,
          venue: item.venue,
          fee: String(item.fee ?? 0),
          startsAt: dateInput(item.startsAt),
          endsAt: dateInput(item.endsAt),
          registrationOpensAt: dateInput(item.registrationOpensAt),
          registrationClosesAt: dateInput(item.registrationClosesAt),
          status: item.status,
          categories: (item.categories ?? []).map(c => ({
            name: c.name,
            minAge: c.minAge ?? "",
            maxAge: c.maxAge ?? "",
            gender: c.gender ?? "Any",
          })),
          certificateEnabled: item.certificateEnabled,
          certificateVisibleFrom: dateInput(item.certificateVisibleFrom),
        }
      : {
          name: "",
          description: "",
          venue: "",
          fee: "",
          startsAt: "",
          endsAt: "",
          registrationOpensAt: "",
          registrationClosesAt: "",
          status: "open",
          categories: [{ name: "", minAge: "", maxAge: "", gender: "Any" }],
          certificateEnabled: false,
          certificateVisibleFrom: "",
        };
    setEventDraft(draft);
    setInitialDraft(JSON.stringify(draft));
    setModal({ kind: "event", item });
  }

  function openChildModal(item: AdminChild) {
    const draft = {
      name: item.name,
      dateOfBirth: dateInput(item.dateOfBirth),
      school: item.school,
      gender: item.gender,
      shirtSize: item.shirtSize,
    };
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
      if (modal.kind === "registration") {
        const payload = modal.item.payment?.attemptId
          ? Object.fromEntries(Object.entries(regDraft).filter(([key]) => !["paymentStatus", "paymentAmount", "couponCode"].includes(key)))
          : { ...regDraft, paymentAmount: regDraft.paymentAmount === "" ? undefined : Number(regDraft.paymentAmount) };
        const res = await fetch(`/api/admin/registrations/${modal.item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(body.error || "Could not update registration.");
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
              couponCode: regDraft.couponCode,
            } : null,
          } : r),
        } : prev);
        router.refresh();
        notify("Registration updated.");
      } else if (modal.kind === "delete-registration") {
        const res = await fetch(`/api/admin/registrations/${modal.item.id}`, { method: "DELETE" });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(body.error || "Could not cancel registration.");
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
        if (!res.ok) throw new Error(body.error || "Could not save event.");
        if (isEdit) {
          setData(prev => prev ? {
            ...prev,
            events: prev.events.map(ev => ev.id === modal.item!.id ? {
              ...ev,
              ...eventDraft,
              categories: cleanedCategories,
              fee: Number(eventDraft.fee) || 0,
              status: typeof body.status === "string" ? body.status : eventDraft.status,
              startsAt: eventDraft.startsAt ? `${eventDraft.startsAt}T00:00:00.000Z` : null,
              endsAt: eventDraft.endsAt ? `${eventDraft.endsAt}T00:00:00.000Z` : null,
              registrationOpensAt: eventDraft.registrationOpensAt ? `${eventDraft.registrationOpensAt}T00:00:00.000Z` : null,
              registrationClosesAt: eventDraft.registrationClosesAt ? `${eventDraft.registrationClosesAt}T00:00:00.000Z` : null,
              certificateVisibleFrom: eventDraft.certificateVisibleFrom ? `${eventDraft.certificateVisibleFrom}T00:00:00.000Z` : null,
            } : ev),
          } : prev);
          notify("Event updated.");
        } else {
          setData(prev => prev ? { ...prev, events: [body.event, ...prev.events] } : prev);
          notify("Event created.");
        }
      } else if (modal.kind === "delete-event") {
        const res = await fetch(`/api/admin/events/${modal.item.id}`, { method: "DELETE" });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(body.error || "Could not archive event.");
        setData(prev => prev ? { ...prev, events: prev.events.map(ev => ev.id === modal.item.id ? { ...ev, status: "archived" } : ev) } : prev);
        notify("Event archived; registration history retained.");
      } else if (modal.kind === "child") {
        const res = await fetch(`/api/admin/children/${modal.item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(childDraft),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(body.error || "Could not update child profile.");
        const dobIso = `${childDraft.dateOfBirth}T00:00:00.000Z`;
        setData(prev => prev ? {
          ...prev,
          children: prev.children.map(c => c.id === modal.item.id ? { ...c, ...childDraft, dateOfBirth: dobIso } : c),
        } : prev);
        notify("Child profile updated.");
      } else if (modal.kind === "delete-child") {
        const res = await fetch(`/api/admin/children/${modal.item.id}`, { method: "DELETE" });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(body.error || "Could not delete child profile.");
        setData(prev => prev ? { ...prev, children: prev.children.filter(c => c.id !== modal.item.id) } : prev);
        notify("Child profile deleted.");
      } else if (modal.kind === "certificate") {
        const res = await fetch(`/api/admin/certificates/${modal.item.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(certDraft),
        });
        const body = await readJsonSafe(res);
        if (!res.ok) throw new Error(body.error || "Could not update certificate.");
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
        if (!res.ok) throw new Error(body.error || "Could not update user.");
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
        if (!res.ok) throw new Error(body.error || "Could not remove check-in.");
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
      return [r.childName, r.eventName, r.category, r.bibNumber, r.guardianName, r.guardianEmail, r.payment.provider, r.payment.providerPaymentId, r.payment.providerOrderId]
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

  const paymentSortIcon = (col: typeof paymentSort) => {
    if (paymentSort !== col) return <ArrowUpDown size={13} aria-hidden="true" className="admin-sort-icon is-idle" />;
    return paymentSortDir === "asc"
      ? <ArrowUp size={13} aria-hidden="true" className="admin-sort-icon" />
      : <ArrowDown size={13} aria-hidden="true" className="admin-sort-icon" />;
  };

  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: "registrations", label: "Registrations", count: data?.registrations.length },
    { id: "events", label: "Events", count: data?.events.length },
    { id: "children", label: "Children", count: data?.children.length },
    { id: "certificates", label: "Certificates", count: data?.certificates.length },
    { id: "users", label: "Users", count: data?.users.length },
    { id: "payments", label: "Payments made", count: data?.registrations.filter(r => r.payment).length },
    { id: "analytics", label: "Analytics" },
  ];

  if (!data) {
    return (
      <section className="dashboard-section" aria-label="Admin portal">
        <article>
          <h3>Admin data couldn’t be loaded</h3>
          <a href="/admin">Try again <ArrowUpRight size={15} /></a>
        </article>
      </section>
    );
  }

  return (
    <>
      <section className="dashboard-section" aria-label="Admin management">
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
        </div>

        <div className="dashboard-panel-viewport">
          <div className="dashboard-panel-track">
            {active === "registrations" && (
              <div id="panel-registrations" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-registrations">
                {filteredRegistrations.length === 0 ? (
                  <article className="registration-empty"><h3>No matching registrations</h3><p>Try adjusting your search or filter.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("name")}>Child {sortIcon("name")}</button></th>
                          {showEventColumn && <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("event")}>Event {sortIcon("event")}</button></th>}
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("category")}>Category {sortIcon("category")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("bib")}>BIB {sortIcon("bib")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("status")}>Status {sortIcon("status")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("checkedIn")}>Check-in {sortIcon("checkedIn")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRegistrations.map(r => (
                          <tr key={r.id}>
                            <td><strong>{formatPersonName(r.childName, "Unnamed child")}</strong></td>
                            {showEventColumn && <td>{r.eventName || "—"}</td>}
                            <td>{r.category || "—"}</td>
                            <td>{r.bibNumber || "Pending"}</td>
                            <td style={{ textTransform: "capitalize" }}>{r.status}</td>
                            <td>
                              <button
                                type="button"
                                disabled={busy}
                                className={`admin-checkin-btn${r.checkedIn ? " is-checked" : ""}`}
                                onClick={() => r.checkedIn ? setModal({ kind: "remove-checkin", item: r }) : checkInRegistration(r)}
                              >
                                {r.checkedIn && <Check size={14} aria-hidden="true" />}
                                {r.checkedIn ? "Checked in" : "Check in"}
                              </button>
                            </td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" className="info-action" aria-label={`View details for ${r.childName}`} title="View all details" onClick={() => setModal({ kind: "view-registration", item: r })}><Info size={16} aria-hidden="true" /></button>
                                <button type="button" aria-label={`Edit ${r.childName}`} title="Edit registration" onClick={() => openRegistrationEdit(r)}><Pencil size={16} aria-hidden="true" /></button>
                                <button type="button" className="delete-action" aria-label={`Delete ${r.childName}`} title="Delete registration" onClick={() => setModal({ kind: "delete-registration", item: r })}><Trash2 size={16} aria-hidden="true" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {active === "events" && (
              <div id="panel-events" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-events">
                {filteredEvents.length === 0 ? (
                  <article className="event-empty"><h3>No matching events</h3><p>Create a new event or adjust your filters.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("name")}>Event {eventSortIcon("name")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("dates")}>Dates {eventSortIcon("dates")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("venue")}>Venue {eventSortIcon("venue")}</button></th>
                          <th>Fee</th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("status")}>Status {eventSortIcon("status")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("certificates")}>Certificates {eventSortIcon("certificates")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEvents.map(ev => (
                          <tr key={ev.id}>
                            <td><strong>{ev.name || "Untitled event"}</strong></td>
                            <td>{displayDate(ev.startsAt)}{ev.endsAt && ev.endsAt !== ev.startsAt ? ` – ${displayDate(ev.endsAt)}` : ""}</td>
                            <td>{ev.venue || "—"}</td>
                            <td>₹{ev.fee.toLocaleString("en-IN")}</td>
                            <td style={{ textTransform: "capitalize" }}>{ev.status}</td>
                            <td>{ev.certificateEnabled ? "Enabled" : "Disabled"}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" aria-label={`Edit ${ev.name}`} title="Edit event" onClick={() => openEventModal(ev)}><Pencil size={16} aria-hidden="true" /></button>
                                <button type="button" className="delete-action" aria-label={`Delete ${ev.name}`} title="Delete event" onClick={() => setModal({ kind: "delete-event", item: ev })}><Trash2 size={16} aria-hidden="true" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {active === "children" && (
              <div id="panel-children" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-children">
                {filteredChildren.length === 0 ? (
                  <article className="registration-empty"><h3>No matching child profiles</h3><p>Try adjusting your search.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("name")}>Child {childSortIcon("name")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("dob")}>Birthday {childSortIcon("dob")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("gender")}>Gender {childSortIcon("gender")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("school")}>School {childSortIcon("school")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("shirtSize")}>T-shirt {childSortIcon("shirtSize")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("parent")}>Parent {childSortIcon("parent")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredChildren.map(child => (
                          <tr key={child.id}>
                            <td><strong>{formatPersonName(child.name, "Unnamed child")}</strong></td>
                            <td>{displayDate(child.dateOfBirth)}</td>
                            <td>{child.gender || "—"}</td>
                            <td>{child.school || "—"}</td>
                            <td>{child.shirtSize || "—"}</td>
                            <td>{formatPersonName(child.parentName, "") || child.parentEmail || "—"}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" aria-label={`Edit ${child.name}`} title="Edit child" onClick={() => openChildModal(child)}><Pencil size={16} aria-hidden="true" /></button>
                                <button type="button" className="delete-action" aria-label={`Delete ${child.name}`} title="Delete child" onClick={() => setModal({ kind: "delete-child", item: child })}><Trash2 size={16} aria-hidden="true" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {active === "certificates" && (
              <div id="panel-certificates" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-certificates">
                {filteredCertificates.length === 0 ? (
                  <article className="certificate-empty"><h3>No matching certificates</h3><p>Try adjusting your search or filter.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("name")}>Participant {certSortIcon("name")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("event")}>Event {certSortIcon("event")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("category")}>Category {certSortIcon("category")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("status")}>Status {certSortIcon("status")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("number")}>Certificate # {certSortIcon("number")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCertificates.map(cert => (
                          <tr key={cert.id}>
                            <td><strong>{formatPersonName(cert.childName, "Participant")}</strong></td>
                            <td>{cert.eventName || "—"}</td>
                            <td>{cert.category || "—"}</td>
                            <td style={{ textTransform: "capitalize" }}>{cert.status}</td>
                            <td>{cert.certificateNumber || "—"}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                {cert.details && (
                                  <>
                                    <button type="button" className="view-action" disabled={busy} aria-label={`View certificate for ${cert.childName}`} title="View certificate" onClick={() => openCertificatePdf(cert, "view")}><ScanEye size={16} aria-hidden="true" /></button>
                                    <button type="button" className="download-action" disabled={busy} aria-label={`Download certificate for ${cert.childName}`} title="Download certificate" onClick={() => openCertificatePdf(cert, "download")}><Download size={16} aria-hidden="true" /></button>
                                  </>
                                )}
                                <button type="button" aria-label={`Edit certificate for ${cert.childName}`} title="Edit certificate" onClick={() => { const draft = { status: cert.status, certificateNumber: cert.certificateNumber }; setCertDraft(draft); setInitialDraft(JSON.stringify(draft)); setModal({ kind: "certificate", item: cert }); }}><Pencil size={16} aria-hidden="true" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {active === "users" && (
              <div id="panel-users" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-users">
                {filteredUsers.length === 0 ? (
                  <article className="registration-empty"><h3>No matching users</h3><p>Try adjusting your search.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleUserSort("name")}>Name {userSortIcon("name")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleUserSort("email")}>Email {userSortIcon("email")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleUserSort("joined")}>Joined {userSortIcon("joined")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map(u => (
                          <tr key={u.id}>
                            <td><strong>{formatPersonName(u.name, "Parent")}</strong></td>
                            <td>{u.email || "—"}</td>
                            <td>{displayDate(u.createdAt)}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" aria-label={`Edit ${u.name}`} title="Edit user" onClick={() => { const draft = { name: u.name, email: u.email }; setUserDraft(draft); setInitialDraft(JSON.stringify(draft)); setModal({ kind: "user", item: u }); }}><Pencil size={16} aria-hidden="true" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
            {active === "payments" && (
              <div id="panel-payments" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-payments">
                {filteredPayments.length === 0 ? (
                  <article className="registration-empty"><h3>No matching payments</h3><p>Try adjusting your search or filter.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("name")}>Participant {paymentSortIcon("name")}</button></th>
                          {showEventColumn && <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("event")}>Event {paymentSortIcon("event")}</button></th>}
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("method")}>Method {paymentSortIcon("method")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("amount")}>Amount {paymentSortIcon("amount")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("status")}>Status {paymentSortIcon("status")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("paidAt")}>Paid on {paymentSortIcon("paidAt")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPayments.map(r => (
                          <tr key={r.id}>
                            <td><strong>{formatPersonName(r.childName, "Unnamed child")}</strong></td>
                            {showEventColumn && <td>{r.eventName || "—"}</td>}
                            <td>{paymentMethodLabel(r.payment.provider)}</td>
                            <td>₹{r.payment.amount.toLocaleString("en-IN")}</td>
                            <td style={{ textTransform: "capitalize" }}>{r.payment.status || "—"}</td>
                            <td>{displayDate(r.payment.paidAt)}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" className="info-action" aria-label={`View payment details for ${r.childName}`} title="View all details" onClick={() => setModal({ kind: "view-registration", item: r })}><Info size={16} aria-hidden="true" /></button>
                                <button type="button" aria-label={`Edit ${r.childName}`} title="Edit registration & payment" onClick={() => openRegistrationEdit(r)}><Pencil size={16} aria-hidden="true" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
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
      </section>

      {modal && createPortal(
        <div className="child-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setModal(null); }}>
          <section className={`child-modal${modal.kind === "view-registration" || modal.kind === "registration" || modal.kind === "event" ? " admin-modal-wide" : ""}`} role="dialog" aria-modal="true">
            {modal.kind === "view-registration" && (
              <>
                <h2>{formatPersonName(modal.item.childName, "Registration details")}</h2>
                <p>{modal.item.eventName}{modal.item.category ? ` · ${modal.item.category}` : ""}</p>
                <div className="admin-details-sections">
                  <Fields values={{ Status: modal.item.status, BIB: modal.item.bibNumber, Heat: modal.item.heat, Course: modal.item.course, "Checked in": modal.item.checkedIn, Position: modal.item.position }} />
                  <Fields values={{ Birthday: modal.item.dob, Gender: modal.item.gender, School: modal.item.school, "T-shirt size": modal.item.tshirt, "Medical notes": modal.item.medicalNotes }} />
                  <Fields values={{ Guardian: formatPersonName(modal.item.guardianName), Relationship: modal.item.relation, Email: modal.item.guardianEmail, Phone: modal.item.guardianPhone }} />
                  <Fields values={{ "Payment status": modal.item.payment?.status, Method: modal.item.payment ? paymentMethodLabel(modal.item.payment.provider) : "—", "Amount (₹)": modal.item.payment?.amount, "Payment ID": modal.item.payment?.providerPaymentId, "Order ID": modal.item.payment?.providerOrderId, Coupon: modal.item.payment?.couponCode, Participation: modal.item.consentParticipation, Medical: modal.item.consentMedical, Photos: modal.item.consentPhotos }} />
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => setModal(null)}>Close</button>
                  <button type="button" className="primary" onClick={() => openRegistrationEdit(modal.item)}>Edit</button>
                </div>
              </>
            )}
            {modal.kind === "registration" && (
              <>
                <h2>Edit registration</h2>
                <p>Update race, child, guardian, or payment details for {modal.item.childName}.</p>
                <div className="admin-modal-fields">
                  <label>Child name<input value={regDraft.childName} onChange={e => setRegDraft({ ...regDraft, childName: e.target.value })} /></label>
                  <label>Category<input value={regDraft.category} onChange={e => setRegDraft({ ...regDraft, category: e.target.value })} /></label>
                  <label>Status
                    <select value={regDraft.status} onChange={e => setRegDraft({ ...regDraft, status: e.target.value })}>
                      <option value="confirmed">confirmed</option>
                      <option value="pending">pending</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </label>
                  <label>BIB number<input value={regDraft.bibNumber} onChange={e => setRegDraft({ ...regDraft, bibNumber: e.target.value })} /></label>
                  <label>Heat<input value={regDraft.heat} onChange={e => setRegDraft({ ...regDraft, heat: e.target.value })} /></label>
                  <label>Course<input value={regDraft.course} onChange={e => setRegDraft({ ...regDraft, course: e.target.value })} /></label>
                  <label>Position<input value={regDraft.position} onChange={e => setRegDraft({ ...regDraft, position: e.target.value })} /></label>
                  <label>Birthday<input type="date" value={regDraft.dob} onChange={e => setRegDraft({ ...regDraft, dob: e.target.value })} /></label>
                  <label>Gender
                    <select value={regDraft.gender} onChange={e => setRegDraft({ ...regDraft, gender: e.target.value })}>
                      <option value="">—</option>
                      {CHILD_GENDERS.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </label>
                  <label>T-shirt size
                    <select value={regDraft.tshirt} onChange={e => setRegDraft({ ...regDraft, tshirt: e.target.value })}>
                      <option value="">—</option>
                      {SHIRT_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                  <label>School<input value={regDraft.school} onChange={e => setRegDraft({ ...regDraft, school: e.target.value })} /></label>
                  <label>Guardian name<input value={regDraft.guardianName} onChange={e => setRegDraft({ ...regDraft, guardianName: e.target.value })} /></label>
                  <label>Guardian email<input type="email" value={regDraft.guardianEmail} onChange={e => setRegDraft({ ...regDraft, guardianEmail: e.target.value })} /></label>
                  <label>Guardian phone<input value={regDraft.guardianPhone} onChange={e => setRegDraft({ ...regDraft, guardianPhone: e.target.value })} /></label>
                  <label>Relationship<input value={regDraft.relation} onChange={e => setRegDraft({ ...regDraft, relation: e.target.value })} /></label>
                  {modal.item.payment && !modal.item.payment.attemptId && (
                    <>
                      <label>Payment status<input value={regDraft.paymentStatus} onChange={e => setRegDraft({ ...regDraft, paymentStatus: e.target.value })} /></label>
                      <label>Amount (₹)<input type="number" min="0" step="1" value={regDraft.paymentAmount} onChange={e => setRegDraft({ ...regDraft, paymentAmount: e.target.value })} /></label>
                      <label>Coupon code<input value={regDraft.couponCode} onChange={e => setRegDraft({ ...regDraft, couponCode: e.target.value })} /></label>
                    </>
                  )}
                  <label className="is-full">Medical notes<textarea value={regDraft.medicalNotes} onChange={e => setRegDraft({ ...regDraft, medicalNotes: e.target.value })} /></label>
                  <div className="admin-checkbox-row">
                    <label><input type="checkbox" checked={regDraft.checkedIn} onChange={e => setRegDraft({ ...regDraft, checkedIn: e.target.checked })} /> Checked in</label>
                    <label><input type="checkbox" checked={regDraft.consentParticipation} onChange={e => setRegDraft({ ...regDraft, consentParticipation: e.target.checked })} /> Participation consent</label>
                    <label><input type="checkbox" checked={regDraft.consentMedical} onChange={e => setRegDraft({ ...regDraft, consentMedical: e.target.checked })} /> Medical consent</label>
                    <label><input type="checkbox" checked={regDraft.consentPhotos} onChange={e => setRegDraft({ ...regDraft, consentPhotos: e.target.checked })} /> Photos consent</label>
                  </div>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
                  <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={submitModal} disabled={busy || JSON.stringify(regDraft) === initialDraft}>{busy ? <span className="child-action-spinner" /> : "Save changes"}</button>
                </div>
              </>
            )}

            {modal.kind === "event" && (
              <>
                <h2>{modal.item ? `Edit ${modal.item.name}` : "Create event"}</h2>
                <p>Configure event details, visibility status, registration window, and certificate policy.</p>
                <div className="admin-modal-fields">
                  <label>Event name<input value={eventDraft.name} onChange={e => setEventDraft({ ...eventDraft, name: e.target.value })} /></label>
                  <label>Status
                    <select value={eventDraft.status} onChange={e => setEventDraft({ ...eventDraft, status: e.target.value })}>
                      <option value="draft">draft</option>
                      <option value="open">open</option>
                      <option value="closed">closed</option>
                      <option value="completed">completed</option>
                      <option value="archived">archived</option>
                    </select>
                  </label>
                  <label>Venue<input value={eventDraft.venue} onChange={e => setEventDraft({ ...eventDraft, venue: e.target.value })} /></label>
                  <label>Registration fee (₹)<input type="number" min="0" step="1" placeholder="1200" value={eventDraft.fee} onChange={e => setEventDraft({ ...eventDraft, fee: e.target.value })} /></label>
                  <label>Starts at<input type="date" value={eventDraft.startsAt} onChange={e => setEventDraft({ ...eventDraft, startsAt: e.target.value })} /></label>
                  <label>Ends at<input type="date" min={eventDraft.startsAt || undefined} value={eventDraft.endsAt} onChange={e => setEventDraft({ ...eventDraft, endsAt: e.target.value })} /></label>
                  <label>Registration opens<input type="date" max={eventDraft.startsAt || undefined} value={eventDraft.registrationOpensAt} onChange={e => setEventDraft({ ...eventDraft, registrationOpensAt: e.target.value })} /></label>
                  <label>Registration closes<input type="date" min={eventDraft.registrationOpensAt || undefined} max={eventDraft.startsAt || undefined} value={eventDraft.registrationClosesAt} onChange={e => setEventDraft({ ...eventDraft, registrationClosesAt: e.target.value })} /></label>
                  <label className="is-full">Certificates visible from<input type="date" min={eventDraft.startsAt || undefined} value={eventDraft.certificateVisibleFrom} onChange={e => setEventDraft({ ...eventDraft, certificateVisibleFrom: e.target.value })} /></label>
                  <label className="is-full">Description<textarea value={eventDraft.description} onChange={e => setEventDraft({ ...eventDraft, description: e.target.value })} /></label>
                  <div className="is-full admin-category-builder">
                    <div className="admin-category-header">
                      <span>Categories &amp; conditions (auto-assigned by backend)</span>
                      <button
                        type="button"
                        className="admin-category-add"
                        onClick={() =>
                          setEventDraft({
                            ...eventDraft,
                            categories: [
                              ...(Array.isArray(eventDraft.categories) ? eventDraft.categories : []),
                              { name: "", minAge: "", maxAge: "", gender: "Any" },
                            ],
                          })
                        }
                      >
                        <Plus size={14} aria-hidden="true" /> Add category
                      </button>
                    </div>
                    {(Array.isArray(eventDraft.categories) ? eventDraft.categories : []).map(
                      (cat: { name: string; minAge: string | number; maxAge: string | number; gender: string }, idx: number) => (
                        <div className="admin-category-row" key={idx}>
                          <input
                            aria-label="Category name"
                            placeholder="Category name (e.g. Mini Rox)"
                            value={cat.name}
                            onChange={e => {
                              const next = [...eventDraft.categories];
                              next[idx] = { ...next[idx], name: e.target.value };
                              setEventDraft({ ...eventDraft, categories: next });
                            }}
                          />
                          <input
                            aria-label="Minimum age"
                            type="number"
                            min="0"
                            placeholder="Min age"
                            value={cat.minAge}
                            onChange={e => {
                              const next = [...eventDraft.categories];
                              next[idx] = { ...next[idx], minAge: e.target.value };
                              setEventDraft({ ...eventDraft, categories: next });
                            }}
                          />
                          <input
                            aria-label="Maximum age"
                            type="number"
                            min="0"
                            placeholder="Max age"
                            value={cat.maxAge}
                            onChange={e => {
                              const next = [...eventDraft.categories];
                              next[idx] = { ...next[idx], maxAge: e.target.value };
                              setEventDraft({ ...eventDraft, categories: next });
                            }}
                          />
                          <select
                            aria-label="Gender condition"
                            value={cat.gender}
                            onChange={e => {
                              const next = [...eventDraft.categories];
                              next[idx] = { ...next[idx], gender: e.target.value };
                              setEventDraft({ ...eventDraft, categories: next });
                            }}
                          >
                            <option value="Any">Any gender</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                          </select>
                          <button
                            type="button"
                            className="admin-category-remove"
                            aria-label="Remove category"
                            onClick={() => {
                              const next = eventDraft.categories.filter((_: unknown, i: number) => i !== idx);
                              setEventDraft({ ...eventDraft, categories: next });
                            }}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      ),
                    )}
                  </div>
                  <div className="admin-checkbox-row">
                    <label><input type="checkbox" checked={eventDraft.certificateEnabled} onChange={e => setEventDraft({ ...eventDraft, certificateEnabled: e.target.checked })} /> Enable certificates for this event</label>
                  </div>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
                  <button
                    type="button"
                    className={`primary${busy ? " is-busy" : ""}`}
                    onClick={submitModal}
                    disabled={
                      busy ||
                      (Boolean(modal.item) && JSON.stringify(eventDraft) === initialDraft) ||
                      !String(eventDraft.name ?? "").trim() ||
                      !String(eventDraft.venue ?? "").trim() ||
                      eventDraft.fee === "" ||
                      Number(eventDraft.fee) < 0 ||
                      !eventDraft.startsAt ||
                      !eventDraft.endsAt ||
                      !eventDraft.registrationOpensAt ||
                      !eventDraft.registrationClosesAt ||
                      (Boolean(eventDraft.certificateEnabled) && !eventDraft.certificateVisibleFrom)
                    }
                  >
                    {busy ? <span className="child-action-spinner" /> : modal.item ? "Save event" : "Create event"}
                  </button>
                </div>
              </>
            )}

            {modal.kind === "child" && (
              <>
                <h2>Edit {modal.item.name}</h2>
                <p>Changes also sync to linked registration snapshots.</p>
                <div className="child-modal-fields">
                  <label>Full name<input value={childDraft.name} onChange={e => setChildDraft({ ...childDraft, name: e.target.value })} /></label>
                  <label>Birthday<input type="date" value={childDraft.dateOfBirth} onChange={e => setChildDraft({ ...childDraft, dateOfBirth: e.target.value })} /></label>
                  <label>School<input value={childDraft.school} onChange={e => setChildDraft({ ...childDraft, school: e.target.value })} /></label>
                  <fieldset className="child-choice-field child-gender-field"><legend>Gender</legend><div className="child-choice-options">{CHILD_GENDERS.map(g => <label key={g} className="child-choice-option"><input type="radio" name="admin-child-gender" value={g} checked={childDraft.gender === g} onChange={() => setChildDraft({ ...childDraft, gender: g })} /><span>{g}</span></label>)}</div></fieldset>
                  <fieldset className="child-size-field"><legend>T-shirt size</legend><div className="child-size-options">{SHIRT_SIZES.map(s => <label key={s} className="child-size-option"><input type="radio" name="admin-child-size" value={s} checked={childDraft.shirtSize === s} onChange={() => setChildDraft({ ...childDraft, shirtSize: s })} /><span>{s}</span></label>)}</div></fieldset>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
                  <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={submitModal} disabled={busy || JSON.stringify(childDraft) === initialDraft}>{busy ? <span className="child-action-spinner" /> : "Save changes"}</button>
                </div>
              </>
            )}

            {modal.kind === "certificate" && (
              <>
                <h2>Edit certificate</h2>
                <p>Update certificate status or number for {modal.item.childName}.</p>
                <div className="admin-modal-fields">
                  <label>Status
                    <select value={certDraft.status} onChange={e => setCertDraft({ ...certDraft, status: e.target.value })}>
                      <option value="pending">pending</option>
                      <option value="issued">issued</option>
                      <option value="revoked">revoked</option>
                    </select>
                  </label>
                  <label>Certificate number<input value={certDraft.certificateNumber} onChange={e => setCertDraft({ ...certDraft, certificateNumber: e.target.value })} /></label>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
                  <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={submitModal} disabled={busy || JSON.stringify(certDraft) === initialDraft}>{busy ? <span className="child-action-spinner" /> : "Save changes"}</button>
                </div>
              </>
            )}

            {modal.kind === "user" && (
              <>
                <h2>Edit user</h2>
                <p>Update user display name or email.</p>
                <div className="admin-modal-fields">
                  <label>Name<input value={userDraft.name} onChange={e => setUserDraft({ ...userDraft, name: e.target.value })} /></label>
                  <label>Email<input type="email" value={userDraft.email} onChange={e => setUserDraft({ ...userDraft, email: e.target.value })} /></label>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
                  <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={submitModal} disabled={busy || JSON.stringify(userDraft) === initialDraft}>{busy ? <span className="child-action-spinner" /> : "Save changes"}</button>
                </div>
              </>
            )}

            {(modal.kind === "delete-registration" || modal.kind === "remove-checkin" || modal.kind === "delete-event" || modal.kind === "delete-child") && (
              <>
                <h2>
                  {modal.kind === "delete-registration" && `Cancel registration for ${modal.item.childName}?`}
                  {modal.kind === "remove-checkin" && `Remove check-in for ${modal.item.childName}?`}
                  {modal.kind === "delete-event" && `Archive ${modal.item.name}?`}
                  {modal.kind === "delete-child" && `Delete ${modal.item.name}?`}
                </h2>
                <p>
                  {modal.kind === "delete-registration" && "This cancels the registration while retaining payment and certificate history. It does not issue a refund."}
                  {modal.kind === "remove-checkin" && "This marks the participant as not checked in."}
                  {modal.kind === "delete-event" && "This archives the event while preserving its registration and payment records."}
                  {modal.kind === "delete-child" && "This removes the child profile while preserving snapshots on existing registrations."}
                </p>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => setModal(null)} disabled={busy}>Cancel</button>
                  <button type="button" className={`danger${busy ? " is-busy" : ""}`} onClick={submitModal} disabled={busy}>{busy ? <span className="child-action-spinner" /> : modal.kind === "remove-checkin" ? "Remove check-in" : modal.kind === "delete-registration" ? "Cancel registration" : modal.kind === "delete-event" ? "Archive event" : "Delete"}</button>
                </div>
              </>
            )}
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
