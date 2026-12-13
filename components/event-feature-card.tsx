import { EventRegisterButton } from "./event-register-button";
import { EventLocation } from "./event-location";
import type { OpenEvent } from "@/lib/parent-registrations";

function formatEventDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export function EventFeatureCard({ event, heading = "h3", registrationOpen = true, past = false, moreEventsHref = null, className = "" }: {
  event: OpenEvent;
  heading?: "h1" | "h3";
  registrationOpen?: boolean;
  past?: boolean;
  moreEventsHref?: string | null;
  className?: string;
}) {
  const start = formatEventDate(event.startsAt);
  const end = formatEventDate(event.endsAt);
  const dates = start ? (!end || end === start ? start : `${start} – ${end}`) : "Dates to be announced";
  const closes = formatEventDate(event.registrationClosesAt);
  const title = heading === "h1" ? <h1>{event.name}</h1> : <h3>{event.name}</h3>;
  const description = event.description || "Fun sports, obstacle challenges and outdoor team adventures that build fitness, resilience and real-world confidence.";

  return <div className={`hero-content ${className}`}>
    {title}
    {description && <p className="hero-event-desc">{description}</p>}
    <div className="hero-event-meta">
      <span><strong>Event dates:</strong> {dates}</span>
      <EventLocation venue={event.venue} googleMapsUrl={event.googleMapsUrl} className="hero-event-location" />
      {closes && !past && <span><strong>Registration closes:</strong> {closes}</span>}
    </div>
    <div className="hero-actions">
      {registrationOpen ? <EventRegisterButton event={event} variant={heading === "h1" ? "hero" : "events"} /> : <span className="event-registration-state">{past ? "Event completed" : "Registration not open"}</span>}
      {moreEventsHref && <a className="hero-secondary-link" href={moreEventsHref}>Explore more events</a>}
    </div>
  </div>;
}
