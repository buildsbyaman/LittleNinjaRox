"use client";

import type { AdminEvent } from "@/lib/admin-data";
import type { ManualRegistrationDraft } from "@/lib/admin-drafts";
import { CHILD_GENDERS } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";

export function AdminManualRegistrationEditor({
  events,
  draft,
  onChange,
  busy,
  initialDraft,
  onCancel,
  onSave,
}: {
  events: AdminEvent[];
  draft: ManualRegistrationDraft;
  onChange: (draft: ManualRegistrationDraft) => void;
  busy: boolean;
  initialDraft: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  const update = <K extends keyof ManualRegistrationDraft>(key: K, value: ManualRegistrationDraft[K]) => onChange({ ...draft, [key]: value });

  return (
    <>
      <h2>Add manual event entry</h2>
      <p>Create a standalone entry for any event. Event and child name are required; payment status and extra details are optional. When you record a payment, the event’s registration fee is used as the amount.</p>
      <div className="admin-modal-fields">
        <label className="is-full">Event
          <select required value={draft.eventId} onChange={e => update("eventId", e.target.value)}>
            <option value="">Select an event</option>
            {events.map(event => <option key={event.id} value={event.id}>{event.name}{event.status !== "open" ? ` (${event.status})` : ""}</option>)}
          </select>
        </label>
        <label className="is-full">Child name
          <input required maxLength={100} value={draft.childName} onChange={e => update("childName", e.target.value)} />
        </label>
        <label className="is-full">Payment status (optional)
          <select value={draft.paymentStatus} onChange={e => update("paymentStatus", e.target.value as ManualRegistrationDraft["paymentStatus"])}>
            <option value="none">No payment record</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </label>
        {draft.paymentStatus !== "none" && (
          <label className="is-full">Payment method
            <select value={draft.paymentMethod} onChange={e => update("paymentMethod", e.target.value as ManualRegistrationDraft["paymentMethod"])}>
              <option value="cash">Cash</option>
              <option value="online">Online</option>
            </select>
          </label>
        )}
      </div>
      <details className="manual-entry-optional-details">
        <summary>Add more details (optional)</summary>
        <div className="admin-modal-fields">
          <label>Category<input value={draft.category} onChange={e => update("category", e.target.value)} placeholder="Manual entry" /></label>
          <label>Registration status<select value={draft.status} onChange={e => update("status", e.target.value)}><option value="confirmed">Confirmed</option><option value="pending">Pending</option></select></label>
          <label>BIB number<input value={draft.bibNumber} onChange={e => update("bibNumber", e.target.value)} /></label>
          <label>Heat<input value={draft.heat} onChange={e => update("heat", e.target.value)} /></label>
          <label>Course<input value={draft.course} onChange={e => update("course", e.target.value)} /></label>
          <label>Position<input value={draft.position} onChange={e => update("position", e.target.value)} /></label>
          <label>Birthday<input type="date" value={draft.dob} onChange={e => update("dob", e.target.value)} /></label>
          <label>Gender<select value={draft.gender} onChange={e => update("gender", e.target.value)}><option value="">—</option>{CHILD_GENDERS.map(gender => <option key={gender} value={gender}>{gender}</option>)}</select></label>
          <label>T-shirt size<select value={draft.tshirt} onChange={e => update("tshirt", e.target.value)}><option value="">—</option>{SHIRT_SIZES.map(size => <option key={size} value={size}>{size}</option>)}</select></label>
          <label>School<input value={draft.school} onChange={e => update("school", e.target.value)} /></label>
          <label>Guardian name<input value={draft.guardianName} onChange={e => update("guardianName", e.target.value)} /></label>
          <label>Guardian email<input type="email" value={draft.guardianEmail} onChange={e => update("guardianEmail", e.target.value)} /></label>
          <label>Guardian phone<input value={draft.guardianPhone} onChange={e => update("guardianPhone", e.target.value)} /></label>
          <label>Relationship<input value={draft.relation} onChange={e => update("relation", e.target.value)} /></label>
          <label className="is-full">Medical notes<textarea value={draft.medicalNotes} onChange={e => update("medicalNotes", e.target.value)} /></label>
          <div className="admin-checkbox-row is-full">
            <label><input type="checkbox" checked={draft.checkedIn} onChange={e => update("checkedIn", e.target.checked)} /> Checked in</label>
            <label><input type="checkbox" checked={draft.consentParticipation} onChange={e => update("consentParticipation", e.target.checked)} /> Participation consent</label>
            <label><input type="checkbox" checked={draft.consentMedical} onChange={e => update("consentMedical", e.target.checked)} /> Medical consent</label>
            <label><input type="checkbox" checked={draft.consentPhotos} onChange={e => update("consentPhotos", e.target.checked)} /> Photos consent</label>
          </div>
        </div>
      </details>
      <div className="child-modal-actions">
        <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={onSave} disabled={busy || JSON.stringify(draft) === initialDraft || !draft.eventId || !draft.childName.trim()}>
          {busy ? <span className="child-action-spinner" /> : "Create entry"}
        </button>
      </div>
    </>
  );
}
