"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import type { OpenEvent } from "@/lib/parent-registrations";
import type { ChildProfile } from "@/components/child-profiles";
import { CHILD_GENDERS } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";
import { notify } from "@/components/action-toast";
import { PENDING_REGISTER_EVENT_KEY } from "@/lib/registration-intent";
import { loadRazorpayScript } from "@/lib/razorpay-checkout";
import { isValidMobileNumber } from "@/lib/mobile-number";
import { PaymentCancelledDialog, PaymentSuccessDialog } from "./registration-payment-dialogs";
import { RegistrationAddChildDialog } from "./registration-add-child-dialog";
import { RegistrationFormDialog, type RegistrationFormDraft } from "./registration-form-dialog";

export function EventRegisterButton({
  event,
  variant = "hero",
}: {
  event: OpenEvent;
  variant?: "hero" | "dashboard" | "events";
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
  const [pendingPayment, setPendingPayment] = useState(false);
  const [redirectSeconds, setRedirectSeconds] = useState(5);

  useEffect(() => {
    if (!paymentSuccess) return;
    if (redirectSeconds <= 0) {
      router.replace("/dashboard");
      return;
    }
    const timer = window.setTimeout(() => {
      setRedirectSeconds((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [paymentSuccess, redirectSeconds, router]);

  const [childDraft, setChildDraft] = useState({
    name: "",
    dateOfBirth: "",
    school: "",
    gender: CHILD_GENDERS[0] as string,
    shirtSize: SHIRT_SIZES[2] as string,
  });

  const [regForm, setRegForm] = useState<RegistrationFormDraft>({
    guardianPhone: "",
    relationship: "Parent",
    medicalNotes: "",
    consentParticipation: true,
    consentMedical: true,
    consentPhotos: true,
    registrationOptionId: event.registrationOptions?.find(opt => opt.id === "skating-and-littleninjarox")?.id ?? event.registrationOptions?.[0]?.id ?? "",
  });
  const [phoneTouched, setPhoneTouched] = useState(false);

  const openModalWithChildren = useCallback(async () => {
    setOpening(true);
    setPendingPayment(false);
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
      .catch((error) => { if (active) console.warn("Registration sign-in recovery could not check the session", error); });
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
        if (variant !== "dashboard") {
          window.dispatchEvent(new Event("little-ninja-open-signin"));
        } else {
          router.push(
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
    setPendingPayment(false);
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
    if (event.registrationOptions?.length && !event.registrationOptions.some(opt => opt.id === regForm.registrationOptionId)) {
      notify("Please select a registration option.", "error");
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
          ...(regForm.registrationOptionId ? { registrationOptionId: regForm.registrationOptionId } : {}),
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
        code?: string;
      };
      if (!orderRes.ok) {
        if (orderRes.status === 409 && orderBody.code === "PAYMENT_PENDING") {
          setPendingPayment(true);
          notify("Payment pending. Check its status and retry if unpaid.", "error", { label: "Go to Registrations", href: "/dashboard#tab-registrations" });
          setBusy(false);
          return;
        }
        throw new Error(
          orderBody.error || "Could not start registration payment.",
        );
      }

      if (orderBody.free) {
        if (typeof orderBody.registrationId !== "string") throw new Error("Registration confirmation was incomplete. Please refresh your dashboard.");
        setOpen(false);
        setBusy(false);
        setRedirectSeconds(5);
        setPaymentSuccess(true);
        return;
      }

      if (typeof orderBody.keyId !== "string" || !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(orderBody.keyId) ||
        typeof orderBody.orderId !== "string" || !/^order_[A-Za-z0-9]{6,64}$/.test(orderBody.orderId) ||
        typeof orderBody.amountMinor !== "number" || !Number.isSafeInteger(orderBody.amountMinor) || orderBody.amountMinor <= 0 ||
        orderBody.currency !== "INR") throw new Error("Payment order was incomplete. Please try again.");
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) throw new Error("Could not load Razorpay checkout. Please try again.");

      let paymentHandled = false;
      let pollTimer: number | undefined;
      let checkingStatus = false;
      const stopPolling = () => {
        if (pollTimer !== undefined) {
          window.clearInterval(pollTimer);
          pollTimer = undefined;
        }
        window.removeEventListener("focus", checkPaid);
        document.removeEventListener("visibilitychange", onVisibility);
      };
      const checkPaid = async () => {
        if (paymentHandled || checkingStatus || !orderBody.registrationId) return;
        checkingStatus = true;
        try {
          const res = await fetch("/api/payments/razorpay/status", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ registrationId: orderBody.registrationId, checkoutDismissed: false }),
            cache: "no-store",
          });
          if (!res.ok) return;
          const result = (await res.json()) as { state?: string };
          if (result.state === "paid" && !paymentHandled) {
            paymentHandled = true;
            stopPolling();
            rzp.close?.();
            setBusy(false);
            setRedirectSeconds(5);
            setPaymentSuccess(true);
          }
        } catch {
          // Ignore transient polling errors while checkout is open
        } finally {
          checkingStatus = false;
        }
      };
      const onVisibility = () => {
        if (document.visibilityState === "visible") void checkPaid();
      };

      const rzp = new window.Razorpay({
        key: orderBody.keyId,
        amount: orderBody.amountMinor,
        currency: orderBody.currency,
        order_id: orderBody.orderId,
        name: "LittleNinjaRox",
        description: orderBody.eventName || event.name,
        prefill: orderBody.prefill,
        theme: { color: "#245941" },
        handler: async (response) => {
          paymentHandled = true;
          stopPolling();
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
            if (!verifyRes.ok || verifyBody?.ok !== true) {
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
            stopPolling();
            setBusy(false);
            if (!paymentHandled) {
              setPaymentCancelled(true);
              if (orderBody.registrationId) {
                void fetch("/api/payments/razorpay/status", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ registrationId: orderBody.registrationId, checkoutDismissed: true }),
                  cache: "no-store",
                }).then((response) => { if (response.ok) router.refresh(); else console.warn("Checkout dismissal status could not be saved"); }).catch(() => console.warn("Checkout dismissal status request failed"));
              }
            }
          },
        },
      });
      setOpen(false);
      if (orderBody.registrationId) {
        pollTimer = window.setInterval(() => void checkPaid(), 10000);
        window.addEventListener("focus", checkPaid);
        document.addEventListener("visibilitychange", onVisibility);
      }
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
      {variant !== "dashboard" ? (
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

      {open && <RegistrationFormDialog
        event={event}
        profiles={children}
        selectedChildIds={selectedChildIds}
        form={regForm}
        phoneTouched={phoneTouched}
        pendingPayment={pendingPayment}
        busy={busy}
        suspended={addChildOpen}
        onClose={() => setOpen(false)}
        onAddChild={() => setAddChildOpen(true)}
        onToggleChild={(id) => setSelectedChildIds((prev) => prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id])}
        onFormChange={setRegForm}
        onPhoneBlur={() => setPhoneTouched(true)}
        onProceed={() => void handleProceed()}
      />}

      {paymentSuccess && <PaymentSuccessDialog eventName={event.name} redirectSeconds={redirectSeconds} />}
      {paymentCancelled && <PaymentCancelledDialog busy={busy} onClose={() => setPaymentCancelled(false)} onEdit={() => {
        setPaymentCancelled(false);
        setOpen(true);
      }} />}

      {open && addChildOpen && <RegistrationAddChildDialog draft={childDraft} setDraft={setChildDraft} saving={savingChild} onClose={() => setAddChildOpen(false)} onSave={() => void handleSaveNewChild()} />}
    </>
  );
}
