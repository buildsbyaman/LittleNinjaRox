import { normalizedChildGender } from "@/lib/child-gender";

export type CategoryGender = "Any" | "Male" | "Female";

export type EventCategoryRule = {
  name: string;
  minAge: number | null;
  maxAge: number | null;
  gender: CategoryGender;
};

function parseAgeBound(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.floor(num);
}

function normalizeCategoryGender(value: unknown): CategoryGender {
  if (typeof value !== "string") return "Any";
  const cleaned = normalizedChildGender(value);
  if (cleaned === "Male" || cleaned === "Female") return cleaned;
  return "Any";
}

export function normalizeEventCategories(raw: unknown): {
  categories: EventCategoryRule[];
  error: string | null;
} {
  if (raw === undefined || raw === null) {
    return { categories: [], error: null };
  }
  if (!Array.isArray(raw)) {
    return { categories: [], error: "Event categories must be a list." };
  }

  const categories: EventCategoryRule[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    if (!name) {
      return { categories: [], error: "Every event category must have a name." };
    }
    const minAge = parseAgeBound(record.minAge);
    const maxAge = parseAgeBound(record.maxAge);
    if (minAge !== null && maxAge !== null && maxAge < minAge) {
      return {
        categories: [],
        error: `Category "${name}" has a max age lower than its min age.`,
      };
    }
    categories.push({
      name,
      minAge,
      maxAge,
      gender: normalizeCategoryGender(record.gender),
    });
  }

  return { categories, error: null };
}

export function mapStoredCategories(raw: unknown): EventCategoryRule[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      name: typeof item.name === "string" ? item.name.trim() : "",
      minAge: parseAgeBound(item.minAge),
      maxAge: parseAgeBound(item.maxAge),
      gender: normalizeCategoryGender(item.gender),
    }))
    .filter((item) => Boolean(item.name));
}

export function calculateAgeOnDate(dateOfBirth: unknown, referenceDate: Date): number | null {
  if (!dateOfBirth) return null;
  const dob = dateOfBirth instanceof Date ? dateOfBirth : new Date(String(dateOfBirth));
  if (Number.isNaN(dob.getTime())) return null;

  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 ? age : 0;
}

export function resolveEventCategory(
  rawCategories: unknown,
  child: { dateOfBirth?: unknown; gender?: unknown },
  eventStartsAt?: unknown,
  fallbackName?: unknown,
): string {
  const categories = mapStoredCategories(rawCategories);
  const fallback = typeof fallbackName === "string" && fallbackName.trim() ? fallbackName.trim() : "Event";
  if (categories.length === 0) return fallback;

  const refDate =
    eventStartsAt instanceof Date
      ? eventStartsAt
      : typeof eventStartsAt === "string" && eventStartsAt.trim()
        ? new Date(eventStartsAt)
        : new Date();
  const effectiveRef = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const age = calculateAgeOnDate(child.dateOfBirth, effectiveRef);
  const childGender = typeof child.gender === "string" ? normalizedChildGender(child.gender) : "";

  for (const rule of categories) {
    if (rule.gender !== "Any" && childGender !== rule.gender) continue;
    if (rule.minAge !== null && (age === null || age < rule.minAge)) continue;
    if (rule.maxAge !== null && (age === null || age > rule.maxAge)) continue;
    return rule.name;
  }

  return fallback;
}
