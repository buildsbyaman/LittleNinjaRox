"use client";


export function AdminUserEditor({ userDraft, onChange, busy, initialDraft, onCancel, onSave }: {
  userDraft: { name: string; email: string };
  onChange: (draft: { name: string; email: string }) => void;
  busy: boolean;
  initialDraft: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
              <>
                <h2>Edit user</h2>
                <p>Update user display name or email.</p>
                <div className="admin-modal-fields">
                  <label>Name<input value={userDraft.name} onChange={e => onChange({ ...userDraft, name: e.target.value })} /></label>
                  <label>Email<input type="email" value={userDraft.email} onChange={e => onChange({ ...userDraft, email: e.target.value })} /></label>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => onCancel()} disabled={busy}>Cancel</button>
                  <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={onSave} disabled={busy || JSON.stringify(userDraft) === initialDraft}>{busy ? <span className="child-action-spinner" /> : "Save changes"}</button>
                </div>
              </>
  );
}
