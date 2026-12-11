export const CHILD_GENDERS = ["Male", "Female"] as const;

export function normalizedChildGender(value: string) {
  if (/^(male|boy)$/i.test(value.trim())) return "Male";
  if (/^(female|girl)$/i.test(value.trim())) return "Female";
  return "";
}
