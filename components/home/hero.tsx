import { ArrowButton } from "@/components/site/arrow-button";
import { EventFeatureCard } from "@/components/event-feature-card";
import type { OpenEvent } from "@/lib/parent-registrations";

export function Hero({ activeEvent = null }: { activeEvent?: OpenEvent | null }) {
  if (activeEvent) {
    return (
      <section className="hero reveal">
        <EventFeatureCard event={activeEvent} heading="h1" moreEventsHref="/events#current-events" />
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
