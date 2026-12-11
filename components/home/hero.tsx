import { ArrowButton } from "@/components/site/arrow-button";
import { EventRegisterButton } from "@/components/event-register-button";
import type { OpenEvent } from "@/lib/parent-registrations";

function formatHeroDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function formatHeroDateRange(startsAt: string | null, endsAt: string | null) {
  const start = formatHeroDate(startsAt);
  if (!start) return "Upcoming event";
  const end = formatHeroDate(endsAt);
  return !end || end === start ? start : `${start} – ${end}`;
}

export function Hero({ activeEvent = null }: { activeEvent?: OpenEvent | null }) {
  if (activeEvent) {
    const dateRange = formatHeroDateRange(activeEvent.startsAt, activeEvent.endsAt);
    const closesDate = formatHeroDate(activeEvent.registrationClosesAt);

    return (
      <section className="hero reveal">
        <div className="hero-content">
          <h1>{activeEvent.name}</h1>
          <p className="hero-event-desc">
            {activeEvent.description ||
              "Fun sports, obstacle challenges and outdoor team adventures that build fitness, resilience and real-world confidence."}
          </p>
          <div className="hero-event-meta">
            <span><strong>Event dates:</strong> {dateRange}</span>
            {activeEvent.venue && <span><strong>Venue:</strong> {activeEvent.venue}</span>}
            {closesDate && <span><strong>Registration closes:</strong> {closesDate}</span>}
          </div>
          <div className="hero-actions">
            <EventRegisterButton event={activeEvent} variant="hero" />
            <a className="hero-secondary-link" href="#training">
              Explore activities
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="hero reveal">
      <div className="hero-content">
        <h1>
          Outdoor Adventure &amp; <br />
          Confidence Camps for Kids
        </h1>
        <p>
          Fun sports, obstacle challenges and outdoor team adventures
          <br className="desktop-only" /> that build fitness, resilience and
          real-world confidence.
        </p>
        <ArrowButton href="#training" light>
          Explore activities
        </ArrowButton>
      </div>
    </section>
  );
}
