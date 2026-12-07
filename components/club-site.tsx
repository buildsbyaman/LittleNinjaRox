import { Experience } from "./home/experience";
import { Facilities } from "./home/facilities";
import { Hero } from "./home/hero";
import { Introduction } from "./home/introduction";
import { ReviewsSection } from "./home/reviews-section";
import { Training } from "./home/training";
import { SiteLayout } from "./site/site-layout";

export function ClubSite() {
  return (
    <SiteLayout>
      <Hero />
      <span className="section-anchor" id="about" />
      <Introduction />
      <span className="section-anchor" id="training" />
      <Training />
      <span className="section-anchor" id="facilities" />
      <Facilities />
      <span className="section-anchor" id="experience" />
      <Experience />
      <span className="section-anchor" id="reviews" />
      <ReviewsSection />
      <span className="section-anchor" id="contact" />
    </SiteLayout>
  );
}
