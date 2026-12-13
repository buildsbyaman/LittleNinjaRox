"use client";

import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

export function PaymentSuccessDialog({ eventName, redirectSeconds }: { eventName: string; redirectSeconds: number }) {
  const router = useRouter();
  return createPortal(
    <div className="child-modal-backdrop">
      <section className="child-modal" role="dialog" aria-modal="true" aria-labelledby="payment-success-title">
        <h2 id="payment-success-title">Payment successful</h2>
        <p>Your registration for {eventName} is confirmed. You will find the details in your dashboard.</p>
        <p style={{ marginTop: -8, fontSize: 14, color: "#545c58" }}>Redirecting to your registrations in {redirectSeconds}s…</p>
        <div className="child-modal-actions">
          <button type="button" className="primary" onClick={() => router.push("/dashboard")}>Go to registrations</button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

export function PaymentCancelledDialog({ busy, onClose, onEdit }: { busy: boolean; onClose: () => void; onEdit: () => void }) {
  const router = useRouter();
  return createPortal(
    <div className="child-modal-backdrop" onMouseDown={(e) => {
      if (e.target === e.currentTarget && !busy) onClose();
    }}>
      <section className="child-modal" role="dialog" aria-modal="true" aria-labelledby="payment-cancelled-title">
        <h2 id="payment-cancelled-title">Check payment status</h2>
        <p>Checkout ended. Your payment status may still be pending. Check your registrations before trying again to avoid a duplicate payment.</p>
        <div className="child-modal-actions">
          <button type="button" disabled={busy} onClick={onEdit}>Edit details</button>
          <button type="button" className={`primary${busy ? " is-busy" : ""}`} disabled={busy} onClick={() => {
            onClose();
            router.push("/dashboard");
          }}>{busy ? <span className="child-action-spinner" /> : "Check registrations"}</button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
