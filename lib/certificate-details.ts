export type CertificateEvent = {
  name: string;
  dates: string;
  venue: string;
};

export type CertificateDetails = CertificateEvent & {
  participant: string;
  school: string;
  category: string;
  bibNumber: string;
  heat: string;
  course: string;
  position?: string;
};

export function certificatePresentation(details: Pick<CertificateDetails, "name" | "category" | "position">) {
  const position = details.position?.trim() ?? "";
  const activity = details.category && details.category !== details.name
    ? `${details.name} · ${details.category}`
    : details.name;

  if (position) {
    const positionLabel = /\bposition$/i.test(position) ? position : `${position} Position`;
    const subtitleParts = [
      { text: "For showing true ninja spirit and achieving ", bold: false },
      { text: positionLabel, bold: true },
      { text: " in", bold: false },
    ];
    return {
      kind: "achievement" as const,
      position,
      positionLabel,
      title: "Certificate of Achievement",
      subtitle: subtitleParts.map(part => part.text).join(""),
      subtitleParts,
      activity,
    };
  }

  const subtitleParts = [
    { text: "For showing true ninja spirit and successfully completing", bold: false },
  ];
  return {
    kind: "participation" as const,
    position: "",
    positionLabel: "",
    title: "Certificate of Participation",
    subtitle: subtitleParts[0].text,
    subtitleParts,
    activity,
  };
}

const eventDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", dateStyle: "short" });
const eventDate = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "long" });

function parseDate(value: unknown) {
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

export function formatEventVenue(location: unknown): string {
  if (typeof location === "string") return location.trim();
  if (location && typeof location === "object") {
    const { name, address, city } = location as Record<string, unknown>;
    return [name, address, city]
      .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
      .map(part => part.trim())
      .join(", ");
  }
  return "";
}

export function certificateEvent(
  registrationStatus: unknown,
  certificateStatus: unknown,
  event: Record<string, unknown> | undefined,
  now: Date,
): CertificateEvent | null {
  if (registrationStatus !== "confirmed" || certificateStatus === "revoked" || !event) return null;
  const policy = event.certificatePolicy as { enabled?: unknown; visibleFrom?: unknown } | undefined;
  if (policy?.enabled !== true) return null;
  const visibleFrom = parseDate(policy.visibleFrom);
  if (policy.visibleFrom != null && (!visibleFrom || visibleFrom > now)) return null;

  const start = parseDate(event.startsAt);
  const end = parseDate(event.endsAt);
  if (!start || start > now || (event.endsAt != null && (!end || end < start))) return null;
  if (end ? end >= now : eventDay.format(start) === eventDay.format(now)) return null;

  const name = typeof event.name === "string" ? event.name.trim() : "";
  if (!name) return null;
  return {
    name,
    dates: end ? eventDate.formatRange(start, end) : eventDate.format(start),
    venue: formatEventVenue(event.venue ?? event.location),
  };
}
