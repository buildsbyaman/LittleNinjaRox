"use client";

import type { AdminEvent } from "@/lib/admin-data";
import type { EventDraft } from "@/lib/admin-drafts";
import { parseEventFeeMinor } from "@/lib/event-fee";
import { Plus, Trash2 } from "lucide-react";
import styles from "./admin-event-editor.module.css";

export function AdminEventEditor({ item, eventDraft, onChange, busy, initialDraft, onCancel, onSave }: {
  item: AdminEvent | null;
  eventDraft: EventDraft;
  onChange: (draft: EventDraft) => void;
  busy: boolean;
  initialDraft: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  const feeIsValid = parseEventFeeMinor(eventDraft.fee) !== null;

  return (
              <>
                <h2>{item ? `Edit ${item.name}` : "Create event"}</h2>
                <p>Configure event details, visibility status, registration window, and certificate policy.</p>
                <div className="admin-modal-fields">
                  <label>Event name<input value={eventDraft.name} onChange={e => onChange({ ...eventDraft, name: e.target.value })} /></label>
                  <label>Status
                    <select value={eventDraft.status} onChange={e => onChange({ ...eventDraft, status: e.target.value })}>
                      <option value="draft">draft</option>
                      <option value="open">open</option>
                      <option value="closed">closed</option>
                      <option value="completed">completed</option>
                      <option value="archived">archived</option>
                    </select>
                  </label>
                  <label>Venue<input required value={eventDraft.venue} onChange={e => onChange({ ...eventDraft, venue: e.target.value })} /></label>
                  <label>Google Maps link<input required type="url" inputMode="url" placeholder="https://maps.app.goo.gl/..." value={eventDraft.googleMapsUrl} onChange={e => onChange({ ...eventDraft, googleMapsUrl: e.target.value })} /></label>
                  <label>Registration fee (₹)<input required type="number" min="0" step="0.01" aria-invalid={eventDraft.fee !== "" && !feeIsValid} placeholder="₹0 or at least ₹1.00" value={eventDraft.fee} onChange={e => onChange({ ...eventDraft, fee: e.target.value })} /><small className={eventDraft.fee !== "" && !feeIsValid ? styles.feeError : styles.feeHint}>Enter ₹0 for free, or a fee from ₹1.00 upwards.</small></label>
                  <label>Starts at<input type="date" value={eventDraft.startsAt} onChange={e => onChange({ ...eventDraft, startsAt: e.target.value })} /></label>
                  <label>Ends at<input type="date" min={eventDraft.startsAt || undefined} value={eventDraft.endsAt} onChange={e => onChange({ ...eventDraft, endsAt: e.target.value })} /></label>
                  <label>Registration opens<input type="date" max={eventDraft.startsAt || undefined} value={eventDraft.registrationOpensAt} onChange={e => onChange({ ...eventDraft, registrationOpensAt: e.target.value })} /></label>
                  <label>Registration closes<input type="date" min={eventDraft.registrationOpensAt || undefined} max={eventDraft.startsAt || undefined} value={eventDraft.registrationClosesAt} onChange={e => onChange({ ...eventDraft, registrationClosesAt: e.target.value })} /></label>
                  <label className="is-full">Certificates visible from<input type="date" min={eventDraft.startsAt || undefined} value={eventDraft.certificateVisibleFrom} onChange={e => onChange({ ...eventDraft, certificateVisibleFrom: e.target.value })} /></label>
                  <label className="is-full">Description<textarea value={eventDraft.description} onChange={e => onChange({ ...eventDraft, description: e.target.value })} /></label>
                  <div className={`is-full ${styles.builder}`}>
                    <div className={styles.header}>
                      <span>Categories &amp; conditions (auto-assigned by backend)</span>
                      <button
                        type="button"
                        className={styles.add}
                        onClick={() =>
                          onChange({
                            ...eventDraft,
                            categories: [
                              ...(Array.isArray(eventDraft.categories) ? eventDraft.categories : []),
                              { name: "", minAge: "", maxAge: "", gender: "Any" },
                            ],
                          })
                        }
                      >
                        <Plus size={14} aria-hidden="true" /> Add category
                      </button>
                    </div>
                    {(Array.isArray(eventDraft.categories) ? eventDraft.categories : []).map(
                      (cat: { name: string; minAge: string | number; maxAge: string | number; gender: string }, idx: number) => (
                        <div className={styles.row} key={idx}>
                          <input
                            aria-label="Category name"
                            placeholder="Category name"
                            value={cat.name}
                            onChange={e => {
                              const next = [...eventDraft.categories];
                              next[idx] = { ...next[idx], name: e.target.value };
                              onChange({ ...eventDraft, categories: next });
                            }}
                          />
                          <input
                            aria-label="Minimum age"
                            type="number"
                            min="0"
                            placeholder="Min age"
                            value={cat.minAge}
                            onChange={e => {
                              const next = [...eventDraft.categories];
                              next[idx] = { ...next[idx], minAge: e.target.value };
                              onChange({ ...eventDraft, categories: next });
                            }}
                          />
                          <input
                            aria-label="Maximum age"
                            type="number"
                            min="0"
                            placeholder="Max age"
                            value={cat.maxAge}
                            onChange={e => {
                              const next = [...eventDraft.categories];
                              next[idx] = { ...next[idx], maxAge: e.target.value };
                              onChange({ ...eventDraft, categories: next });
                            }}
                          />
                          <select
                            aria-label="Gender condition"
                            value={cat.gender}
                            onChange={e => {
                              const next = [...eventDraft.categories];
                              next[idx] = { ...next[idx], gender: e.target.value };
                              onChange({ ...eventDraft, categories: next });
                            }}
                          >
                            <option value="Any">Any gender</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                          </select>
                          <button
                            type="button"
                            className={styles.remove}
                            aria-label="Remove category"
                            onClick={() => {
                              const next = eventDraft.categories.filter((_: unknown, i: number) => i !== idx);
                              onChange({ ...eventDraft, categories: next });
                            }}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      ),
                    )}
                  </div>
                  <div className="admin-checkbox-row">
                    <label><input type="checkbox" checked={eventDraft.certificateEnabled} onChange={e => onChange({ ...eventDraft, certificateEnabled: e.target.checked })} /> Enable certificates for this event</label>
                  </div>
                </div>
                <div className="child-modal-actions">
                  <button type="button" onClick={() => onCancel()} disabled={busy}>Cancel</button>
                  <button
                    type="button"
                    className={`primary${busy ? " is-busy" : ""}`}
                    onClick={onSave}
                    disabled={
                      busy ||
                      (Boolean(item) && JSON.stringify(eventDraft) === initialDraft) ||
                      !String(eventDraft.name ?? "").trim() ||
                      !String(eventDraft.venue ?? "").trim() ||
                      !String(eventDraft.googleMapsUrl ?? "").trim() ||
                      !feeIsValid ||
                      !eventDraft.startsAt ||
                      !eventDraft.endsAt ||
                      !eventDraft.registrationOpensAt ||
                      !eventDraft.registrationClosesAt ||
                      (Boolean(eventDraft.certificateEnabled) && !eventDraft.certificateVisibleFrom)
                    }
                  >
                    {busy ? <span className="child-action-spinner" /> : item ? "Save event" : "Create event"}
                  </button>
                </div>
              </>
  );
}
