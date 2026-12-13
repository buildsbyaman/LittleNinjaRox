"use client";

import type { ReactNode } from "react";
import type { AdminUser } from "@/lib/admin-data";
import { formatPersonName } from "@/lib/admin-formatting";
import { displayAdminDate } from "@/lib/admin-formatting";
import { Pencil } from "lucide-react";

type SortHandler = (column: "newest" | "name" | "email" | "joined") => void;

export function AdminUsersTable({ items, toggleUserSort, userSortIcon, onEdit }: {
  items: AdminUser[];
  toggleUserSort: (column: Parameters<SortHandler>[0]) => void;
  userSortIcon: (column: Parameters<SortHandler>[0]) => ReactNode;
  onEdit: (item: AdminUser) => void;
}) {
  return (
              <div id="panel-users" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-users">
                {items.length === 0 ? (
                  <article className="registration-empty"><h3>No matching users</h3><p>Try adjusting your search.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleUserSort("name")}>Name {userSortIcon("name")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleUserSort("email")}>Email {userSortIcon("email")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleUserSort("joined")}>Joined {userSortIcon("joined")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map(u => (
                          <tr key={u.id}>
                            <td><strong>{formatPersonName(u.name, "Parent")}</strong></td>
                            <td>{u.email || "—"}</td>
                            <td>{displayAdminDate(u.createdAt)}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" aria-label={`Edit ${u.name}`} title="Edit user" onClick={() => onEdit(u)}><Pencil size={16} aria-hidden="true" /></button>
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
