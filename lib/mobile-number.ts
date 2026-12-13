export function isValidMobileNumber(value: string): boolean {
  const cleaned = value.replace(/[\s\-().]/g, "");
  if (cleaned.startsWith("+91")) return /^\+91[6-9]\d{9}$/.test(cleaned);
  if (cleaned.startsWith("91") && cleaned.length !== 10) return /^91[6-9]\d{9}$/.test(cleaned);
  return /^[6-9]\d{9}$/.test(cleaned) || /^\+[1-9]\d{7,14}$/.test(cleaned);
}

export function sanitizePhoneInput(raw: string): string {
  const trimmedStart = raw.replace(/^\s+/, "");
  const hasPlus = trimmedStart.startsWith("+");
  const allDigits = trimmedStart.replace(/\D/g, "");
  const maxDigits = hasPlus ? (allDigits.startsWith("91") ? 12 : 15) : 10;

  let out = "";
  let digitCount = 0;
  for (let i = 0; i < trimmedStart.length; i++) {
    const ch = trimmedStart[i];
    if (ch === "+" && i === 0) {
      out += ch;
    } else if (/\d/.test(ch)) {
      if (digitCount >= maxDigits) break;
      out += ch;
      digitCount += 1;
    } else if (ch === " " || ch === "-") {
      out += ch;
    }
  }
  return out;
}
