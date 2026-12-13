import { ArrowUpRight } from "lucide-react";
import { ArrowButton } from "@/components/site/arrow-button";
import { PhotoCrop } from "@/components/site/photo-crop";

const introImage = "/intro-track.webp";

export function Introduction() {
  return (
    <section className="intro section-pad reveal">
      <div className="intro-photo">
        <PhotoCrop
          image={introImage}
          className="intro-athlete"
          label="Red running track curving toward a sunlit field"
        />
        <span className="tag tag-white intro-tag">Ready to explore</span>
        <div className="intro-caption">
          <span className="caption-copy">
            Room to move, play
            <br /> and grow together
          </span>
          <a
            href="#facilities"
            aria-label="Explore activities"
            className="circle dark"
          >
            <ArrowUpRight />
          </a>
        </div>
      </div>
      <div className="intro-copy">
        <span className="tag">Move with purpose</span>
        <h2>
          Welcome to LittleNinjaRox, where every child can grow stronger and
          more confident through joyful movement.
        </h2>
        <p className="parent-portal-overview">
          Anyone can browse our programs without an account. Parents and guardians
          can choose to sign in with Google to view their child’s linked event
          registrations, payment status, and race details in the parent dashboard.
          <br />
          <a href="/privacy-policy">How we use your Google sign-in information</a>
        </p>
        <ArrowButton href="#facilities">Explore activities</ArrowButton>
      </div>
      <div className="intro-side">
        <div className="intro-side-photo">
          <PhotoCrop
            image="/intro-field-track.webp"
            className="intro-balls"
            label="Green sports field meeting a curved running track"
          />
          <span className="tag tag-white intro-tag">Play together</span>
          <span className="side-label">Every move counts</span>
        </div>
        <p>
          From first steps to new challenges, play builds healthy habits that
          can last a lifetime.
        </p>
      </div>
    </section>
  );
}
