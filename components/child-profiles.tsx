"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, Trash2, X } from "lucide-react";
import { plainShirtSize, SHIRT_SIZES } from "@/lib/shirt-sizes";
import { notify } from "@/components/action-toast";
import { withMinimumRequestTime } from "@/lib/minimum-request-time";
import { CHILD_GENDERS, normalizedChildGender } from "@/lib/child-gender";

export type ChildProfile = { id: string; name: string; dateOfBirth: string; gender: string; school: string; shirtSize: string };
type Editor = { mode: "edit" | "delete"; child: ChildProfile } | null;

function birthday(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export function ChildProfiles({ children, onChildrenChange, onProfileChange }: { children: ChildProfile[]; onChildrenChange: (children: ChildProfile[]) => void; onProfileChange: (child: ChildProfile) => void }) {
  const [editor, setEditor] = useState<Editor>(null);
  const [draft, setDraft] = useState<ChildProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const hasChanges = editor?.mode === "edit" && draft !== null && (
    draft.name.trim() !== editor.child.name.trim() ||
    draft.dateOfBirth !== editor.child.dateOfBirth.slice(0, 10) ||
    draft.school.trim() !== editor.child.school.trim() ||
    draft.gender !== normalizedChildGender(editor.child.gender) ||
    draft.shirtSize !== plainShirtSize(editor.child.shirtSize)
  );

  useEffect(() => {
    if (!editor) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) setEditor(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editor, busy]);

  function open(mode: "edit" | "delete", child: ChildProfile) {
    setDraft({ ...child, gender: normalizedChildGender(child.gender), shirtSize: plainShirtSize(child.shirtSize), dateOfBirth: child.dateOfBirth.slice(0, 10) });
    setEditor({ mode, child });
  }

  async function submit() {
    if (!editor || !draft || busy) return;
    if (editor.mode === "edit" && !hasChanges) return;
    if (editor.mode === "edit") {
      if (!draft.name.trim()) { notify("Enter the child's full name.", "error"); return; }
      if (!draft.dateOfBirth) { notify("Choose the child's birthday.", "error"); return; }
      const birthday = new Date(`${draft.dateOfBirth}T00:00:00.000Z`);
      if (Number.isNaN(birthday.getTime()) || birthday.toISOString().slice(0, 10) !== draft.dateOfBirth || birthday > new Date()) { notify("Choose a valid birthday that isn't in the future.", "error"); return; }
      if (!CHILD_GENDERS.includes(draft.gender as typeof CHILD_GENDERS[number])) { notify("Choose Male or Female.", "error"); return; }
      if (!draft.shirtSize) { notify("Choose a T-shirt size.", "error"); return; }
      if (!SHIRT_SIZES.includes(draft.shirtSize as typeof SHIRT_SIZES[number])) { notify("Choose a T-shirt size from the list.", "error"); return; }
    }
    const operation = editor;
    setBusy(true);
    try {
      const save = () => fetch(`/api/children/${encodeURIComponent(operation.child.id)}`, {
        method: operation.mode === "edit" ? "PATCH" : "DELETE",
        headers: { "content-type": "application/json" },
        body: operation.mode === "edit" ? JSON.stringify(draft) : undefined,
      });
      const result = await withMinimumRequestTime(async () => {
        let response = await save();
        if (response.status === 401) {
          const refreshed = await fetch("/api/auth/me", { cache: "no-store" });
          if (refreshed.ok && (await refreshed.json()).user) response = await save();
        }
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Could not save changes. Please try again.");
        return payload;
      });
      if (operation.mode === "edit") {
        onChildrenChange(children.map(child => child.id === result.child.id ? result.child : child));
        onProfileChange(result.child);
      } else {
        onChildrenChange(children.filter(child => child.id !== operation.child.id));
      }
      setEditor(null);
      notify(operation.mode === "delete" ? "Child profile deleted. Event registrations are still available." : "Child profile updated.");
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not save changes.", "error");
    }
    finally { setBusy(false); }
  }

  return <>
    <div id="panel-children" className="dashboard-panel children-grid" role="tabpanel" aria-labelledby="tab-children" aria-busy={busy}>
      {children.length ? children.map(child => <article key={child.id} className="child-profile-card">
        <div className="child-profile-heading"><div><h3>{child.name}</h3><p className="child-birthday">Born {birthday(child.dateOfBirth)}</p></div><div className="child-card-actions"><button type="button" disabled={busy} aria-label={`Edit ${child.name}`} title={`Edit ${child.name}`} onClick={() => open("edit", child)}><Pencil size={17} aria-hidden="true"/></button><button type="button" disabled={busy} className="delete-action" aria-label={`Delete ${child.name}`} title={`Delete ${child.name}`} onClick={() => open("delete", child)}><Trash2 size={17} aria-hidden="true"/></button></div></div>
        <details name="child-details"><summary>Show profile details</summary><dl className="parent-fields"><div><dt>School</dt><dd>{child.school || "—"}</dd></div><div><dt>Gender</dt><dd>{normalizedChildGender(child.gender) || "—"}</dd></div><div><dt>T-shirt size</dt><dd>{plainShirtSize(child.shirtSize) || "—"}</dd></div></dl></details>
      </article>) : <article><h3>No child profiles yet</h3><p>Child profiles will appear here when they’re added to your account.</p></article>}
    </div>
    {editor && draft && createPortal(<div className="child-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setEditor(null); }}>
      <section className="child-modal" role="dialog" aria-modal="true" aria-labelledby="child-modal-title" aria-describedby="child-modal-description">
        <h2 id="child-modal-title">{editor.mode === "edit" ? `Edit ${editor.child.name}` : `Delete ${editor.child.name}?`}</h2>
        <p id="child-modal-description">{editor.mode === "edit" ? "Update the details shown in your parent portal." : "This removes the child profile from your account. Existing event registrations and their child details will remain available."}</p>
        {editor.mode === "edit" && <div className="child-modal-fields">
          <label>Full name<input autoFocus required value={draft.name} maxLength={100} onChange={event => setDraft({ ...draft, name: event.target.value })}/></label>
          <label>Birthday<input required type="date" value={draft.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={event => setDraft({ ...draft, dateOfBirth: event.target.value })}/></label>
          <label>School<input value={draft.school} maxLength={150} onChange={event => setDraft({ ...draft, school: event.target.value })}/></label>
          <fieldset className="child-choice-field child-gender-field"><legend>Gender</legend><div className="child-choice-options">{CHILD_GENDERS.map(gender => <label key={gender} className="child-choice-option"><input type="radio" name="child-gender" value={gender} checked={draft.gender === gender} onChange={() => setDraft({ ...draft, gender })}/><span>{gender}</span></label>)}</div></fieldset>
          <fieldset className="child-size-field"><legend>T-shirt size</legend><div className="child-size-options">{SHIRT_SIZES.map(size => <label key={size} className="child-size-option"><input type="radio" name="child-shirt-size" value={size} checked={draft.shirtSize === size} onChange={() => setDraft({ ...draft, shirtSize: size })}/><span>{size}</span></label>)}</div></fieldset>
        </div>}
        <div className="child-modal-actions"><button type="button" onClick={() => setEditor(null)} disabled={busy}>Cancel</button><button type="button" className={`${editor.mode === "delete" ? "danger" : "primary"}${busy ? " is-busy" : ""}`} onClick={submit} disabled={busy || (editor.mode === "edit" && !hasChanges)} aria-busy={busy} aria-label={busy ? editor.mode === "delete" ? "Deleting child profile" : "Saving changes" : undefined}>{busy ? <span className="child-action-spinner" aria-hidden="true"/> : editor.mode === "delete" ? "Delete child" : "Save changes"}</button></div>
      </section>
    </div>, document.body)}
  </>;
}
