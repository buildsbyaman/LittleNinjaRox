"use client";

import type { ReactNode } from "react";
import type { AdminEvent } from "@/lib/admin-data";
import { displayAdminDate } from "@/lib/admin-formatting";
import { Pencil, Star, Trash2 } from "lucide-react";
import { EventLocation } from "./event-location";

type SortHandler = (column: "newest" | "name" | "dates" | "venue" | "status" | "certificates") => void;

export function AdminEventsTable({ items, toggleEventSort, eventSortIcon, onEdit, onDelete, onFeature }: {
  items: AdminEvent[];
  toggleEventSort: (column: Parameters<SortHandler>[0]) => void;
  eventSortIcon: (column: Parameters<SortHandler>[0]) => ReactNode;
  onEdit: (item: AdminEvent) => void;
  onDelete: (item: AdminEvent) => void;
  onFeature: (item: AdminEvent) => void;
}) {
  return (
              <div id="panel-events" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-events">
                {items.length === 0 ? (
                  <article className="event-empty"><h3>No matching events</h3><p>Create a new event or adjust your filters.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("name")}>Event {eventSortIcon("name")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("dates")}>Dates {eventSortIcon("dates")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("venue")}>Venue {eventSortIcon("venue")}</button></th>
                          <th>Fee</th>
                          <th>Home hero</th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("status")}>Status {eventSortIcon("status")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleEventSort("certificates")}>Certificates {eventSortIcon("certificates")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map(ev => (
                          <tr key={ev.id}>
                            <td><strong>{ev.name || "Untitled event"}</strong></td>
                            <td>{displayAdminDate(ev.startsAt)}{ev.endsAt && ev.endsAt !== ev.startsAt ? ` – ${displayAdminDate(ev.endsAt)}` : ""}</td>
                            <td><EventLocation venue={ev.venue} googleMapsUrl={ev.googleMapsUrl} className="admin-event-location" /></td>
                            <td>₹{ev.fee.toLocaleString("en-IN")}</td>
                            <td><button type="button" className={`admin-feature-toggle${ev.featured ? " is-featured" : ""}`} aria-pressed={ev.featured} onClick={() => onFeature(ev)}><Star size={15} fill={ev.featured ? "currentColor" : "none"} aria-hidden="true" />{ev.featured ? "Featured" : "Feature"}</button></td>
                            <td style={{ textTransform: "capitalize" }}>{ev.status}</td>
                            <td>{ev.certificateEnabled ? "Enabled" : "Disabled"}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" aria-label={`Edit ${ev.name}`} title="Edit event" onClick={() => onEdit(ev)}><Pencil size={16} aria-hidden="true" /></button>
                                <button type="button" className="delete-action" aria-label={`Delete ${ev.name}`} title="Delete event" onClick={() => onDelete(ev)}><Trash2 size={16} aria-hidden="true" /></button>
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
