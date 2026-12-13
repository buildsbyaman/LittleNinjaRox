"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CreditCard, LoaderCircle } from "lucide-react";
import { loadRazorpayScript } from "@/lib/razorpay-checkout";
import { notify } from "./action-toast";
import styles from "./retry-payment-button.module.css";

export function RetryPaymentButton({ registrationId }: { registrationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState<"checking" | "closed" | "error" | null>(null);

  async function retry() {
    if (busy) return;
    setDismissed(null);
    setBusy(true);
    try {
      const response = await fetch("/api/payments/razorpay/retry", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ registrationId }), cache: "no-store" });
      const order = await response.json() as { keyId?: string; orderId?: string; amountMinor?: number; currency?: string; eventName?: string; prefill?: { name?: string; email?: string; contact?: string }; error?: string };
      if (!response.ok) { router.refresh(); throw new Error(order.error || "Could not retry payment."); }
      if (!order.keyId || !order.orderId || !Number.isSafeInteger(order.amountMinor) || !await loadRazorpayScript() || !window.Razorpay) throw new Error("Could not open checkout. Please try again.");

      let paymentHandled = false;
      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amountMinor!,
        currency: order.currency ?? "INR",
        name: "LittleNinjaRox",
        description: order.eventName ?? "Event registration",
        prefill: order.prefill,
        theme: { color: "#245941" },
        handler: async payment => {
          paymentHandled = true;
          try {
            const verified = await fetch("/api/payments/razorpay/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payment) });
            const result = await verified.json() as { ok?: boolean; error?: string };
            if (!verified.ok || !result.ok) throw new Error(result.error || "Payment is still being verified. Refresh its status shortly.");
            notify("Payment confirmed. Your registration is ready.");
          } catch (error) {
            notify(error instanceof Error ? error.message : "Could not verify payment. Refresh its status shortly.", "error");
          } finally {
            setBusy(false);
            router.refresh();
          }
        },
        modal: { ondismiss: () => {
          if (paymentHandled) return;
          setBusy(false);
          setDismissed("checking");
          void fetch("/api/payments/razorpay/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ registrationId, checkoutDismissed: true }), cache: "no-store" })
            .then(async response => {
              const result = await response.json() as { state?: string };
              if (!response.ok) { setDismissed("error"); return; }
              if (result.state === "paid") {
                setDismissed(null);
                notify("Payment confirmed. Your registration is ready.");
              } else if (result.state === "pending") {
                setDismissed(null);
                notify("Payment is still processing. Refresh its status before trying again.");
              } else if (["checkout_closed", "no_payment", "failed"].includes(result.state ?? "")) {
                setDismissed("closed");
              } else {
                setDismissed("error");
              }
              router.refresh();
            }).catch(() => setDismissed("error"));
        } },
      });
      checkout.open();
    } catch (error) {
      setBusy(false);
      notify(error instanceof Error ? error.message : "Could not retry payment.", "error");
    }
  }

  return <>
    <button type="button" className={styles.button} onClick={() => void retry()} disabled={busy} aria-busy={busy} aria-label={busy ? "Opening payment checkout" : "Retry payment"}>{busy ? <LoaderCircle size={17} aria-hidden="true" className={styles.spinner} /> : <CreditCard size={17} aria-hidden="true" />}Retry payment</button>
    {dismissed && createPortal(<div className="child-modal-backdrop"><section className="child-modal" role="dialog" aria-modal="true" aria-labelledby="retry-payment-dismissed-title" aria-describedby="retry-payment-dismissed-description">
      <h2 id="retry-payment-dismissed-title">{dismissed === "checking" ? "Checking payment status" : dismissed === "error" ? "Status check unavailable" : "Checkout closed"}</h2>
      <p id="retry-payment-dismissed-description">{dismissed === "checking" ? "Checking with Razorpay before updating your registration…" : dismissed === "error" ? "Checkout closed, but we could not confirm the latest payment status. Refresh it before trying again, especially if money was deducted." : "No new payment was confirmed. Your registration is still incomplete. You can retry whenever you’re ready."}</p>
      {dismissed !== "checking" && <div className="child-modal-actions"><button type="button" className="primary" onClick={() => setDismissed(null)}>Got it</button></div>}
    </section></div>, document.body)}
  </>;
}
