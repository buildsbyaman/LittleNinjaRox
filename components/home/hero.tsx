import Link from "next/link";
import { ArrowButton } from "@/components/site/arrow-button";
import { siteName } from "@/lib/site-seo";

export function Hero() {
  return (
    <section className="hero reveal">
      <div className="hero-content">
        <h1>{siteName}</h1>
        <p>
          Outdoor fitness and adventure camps for kids, with sports,
          obstacle courses and team games that build confidence.
        </p>
        <p className="hero-parent-access">
          Browse our programs without signing in. Parents can use Google sign-in
          to find their child’s registrations and check payment and race details.
          We use your verified Google email to match eligible registrations.
          {" "}<Link href="/privacy-policy">Privacy policy</Link>
        </p>
        <ArrowButton href="#training" light>
          Explore activities
        </ArrowButton>
      </div>
    </section>
  );
}
