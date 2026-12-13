import { normalizedChildGender } from "@/lib/child-gender";
import { displayAdminDate } from "@/lib/admin-formatting";

export function AdminFields({ values }: { values: Record<string, unknown> }) {
  return (
    <dl className="parent-fields">
      {Object.entries(values).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {label === "Birthday"
              ? displayAdminDate(value)
              : label === "Gender"
                ? normalizedChildGender(String(value ?? "")) || "—"
                : typeof value === "boolean"
                  ? (value ? "Yes" : "No")
                  : String(value ?? "").trim() || "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
