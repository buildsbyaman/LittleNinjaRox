"use client";

import type { ReactNode } from "react";
import type { AdminCertificate } from "@/lib/admin-data";
import { formatPersonName } from "@/lib/admin-formatting";
import { Download, Pencil, ScanEye } from "lucide-react";

type SortHandler = (column: "newest" | "name" | "event" | "category" | "status" | "number") => void;

export function AdminCertificatesTable({ items, toggleCertSort, certSortIcon, busy, onOpenPdf, onEdit }: {
  items: AdminCertificate[];
  toggleCertSort: (column: Parameters<SortHandler>[0]) => void;
  certSortIcon: (column: Parameters<SortHandler>[0]) => ReactNode;
  busy: boolean;
  onOpenPdf: (item: AdminCertificate, action: "view" | "download") => void;
  onEdit: (item: AdminCertificate) => void;
}) {
  return (
              <div id="panel-certificates" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-certificates">
                {items.length === 0 ? (
                  <article className="certificate-empty"><h3>No matching certificates</h3><p>Try adjusting your search or filter.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("name")}>Participant {certSortIcon("name")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("event")}>Event {certSortIcon("event")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("category")}>Category {certSortIcon("category")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("status")}>Status {certSortIcon("status")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleCertSort("number")}>Certificate # {certSortIcon("number")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map(cert => (
                          <tr key={cert.id}>
                            <td><strong>{formatPersonName(cert.childName, "Participant")}</strong></td>
                            <td>{cert.eventName || "—"}</td>
                            <td>{cert.category || "—"}</td>
                            <td style={{ textTransform: "capitalize" }}>{cert.status}</td>
                            <td>{cert.certificateNumber || "—"}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                {cert.details && (
                                  <>
                                    <button type="button" className="view-action" disabled={busy} aria-label={`View certificate for ${cert.childName}`} title="View certificate" onClick={() => onOpenPdf(cert, "view")}><ScanEye size={16} aria-hidden="true" /></button>
                                    <button type="button" className="download-action" disabled={busy} aria-label={`Download certificate for ${cert.childName}`} title="Download certificate" onClick={() => onOpenPdf(cert, "download")}><Download size={16} aria-hidden="true" /></button>
                                  </>
                                )}
                                <button type="button" aria-label={`Edit certificate for ${cert.childName}`} title="Edit certificate" onClick={() => onEdit(cert)}><Pencil size={16} aria-hidden="true" /></button>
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
