"use client";

import type { Dispatch, SetStateAction } from "react";
import { createPortal } from "react-dom";
import { CHILD_GENDERS } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";
import { useDialogFocus } from "./use-dialog-focus";

export type ChildDraft = { name: string; dateOfBirth: string; school: string; gender: string; shirtSize: string };

export function RegistrationAddChildDialog({ draft, setDraft, saving, onClose, onSave }: {
  draft: ChildDraft;
  setDraft: Dispatch<SetStateAction<ChildDraft>>;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  const dialogRef = useDialogFocus(true, !saving, onClose);
  return createPortal(
    <div className="child-modal-backdrop" style={{ zIndex: 1010 }} onMouseDown={e => {
      if (e.target === e.currentTarget && !saving) onClose();
    }}>
      <section ref={dialogRef} tabIndex={-1} className="child-modal" role="dialog" aria-modal="true" aria-labelledby="add-child-modal-title">
        <h2 id="add-child-modal-title">Add new child</h2>
        <p>Save a child profile to select them for this event.</p>
        <div className="admin-modal-fields">
          <label className="is-full">Child full name<input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
          <label>Birthday<input type="date" max={new Date().toISOString().slice(0, 10)} value={draft.dateOfBirth} onChange={e => setDraft({ ...draft, dateOfBirth: e.target.value })} /></label>
          <label>School<input value={draft.school} onChange={e => setDraft({ ...draft, school: e.target.value })} /></label>
          <label>Gender<select value={draft.gender} onChange={e => setDraft({ ...draft, gender: e.target.value })}>{CHILD_GENDERS.map(g => <option key={g} value={g}>{g}</option>)}</select></label>
          <label>T-shirt size<select value={draft.shirtSize} onChange={e => setDraft({ ...draft, shirtSize: e.target.value })}>{SHIRT_SIZES.map(s => <option key={s} value={s}>{s}</option>)}</select></label>
        </div>
        <div className="child-modal-actions">
          <button type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className={`primary${saving ? " is-busy" : ""}`} onClick={onSave} disabled={saving || !draft.name.trim() || !draft.dateOfBirth}>
            {saving ? <span className="child-action-spinner" /> : "Save child"}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
