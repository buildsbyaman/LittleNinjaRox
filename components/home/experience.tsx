import { ArrowUpRight } from "lucide-react";
import { PhotoCrop } from "@/components/site/photo-crop";

export function Experience() {
  return (
    <section className="experience section-pad reveal">
      <h2>
        Help every child move
        <br className="desktop-only" /> with confidence
      </h2>
      <div className="experience-grid">
        <div className="experience-main">
          <img
            src="/experience-court.webp"
            alt="Empty badminton court markings in angled sunlight"
          />
          <div className="experience-overlay">
            <span className="tag tag-white">Our approach</span>
            <div className="experience-copy">
              <h3>Grow</h3>
              <p>
                Play builds coordination, resilience
                <br /> and a lifelong love of movement.
              </p>
            </div>
          </div>
          <a
            className="circle light-circle"
            href="#contact"
            aria-label="Explore our community"
          >
            <ArrowUpRight />
          </a>
        </div>
        <div className="experience-small">
          <div className="stat-card">
            <span className="stat-ring">
              Move<span>together</span>
            </span>
            <h3>
              Stronger Bodies
              <br /> Confident Minds
            </h3>
          </div>
          <div className="detail-card">
            <PhotoCrop
              image="/experience-field.webp"
              className="facility-four"
              label="White field markings curving across green grass"
            />
            <span>
              Every step
              <br /> celebrated
            </span>
          </div>
          <p className="experience-message">
            Through play, children build <mark>confidence</mark>, practice{" "}
            <mark>teamwork</mark> and discover what they can do.
          </p>
        </div>
      </div>
    </section>
  );
}
