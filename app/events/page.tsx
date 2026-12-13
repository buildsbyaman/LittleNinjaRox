import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { SiteLayout } from "@/components/site/site-layout";
import { EventFeatureCard } from "@/components/event-feature-card";
import { publicEvents, type PublicEvent } from "@/lib/parent-registrations";
import { siteUrl } from "@/lib/site-seo";
import styles from "./events.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events",
  description: "Explore current and past LittleNinjaRox events for children.",
  alternates: { canonical: siteUrl("/events") },
};

function EventCard({ event, past }: { event: PublicEvent; past: boolean }) {
  return <article className={styles.eventCard}>
    <EventFeatureCard event={event} past={past} registrationOpen={!past && event.registrationOpen} className={styles.eventPanel} />
  </article>;
}

export default async function EventsPage() {
  const eventData = await publicEvents().catch(error => {
    console.error("Public events could not be loaded", { type: error instanceof Error ? error.name : "UnknownError" });
    return null;
  });
  const { current, past } = eventData ?? { current: [], past: [] };
  return <SiteLayout standalone withSignIn>
    <div className={`${styles.page} events-page`}>
      <header className={styles.intro}><h1>Every event,<br />a new adventure.</h1></header>

      {!eventData ? <section className={styles.section} id="current-events"><div className={styles.empty} role="alert"><h2>Events are temporarily unavailable</h2><p>Please try again shortly.</p></div></section> : <>
      <section className={styles.section} id="current-events" aria-labelledby="current-events-title">
        <div className={styles.sectionHeading}><h2 id="current-events-title">Live events</h2></div>
        {current.length ? <div className={styles.grid}>{current.map(event => <EventCard key={event.id} event={event} past={false} />)}</div> : <div className={styles.empty}><CalendarDays size={25} aria-hidden="true" /><h3>No live events right now</h3><p>New adventures will appear here when they are announced.</p></div>}
      </section>

      <section className={styles.section} id="past-events" aria-labelledby="past-events-title">
        <div className={styles.sectionHeading}><h2 id="past-events-title">Past adventures</h2></div>
        {past.length ? <div className={styles.grid}>{past.map(event => <EventCard key={event.id} event={event} past />)}</div> : <div className={styles.empty}><CalendarDays size={25} aria-hidden="true" /><h3>No past adventures yet</h3><p>Completed events will appear here.</p></div>}
      </section>
      </>}
    </div>
  </SiteLayout>;
}
