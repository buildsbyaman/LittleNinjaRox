"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Plus } from "lucide-react";
import type { OpenEvent } from "@/lib/parent-registrations";
import type { ChildProfile } from "@/components/child-profiles";
import { CHILD_GENDERS } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";
import { notify, notifyAfterNavigation } from "@/components/action-toast";

export const PENDING_REGISTER_EVENT_KEY = "little-ninja-pending-register-event";

function isValidMobileNumber(value: string): boolean {
  const cleaned = value.replace(/[\s\-().]/g, "");
  return (
    /^(?:\+?91)?[6-9]\d{9}$/.test(cleaned) || /^\+[1-9]\d{7,14}$/.test(cleaned)
  );
}

function sanitizePhoneInput(raw: string): string {
  const trimmedStart = raw.replace(/^\s+/, "");
  const hasPlus = trimmedStart.startsWith("+");
  const allDigits = trimmedStart.replace(/\D/g, "");
  const maxDigits = hasPlus ? (allDigits.startsWith("91") ? 12 : 15) : 10;

  let out = "";
  let digitCount = 0;
  for (let i = 0; i < trimmedStart.length; i++) {
    const ch = trimmedStart[i];
    if (ch === "+" && i === 0) {
      out += ch;
    } else if (/\d/.test(ch)) {
      if (digitCount >= maxDigits) break;
      out += ch;
      digitCount += 1;
    } else if (ch === " " || ch === "-") {
      out += ch;
    }
  }
  return out;
}

declare global {
  interface Window {
    Razorpay?: new (options: {
      key: string;
      amount: number;
      currency: string;
      order_id: string;
      name: string;
      description: string;
      prefill?: { name?: string; email?: string; contact?: string };
      theme?: { color?: string };
      handler: (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => void;
      modal?: { ondismiss?: () => void };
    }) => { open: () => void };
  }
}

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener(
        "load",
        () => resolve(Boolean(window.Razorpay)),
        { once: true },
      );
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function EventRegisterButton({
  event,
  variant = "hero",
}: {
  event: OpenEvent;
  variant?: "hero" | "dashboard";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [selectedChildIds, setSelectedChildIds] = useState<string[]>([]);
  const [addChildOpen, setAddChildOpen] = useState(false);
  const [savingChild, setSavingChild] = useState(false);
  const [paymentCancelled, setPaymentCancelled] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [redirectSeconds, setRedirectSeconds] = useState(5);

  useEffect(() => {
    if (!paymentSuccess) return;
    if (redirectSeconds <= 0) {
      window.location.assign("/dashboard");
      return;
    }
    const timer = window.setTimeout(() => {
      setRedirectSeconds((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [paymentSuccess, redirectSeconds]);

  const [childDraft, setChildDraft] = useState({
    name: "",
    dateOfBirth: "",
    school: "",
    gender: CHILD_GENDERS[0] as string,
    shirtSize: SHIRT_SIZES[2] as string,
  });

  const [regForm, setRegForm] = useState({
    guardianPhone: "",
    relationship: "Parent",
    medicalNotes: "",
    consentParticipation: true,
    consentMedical: true,
    consentPhotos: true,
  });
  const [phoneTouched, setPhoneTouched] = useState(false);

  const openModalWithChildren = useCallback(async () => {
    setOpening(true);
    try {
      const res = await fetch("/api/children", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load your child profiles.");
      const data = (await res.json()) as { children?: ChildProfile[] };
      const list = data.children ?? [];
      setChildren(list);
      if (list.length > 0) {
        setSelectedChildIds([list[0].id]);
      } else {
        setSelectedChildIds([]);
      }
      setAddChildOpen(false);
      setOpen(true);
    } catch (cause) {
      notify(
        cause instanceof Error
          ? cause.message
          : "Could not load your child profiles.",
        "error",
      );
    } finally {
      setOpening(false);
    }
  }, []);

  useEffect(() => {
    const onAuthChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ user: unknown; isAdmin?: boolean }>)
        .detail;
      if (!detail?.user || detail.isAdmin) return;
      if (sessionStorage.getItem(PENDING_REGISTER_EVENT_KEY) !== event.id)
        return;
      sessionStorage.removeItem(PENDING_REGISTER_EVENT_KEY);
      void openModalWithChildren();
    };
    window.addEventListener("little-ninja-auth-changed", onAuthChanged);
    return () =>
      window.removeEventListener("little-ninja-auth-changed", onAuthChanged);
  }, [event.id, openModalWithChildren]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramEventId = params.get("registerEvent");
    const pendingId = sessionStorage.getItem(PENDING_REGISTER_EVENT_KEY);
    if (paramEventId !== event.id && pendingId !== event.id) return;

    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: { user: unknown }) => {
        if (!active || !data.user) return;
        sessionStorage.removeItem(PENDING_REGISTER_EVENT_KEY);
        if (paramEventId) {
          params.delete("registerEvent");
          const qs = params.toString();
          window.history.replaceState(
            null,
            "",
            window.location.pathname +
              (qs ? `?${qs}` : "") +
              window.location.hash,
          );
        }
        void openModalWithChildren();
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [event.id, openModalWithChildren]);

  async function handleClick() {
    if (busy || opening) return;
    setOpening(true);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = (await res.json()) as { user: unknown };
      if (!data.user) {
        sessionStorage.setItem(PENDING_REGISTER_EVENT_KEY, event.id);
        notify("Please sign in to register for this event.", "error");
        if (variant === "hero") {
          window.dispatchEvent(new Event("little-ninja-open-signin"));
        } else {
          window.location.assign(
            `/?signin=1&registerEvent=${encodeURIComponent(event.id)}`,
          );
        }
        return;
      }
      await openModalWithChildren();
    } catch {
      notify("Could not check sign-in status. Please try again.", "error");
    } finally {
      setOpening(false);
    }
  }

  async function handleSaveNewChild() {
    if (savingChild) return;
    if (!childDraft.name.trim() || !childDraft.dateOfBirth) {
      notify("Please enter your child's full name and birthday.", "error");
      return;
    }
    setSavingChild(true);
    try {
      const childRes = await fetch("/api/children", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(childDraft),
      });
      const childBody = (await childRes.json().catch(() => ({}))) as {
        child?: ChildProfile;
        error?: string;
      };
      if (!childRes.ok || !childBody.child) {
        throw new Error(childBody.error || "Could not add child profile.");
      }
      const created = childBody.child;
      setChildren((prev) => [...prev, created]);
      setSelectedChildIds((prev) =>
        prev.includes(created.id) ? prev : [...prev, created.id],
      );
      setChildDraft({
        name: "",
        dateOfBirth: "",
        school: "",
        gender: CHILD_GENDERS[0] as string,
        shirtSize: SHIRT_SIZES[2] as string,
      });
      setAddChildOpen(false);
      notify(`${created.name} added to your child profiles.`);
    } catch (cause) {
      notify(
        cause instanceof Error ? cause.message : "Could not add child profile.",
        "error",
      );
    } finally {
      setSavingChild(false);
    }
  }

  async function handleProceed() {
    if (busy) return;
    if (selectedChildIds.length === 0) {
      notify("Please select at least one child.", "error");
      return;
    }
    if (!isValidMobileNumber(regForm.guardianPhone)) {
      setPhoneTouched(true);
      notify("Please enter a valid 10-digit mobile number.", "error");
      return;
    }
    if (!regForm.consentParticipation || !regForm.consentMedical) {
      notify("Participation and medical consent are required.", "error");
      return;
    }

    setBusy(true);
    try {
      const orderRes = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          childIds: selectedChildIds,
          guardianPhone: regForm.guardianPhone.trim(),
          relationship: regForm.relationship.trim() || "Parent",
          medicalNotes: regForm.medicalNotes.trim(),
          consentParticipation: regForm.consentParticipation,
          consentMedical: regForm.consentMedical,
          consentPhotos: regForm.consentPhotos,
        }),
      });
      const orderBody = (await orderRes.json().catch(() => ({}))) as {
        free?: boolean;
        keyId?: string;
        orderId?: string;
        registrationId?: string;
        amountMinor?: number;
        currency?: string;
        eventName?: string;
        prefill?: { name?: string; email?: string; contact?: string };
        error?: string;
      };
      if (!orderRes.ok) {
        throw new Error(
          orderBody.error || "Could not start registration payment.",
        );
      }

      if (orderBody.free) {
        setOpen(false);
        setBusy(false);
        setRedirectSeconds(5);
        setPaymentSuccess(true);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (
        !loaded ||
        !window.Razorpay ||
        !orderBody.keyId ||
        !orderBody.orderId
      ) {
        throw new Error("Could not load Razorpay checkout. Please try again.");
      }

      let paymentHandled = false;
      const rzp = new window.Razorpay({
        key: orderBody.keyId,
        amount: orderBody.amountMinor ?? 0,
        currency: orderBody.currency ?? "INR",
        order_id: orderBody.orderId,
        name: "LittleNinjaRox",
        description: orderBody.eventName || event.name,
        prefill: orderBody.prefill,
        theme: { color: "#245941" },
        handler: async (response) => {
          paymentHandled = true;
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(response),
            });
            const verifyBody = (await verifyRes.json().catch(() => ({}))) as {
              ok?: boolean;
              error?: string;
            };
            if (!verifyRes.ok || !verifyBody.ok) {
              throw new Error(
                verifyBody.error || "Payment verification failed.",
              );
            }
            setBusy(false);
            setRedirectSeconds(5);
            setPaymentSuccess(true);
          } catch (cause) {
            notify(
              cause instanceof Error
                ? cause.message
                : "Payment verification failed.",
              "error",
            );
            setBusy(false);
            setPaymentCancelled(true);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            if (!paymentHandled) {
              setPaymentCancelled(true);
              if (orderBody.registrationId) {
                void fetch("/api/payments/razorpay/status", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ registrationId: orderBody.registrationId, checkoutDismissed: true }),
                  cache: "no-store",
                }).then((response) => { if (response.ok) router.refresh(); }).catch(() => undefined);
              }
            }
          },
        },
      });
      setOpen(false);
      rzp.open();
    } catch (cause) {
      notify(
        cause instanceof Error
          ? cause.message
          : "Could not complete registration.",
        "error",
      );
      setBusy(false);
    }
  }

  return (
    <>
      {variant === "hero" ? (
        <button
          type="button"
          className="pill-button pill-light"
          disabled={busy || opening}
          onClick={() => void handleClick()}
        >
          Register now
          <span>
            <ArrowUpRight size={17} />
          </span>
        </button>
      ) : (
        <button
          type="button"
          className="event-register-btn"
          disabled={busy || opening}
          onClick={() => void handleClick()}
        >
          Register now <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      )}

      {open &&
        createPortal(
          <div
            className="child-modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !busy) setOpen(false);
            }}
          >
            <section
              className="child-modal admin-modal-wide"
              role="dialog"
              aria-modal="true"
              aria-labelledby="register-modal-title"
            >
              <h2 id="register-modal-title">Register for {event.name}</h2>
              {event.venue && <p>{event.venue}</p>}

              <div className="admin-modal-fields">
                <div className="is-full" style={{ display: "grid", gap: 8 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>
                      Select children ({selectedChildIds.length} selected)
                    </span>
                    <button
                      type="button"
                      onClick={() => setAddChildOpen(true)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        border: 0,
                        background: "transparent",
                        color: "#245941",
                        font: "inherit",
                        fontSize: 14,
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      <Plus size={14} aria-hidden="true" />
                      Add new child
                    </button>
                  </div>
                  {children.length > 0 ? (
                    <div className="register-children-list">
                      {children.map((c) => {
                        const checked = selectedChildIds.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`register-child-option${checked ? " is-selected" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setSelectedChildIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== c.id)
                                    : [...prev, c.id],
                                );
                              }}
                            />
                            <strong>{c.name}</strong>
                            {c.school ? <small>{c.school}</small> : null}
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="register-empty-note">
                      No child profiles yet. Use &ldquo;+ Add new child&rdquo;
                      above to add one.
                    </p>
                  )}
                </div>

                <label>
                  Guardian phone
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="98765 43210"
                    aria-invalid={
                      regForm.guardianPhone.trim() !== "" &&
                      !isValidMobileNumber(regForm.guardianPhone)
                    }
                    value={regForm.guardianPhone}
                    onChange={(e) =>
                      setRegForm({
                        ...regForm,
                        guardianPhone: sanitizePhoneInput(e.target.value),
                      })
                    }
                    onBlur={() => setPhoneTouched(true)}
                  />
                  {(phoneTouched || regForm.guardianPhone.trim() !== "") &&
                    !isValidMobileNumber(regForm.guardianPhone) && (
                      <small className="field-error">
                        {regForm.guardianPhone.trim() === ""
                          ? "Mobile number is required"
                          : "Enter a valid 10-digit mobile number"}
                      </small>
                    )}
                </label>
                <label>
                  Relationship
                  <select
                    value={regForm.relationship}
                    onChange={(e) =>
                      setRegForm({ ...regForm, relationship: e.target.value })
                    }
                  >
                    <option value="Parent">Parent</option>
                    <option value="Guardian">Guardian</option>
                  </select>
                </label>
                <label className="is-full">
                  Medical notes (optional)
                  <textarea
                    value={regForm.medicalNotes}
                    onChange={(e) =>
                      setRegForm({ ...regForm, medicalNotes: e.target.value })
                    }
                  />
                </label>

                <div className="admin-checkbox-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={regForm.consentParticipation}
                      onChange={(e) =>
                        setRegForm({
                          ...regForm,
                          consentParticipation: e.target.checked,
                        })
                      }
                    />{" "}
                    Participation consent
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={regForm.consentMedical}
                      onChange={(e) =>
                        setRegForm({
                          ...regForm,
                          consentMedical: e.target.checked,
                        })
                      }
                    />{" "}
                    Medical consent
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={regForm.consentPhotos}
                      onChange={(e) =>
                        setRegForm({
                          ...regForm,
                          consentPhotos: e.target.checked,
                        })
                      }
                    />{" "}
                    Photos consent
                  </label>
                </div>
              </div>

              <div className="register-modal-footer">
                <span className="register-fee-note">
                  Registration fee:{" "}
                  <span>
                    {event.fee > 0
                      ? `₹${event.fee.toLocaleString("en-IN")} per child`
                      : "Free"}
                  </span>
                </span>
                <div className="child-modal-actions">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={`primary${busy ? " is-busy" : ""}`}
                    onClick={() => void handleProceed()}
                    disabled={
                      busy ||
                      selectedChildIds.length === 0 ||
                      !isValidMobileNumber(regForm.guardianPhone) ||
                      !regForm.consentParticipation ||
                      !regForm.consentMedical
                    }
                  >
                    {busy ? (
                      <span className="child-action-spinner" />
                    ) : event.fee > 0 && selectedChildIds.length > 0 ? (
                      `Continue · ₹${(event.fee * selectedChildIds.length).toLocaleString("en-IN")}`
                    ) : (
                      "Continue"
                    )}
                  </button>
                </div>
              </div>
            </section>
          </div>,
          document.body,
        )}

      {paymentSuccess &&
        createPortal(
          <div className="child-modal-backdrop">
            <section
              className="child-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="payment-success-title"
            >
              <h2 id="payment-success-title">Payment successful</h2>
              <p>
                Your registration for {event.name} is confirmed. You will
                find the details in your dashboard.
              </p>
              <p style={{ marginTop: -8, fontSize: 14, color: "#545c58" }}>
                Redirecting to your registrations in {redirectSeconds}s…
              </p>
              <div className="child-modal-actions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => window.location.assign("/dashboard")}
                >
                  Go to registrations
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}

      {paymentCancelled &&
        createPortal(
          <div
            className="child-modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !busy) {
                setPaymentCancelled(false);
              }
            }}
          >
            <section
              className="child-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="payment-cancelled-title"
            >
              <h2 id="payment-cancelled-title">Check payment status</h2>
              <p>
                Checkout ended. Your payment status may still be pending.
                Check your registrations before trying again to avoid a duplicate payment.
              </p>
              <div className="child-modal-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setPaymentCancelled(false);
                    setOpen(true);
                  }}
                >
                  Edit details
                </button>
                <button
                  type="button"
                  className={`primary${busy ? " is-busy" : ""}`}
                  disabled={busy}
                  onClick={() => {
                    setPaymentCancelled(false);
                    window.location.assign("/dashboard");
                  }}
                >
                  {busy ? <span className="child-action-spinner" /> : "Check registrations"}
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}

      {open &&
        addChildOpen &&
        createPortal(
          <div
            className="child-modal-backdrop"
            style={{ zIndex: 1010 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !savingChild)
                setAddChildOpen(false);
            }}
          >
            <section
              className="child-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-child-modal-title"
            >
              <h2 id="add-child-modal-title">Add new child</h2>
              <p>Save a child profile to select them for this event.</p>
              <div className="admin-modal-fields">
                <label className="is-full">
                  Child full name
                  <input
                    value={childDraft.name}
                    onChange={(e) =>
                      setChildDraft({ ...childDraft, name: e.target.value })
                    }
                  />
                </label>
                <label>
                  Birthday
                  <input
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={childDraft.dateOfBirth}
                    onChange={(e) =>
                      setChildDraft({
                        ...childDraft,
                        dateOfBirth: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  School
                  <input
                    value={childDraft.school}
                    onChange={(e) =>
                      setChildDraft({ ...childDraft, school: e.target.value })
                    }
                  />
                </label>
                <label>
                  Gender
                  <select
                    value={childDraft.gender}
                    onChange={(e) =>
                      setChildDraft({ ...childDraft, gender: e.target.value })
                    }
                  >
                    {CHILD_GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  T-shirt size
                  <select
                    value={childDraft.shirtSize}
                    onChange={(e) =>
                      setChildDraft({
                        ...childDraft,
                        shirtSize: e.target.value,
                      })
                    }
                  >
                    {SHIRT_SIZES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="child-modal-actions">
                <button
                  type="button"
                  onClick={() => setAddChildOpen(false)}
                  disabled={savingChild}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={`primary${savingChild ? " is-busy" : ""}`}
                  onClick={() => void handleSaveNewChild()}
                  disabled={
                    savingChild ||
                    !childDraft.name.trim() ||
                    !childDraft.dateOfBirth
                  }
                >
                  {savingChild ? (
                    <span className="child-action-spinner" />
                  ) : (
                    "Save child"
                  )}
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
