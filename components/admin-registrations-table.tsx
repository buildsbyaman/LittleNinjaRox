"use client";

import type { ReactNode } from "react";
import type { AdminRegistration } from "@/lib/admin-data";
import { formatPersonName } from "@/lib/admin-formatting";
import { Check, Info, Pencil, Trash2 } from "lucide-react";

type SortHandler = (column: "newest" | "name" | "bib" | "event" | "category" | "status" | "checkedIn") => void;

export function AdminRegistrationsTable({ items, toggleSort, sortIcon, showEventColumn, busy, onRemoveCheckIn, onCheckIn, onView, onEdit, onDelete }: {
  items: AdminRegistration[];
  toggleSort: (column: Parameters<SortHandler>[0]) => void;
  sortIcon: (column: Parameters<SortHandler>[0]) => ReactNode;
  showEventColumn: boolean;
  busy: boolean;
  onRemoveCheckIn: (item: AdminRegistration) => void;
  onCheckIn: (item: AdminRegistration) => void;
  onView: (item: AdminRegistration) => void;
  onEdit: (item: AdminRegistration) => void;
  onDelete: (item: AdminRegistration) => void;
}) {
  return (
              <div id="panel-registrations" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-registrations">
                {items.length === 0 ? (
                  <article className="registration-empty"><h3>No matching registrations</h3><p>Try adjusting your search or filter.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("name")}>Child {sortIcon("name")}</button></th>
                          {showEventColumn && <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("event")}>Event {sortIcon("event")}</button></th>}
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("category")}>Category {sortIcon("category")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("bib")}>BIB {sortIcon("bib")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("status")}>Status {sortIcon("status")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleSort("checkedIn")}>Check-in {sortIcon("checkedIn")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map(r => (
                          <tr key={r.id}>
                            <td><strong>{formatPersonName(r.childName, "Unnamed child")}</strong></td>
                          {showEventColumn && <td>{r.eventName || "—"}</td>}
                            <td>{r.category || "—"}</td>
                            <td>{r.bibNumber || "Pending"}</td>
                            <td style={{ textTransform: "capitalize" }}>{r.status}</td>
                            <td>
                              <button
                                type="button"
                                disabled={busy}
                                className={`admin-checkin-btn${r.checkedIn ? " is-checked" : ""}`}
                                onClick={() => r.checkedIn ? onRemoveCheckIn(r) : onCheckIn(r)}
                              >
                                {r.checkedIn && <Check size={14} aria-hidden="true" />}
                                {r.checkedIn ? "Checked in" : "Check in"}
                              </button>
                            </td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" className="info-action" aria-label={`View details for ${r.childName}`} title="View all details" onClick={() => onView(r)}><Info size={16} aria-hidden="true" /></button>
                                <button type="button" aria-label={`Edit ${r.childName}`} title="Edit registration" onClick={() => onEdit(r)}><Pencil size={16} aria-hidden="true" /></button>
                                <button type="button" className="delete-action" aria-label={`Delete ${r.childName}`} title="Delete registration" onClick={() => onDelete(r)}><Trash2 size={16} aria-hidden="true" /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
  );
}
