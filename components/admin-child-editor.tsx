import type { Dispatch, SetStateAction } from "react";
import { CHILD_GENDERS } from "@/lib/child-gender";
import { SHIRT_SIZES } from "@/lib/shirt-sizes";
import type { ChildDraft } from "@/lib/admin-drafts";

export function AdminChildEditor({ name, draft, setDraft, busy, unchanged, onCancel, onSave }: {
  name: string;
  draft: ChildDraft;
  setDraft: Dispatch<SetStateAction<ChildDraft>>;
  busy: boolean;
  unchanged: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  return <>
    <h2>Edit {name}</h2>
    <p>Changes also sync to linked registration snapshots.</p>
    <div className="child-modal-fields">
      <label>Full name<input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
      <label>Birthday<input type="date" value={draft.dateOfBirth} onChange={e => setDraft({ ...draft, dateOfBirth: e.target.value })} /></label>
      <label>School<input value={draft.school} onChange={e => setDraft({ ...draft, school: e.target.value })} /></label>
      <fieldset className="child-choice-field child-gender-field"><legend>Gender</legend><div className="child-choice-options">{CHILD_GENDERS.map(g => <label key={g} className="child-choice-option"><input type="radio" name="admin-child-gender" value={g} checked={draft.gender === g} onChange={() => setDraft({ ...draft, gender: g })} /><span>{g}</span></label>)}</div></fieldset>
      <fieldset className="child-size-field"><legend>T-shirt size</legend><div className="child-size-options">{SHIRT_SIZES.map(s => <label key={s} className="child-size-option"><input type="radio" name="admin-child-size" value={s} checked={draft.shirtSize === s} onChange={() => setDraft({ ...draft, shirtSize: s })} /><span>{s}</span></label>)}</div></fieldset>
    </div>
    <div className="child-modal-actions">
      <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      <button type="button" className={`primary${busy ? " is-busy" : ""}`} onClick={onSave} disabled={busy || unchanged}>{busy ? <span className="child-action-spinner" /> : "Save changes"}</button>
    </div>
  </>;
}
