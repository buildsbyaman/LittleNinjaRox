import { ArrowButton } from "@/components/site/arrow-button";

export function Hero() {
  return (
    <section className="hero reveal">
      <div className="hero-content">
        <h1>
          Outdoor Adventure &amp; <br />
          Confidence Camps for Kids
        </h1>
        <p>
          LittleNinjaRox runs outdoor fitness and adventure camps for kids,
          with sports, obstacle courses and team games that build confidence.
        </p>
        <ArrowButton href="#training" light>
          Explore activities
        </ArrowButton>
      </div>
    </section>
  );
}
