import type { AdminChild, AdminEvent, AdminRegistration } from "@/lib/admin-data";

type ConfirmAction =
  | { kind: "delete-registration"; item: AdminRegistration }
  | { kind: "remove-checkin"; item: AdminRegistration }
  | { kind: "delete-event"; item: AdminEvent }
  | { kind: "delete-child"; item: AdminChild };

export function AdminConfirmAction({ action, busy, onCancel, onConfirm }: {
  action: ConfirmAction;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const title = action.kind === "delete-registration" ? `Cancel registration for ${action.item.childName}?`
    : action.kind === "remove-checkin" ? `Remove check-in for ${action.item.childName}?`
    : action.kind === "delete-event" ? `Archive ${action.item.name}?` : `Delete ${action.item.name}?`;
  const description = action.kind === "delete-registration" ? "This cancels the registration while retaining payment and certificate history. It does not issue a refund."
    : action.kind === "remove-checkin" ? "This marks the participant as not checked in."
    : action.kind === "delete-event" ? "This archives the event while preserving its registration and payment records."
    : "This removes the child profile while preserving snapshots on existing registrations.";
  const label = action.kind === "remove-checkin" ? "Remove check-in" : action.kind === "delete-registration" ? "Cancel registration" : action.kind === "delete-event" ? "Archive event" : "Delete";
  return <>
    <h2>{title}</h2>
    <p>{description}</p>
    <div className="child-modal-actions">
      <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      <button type="button" className={`danger${busy ? " is-busy" : ""}`} onClick={onConfirm} disabled={busy}>{busy ? <span className="child-action-spinner" /> : label}</button>
    </div>
  </>;
}
