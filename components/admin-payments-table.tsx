"use client";

import type { ReactNode } from "react";
import type { AdminRegistration } from "@/lib/admin-data";
import { displayAdminDate, formatPersonName, paymentMethodLabel } from "@/lib/admin-formatting";
import { Info, Pencil } from "lucide-react";

type PaymentSort = "newest" | "name" | "event" | "method" | "amount" | "status" | "paidAt";

export function AdminPaymentsTable({ items, togglePaymentSort, paymentSortIcon, showEventColumn, onView, onEdit }: {
  items: (AdminRegistration & { payment: NonNullable<AdminRegistration["payment"]> })[];
  togglePaymentSort: (column: PaymentSort) => void;
  paymentSortIcon: (column: PaymentSort) => ReactNode;
  showEventColumn: boolean;
  onView: (item: AdminRegistration) => void;
  onEdit: (item: AdminRegistration) => void;
}) {
  return (
              <div id="panel-payments" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-payments">
                {items.length === 0 ? (
                  <article className="registration-empty"><h3>No matching payments</h3><p>Try adjusting your search or filter.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("name")}>Participant {paymentSortIcon("name")}</button></th>
                          {showEventColumn && <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("event")}>Event {paymentSortIcon("event")}</button></th>}
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("method")}>Method {paymentSortIcon("method")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("amount")}>Amount {paymentSortIcon("amount")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("status")}>Status {paymentSortIcon("status")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => togglePaymentSort("paidAt")}>Paid on {paymentSortIcon("paidAt")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map(r => (
                          <tr key={r.id}>
                            <td><strong>{formatPersonName(r.childName, "Unnamed child")}</strong></td>
                            {showEventColumn && <td>{r.eventName || "—"}</td>}
                            <td>{paymentMethodLabel(r.payment.provider)}</td>
                            <td>₹{r.payment.amount.toLocaleString("en-IN")}</td>
                            <td style={{ textTransform: "capitalize" }}>{r.payment.status || "—"}</td>
                            <td>{displayAdminDate(r.payment.paidAt)}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" className="info-action" aria-label={`View payment details for ${r.childName}`} title="View all details" onClick={() => onView(r)}><Info size={16} aria-hidden="true" /></button>
                                <button type="button" aria-label={`Edit ${r.childName}`} title="Edit registration & payment" onClick={() => onEdit(r)}><Pencil size={16} aria-hidden="true" /></button>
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
