"use client";

import type { ReactNode } from "react";
import type { AdminChild } from "@/lib/admin-data";
import { formatPersonName } from "@/lib/admin-formatting";
import { displayAdminDate } from "@/lib/admin-formatting";
import { Pencil, Trash2 } from "lucide-react";

type SortHandler = (column: "newest" | "name" | "dob" | "gender" | "school" | "shirtSize" | "parent") => void;

export function AdminChildrenTable({ items, toggleChildSort, childSortIcon, onEdit, onDelete }: {
  items: AdminChild[];
  toggleChildSort: (column: Parameters<SortHandler>[0]) => void;
  childSortIcon: (column: Parameters<SortHandler>[0]) => ReactNode;
  onEdit: (item: AdminChild) => void;
  onDelete: (item: AdminChild) => void;
}) {
  return (
              <div id="panel-children" className="dashboard-panel" role="tabpanel" aria-labelledby="tab-children">
                {items.length === 0 ? (
                  <article className="registration-empty"><h3>No matching child profiles</h3><p>Try adjusting your search.</p></article>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("name")}>Child {childSortIcon("name")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("dob")}>Birthday {childSortIcon("dob")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("gender")}>Gender {childSortIcon("gender")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("school")}>School {childSortIcon("school")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("shirtSize")}>T-shirt {childSortIcon("shirtSize")}</button></th>
                          <th><button type="button" className="admin-sort-th" onClick={() => toggleChildSort("parent")}>Parent {childSortIcon("parent")}</button></th>
                          <th className="is-actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map(child => (
                          <tr key={child.id}>
                            <td><strong>{formatPersonName(child.name, "Unnamed child")}</strong></td>
                            <td>{displayAdminDate(child.dateOfBirth)}</td>
                            <td>{child.gender || "—"}</td>
                            <td>{child.school || "—"}</td>
                            <td>{child.shirtSize || "—"}</td>
                            <td>{formatPersonName(child.parentName, "") || child.parentEmail || "—"}</td>
                            <td className="is-actions">
                              <div className="child-card-actions">
                                <button type="button" aria-label={`Edit ${child.name}`} title="Edit child" onClick={() => onEdit(child)}><Pencil size={16} aria-hidden="true" /></button>
                                <button type="button" className="delete-action" aria-label={`Delete ${child.name}`} title="Delete child" onClick={() => onDelete(child)}><Trash2 size={16} aria-hidden="true" /></button>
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
