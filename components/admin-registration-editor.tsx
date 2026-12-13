"use client";

import type { AdminRegistration } from "@/lib/admin-data";
import type { RegistrationDraft } from "@/lib/admin-drafts";
import { CHILD_GENDERS } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";

export function AdminRegistrationEditor({ item, regDraft, onChange, busy, initialDraft, onCancel, onSave }: {
  item: AdminRegistration;
  regDraft: RegistrationDraft;
  onChange: (draft: RegistrationDraft) => void;
  busy: boolean;
  initialDraft: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
              <>
                <h2>Edit registration</h2>
                <p>Update race, child, guardian, or payment details for {item.childName}.</p>
                <div className="admin-modal-fields">
                  <label>Child name<input value={regDraft.childName} onChange={e => onChange({ ...regDraft, childName: e.target.value })} /></label>
                  <label>Category<input value={regDraft.category} onChange={e => onChange({ ...regDraft, category: e.target.value })} /></label>
                  <label>Status
                    <select value={regDraft.status} onChange={e => onChange({ ...regDraft, status: e.target.value })}>
                      <option value="confirmed">confirmed</option>
                      <option value="pending">pending</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </label>
                  <label>BIB number<input value={regDraft.bibNumber} onChange={e => onChange({ ...regDraft, bibNumber: e.target.value })} /></label>
                  <label>Heat<input value={regDraft.heat} onChange={e => onChange({ ...regDraft, heat: e.target.value })} /></label>
                  <label>Course<input value={regDraft.course} onChange={e => onChange({ ...regDraft, course: e.target.value })} /></label>
                  <label>Position<input value={regDraft.position} onChange={e => onChange({ ...regDraft, position: e.target.value })} /></label>
                  <label>Birthday<input type="date" value={regDraft.dob} onChange={e => onChange({ ...regDraft, dob: e.target.value })} /></label>
                  <label>Gender
                    <select value={regDraft.gender} onChange={e => onChange({ ...regDraft, gender: e.target.value })}>
                      <option value="">—</option>
                      {CHILD_GENDERS.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </label>
                  <label>T-shirt size
                    <select value={regDraft.tshirt} onChange={e => onChange({ ...regDraft, tshirt: e.target.value })}>
                      <option value="">—</option>
                      {SHIRT_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                  <label>School<input value={regDraft.school} onChange={e => onChange({ ...regDraft, school: e.target.value })} /></label>
                  <label>Guardian name<input value={regDraft.guardianName} onChange={e => onChange({ ...regDraft, guardianName: e.target.value })} /></label>
                  <label>Guardian email<input type="email" value={regDraft.guardianEmail} onChange={e => onChange({ ...regDraft, guardianEmail: e.target.value })} /></label>
                  <label>Guardian phone<input value={regDraft.guardianPhone} onChange={e => onChange({ ...regDraft, guardianPhone: e.target.value })} /></label>
                  <label>Relationship<input value={regDraft.relation} onChange={e => onChange({ ...regDraft, relation: e.target.value })} /></label>
                  {item.payment && !item.payment.attemptId && (
                    <>
                      <label>Payment status<input value={regDraft.paymentStatus} onChange={e => onChange({ ...regDraft, paymentStatus: e.target.value })} /></label>
                      <label>Amount (₹)<input type="number" min="0" step="1" value={regDraft.paymentAmount} onChange={e => onChange({ ...regDraft, paymentAmount: e.target.value })} /></label>
                    </>
                  )}
                  <label className="is-full">Medical notes<textarea value={regDraft.medicalNotes} onChange={e => onChange({ ...regDraft, medicalNotes: e.target.value })} /></label>
                  <div className="admin-checkbox-row">
                    <label><input type="checkbox" checked={regDraft.checkedIn} onChange={e => onChange({ ...regDraft, checkedIn: e.target.checked })} /> Checked in</label>
                    <label><input type="checkbox" checked={regDraft.consentParticipation} onChange={e => onChange({ ...regDraft, consentParticipation: e.target.checked })} /> Participation consent</label>
                    <label><input type="checkbox" checked={regDraft.consentMedical} onChange={e => onChange({ ...regDraft, consentMedical: e.target.checked })} /> Medical consent</label>
                    <label><input type="checkbox" checked={regDraft.consentPhotos} onChange={e => onChange({ ...regDraft, consentPhotos: e.target.checked })} /> Photos consent</label>
                  </div>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => onCancel()} disabled={busy}>Cancel</button>
                  <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={onSave} disabled={busy || JSON.stringify(regDraft) === initialDraft}>{busy ? <span className="child-action-spinner" /> : "Save changes"}</button>
                </div>
              </>
  );
}
