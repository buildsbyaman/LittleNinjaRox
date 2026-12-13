"use client";

import type { AdminCertificate } from "@/lib/admin-data";

export function AdminCertificateEditor({ item, certDraft, onChange, busy, initialDraft, onCancel, onSave }: {
  item: AdminCertificate;
  certDraft: { status: string; certificateNumber: string };
  onChange: (draft: { status: string; certificateNumber: string }) => void;
  busy: boolean;
  initialDraft: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
              <>
                <h2>Edit certificate</h2>
                <p>Update certificate status or number for {item.childName}.</p>
                <div className="admin-modal-fields">
                  <label>Status
                    <select value={certDraft.status} onChange={e => onChange({ ...certDraft, status: e.target.value })}>
                      <option value="pending">pending</option>
                      <option value="issued">issued</option>
                      <option value="revoked">revoked</option>
                    </select>
                  </label>
                  <label>Certificate number<input value={certDraft.certificateNumber} onChange={e => onChange({ ...certDraft, certificateNumber: e.target.value })} /></label>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => onCancel()} disabled={busy}>Cancel</button>
                  <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={onSave} disabled={busy || JSON.stringify(certDraft) === initialDraft}>{busy ? <span className="child-action-spinner" /> : "Save changes"}</button>
                </div>
              </>
  );
}
