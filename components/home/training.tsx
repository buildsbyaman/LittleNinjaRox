"use client";

import { useState } from "react";
import { notify } from "@/components/action-toast";
import { Share2 } from "lucide-react";
import { ArrowButton } from "@/components/site/arrow-button";
import { PhotoCrop } from "@/components/site/photo-crop";

const trainingImage = "/training-child.webp";

const slides = [
  {
    tag: "Challenges",
    title: "Big movement challenges make room for even bigger confidence",
    description:
      "Try new skills, celebrate effort and discover how strong you can feel.",
  },
  {
    tag: "Adventure",
    title: "Obstacle courses turn active play into a bold new adventure",
    description:
      "Climb, balance, run and explore at a pace that feels right for you.",
  },
  {
    tag: "Teamwork",
    title: "The best games bring everyone together to play and grow",
    description:
      "Share the fun, cheer each other on and make every move count.",
  },
];
export function Training() {
  const [slide, setSlide] = useState(0);
  const [copied, setCopied] = useState(false);
  function share() {
    if (navigator.share) {
      navigator
        .share({ title: "LittleNinjaRox", url: window.location.href })
        .then(() => notify("Page shared successfully.")).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard
        .writeText(window.location.href)
        .then(() => { setCopied(true); notify("Link copied to clipboard."); })
        .catch(() => { setCopied(false); notify("Could not copy the link.", "error"); });
    }
  }
  return (
    <section className="training section-pad reveal">
      <div className="training-top">
        <img
          className="round-logo"
          src="/logo.svg"
          alt="LittleNinjaRox logo"
          width={95}
          height={95}
        />
      </div>
      <div className="training-layout">
        <div className="training-left">
          <div className="tags">
            {slides.map((item, index) => (
              <button
                key={item.tag}
                className={`tag ${slide === index ? "selected" : ""}`}
                onClick={() => setSlide(index)}
              >
                {item.tag}
              </button>
            ))}
          </div>
          <h2>
            Move with joy.
            <br /> Grow with courage.
            <br /> Shine together.
          </h2>
          <div className="refer-card">
            <strong>Celebrate every step</strong>
            <div>
              <button onClick={share}>
                <Share2 size={15} />
                {copied ? "Link copied" : "Share with family"}
              </button>
              <span className="avatar-stack">
                <i>★</i>
                <i>✦</i>
                <i>●</i>
                <i>♥</i>
              </span>
            </div>
          </div>
        </div>
        <div>
          <div className="training-card">
            <div className="training-image">
              <PhotoCrop
                image={trainingImage}
                className="training-photo"
                label="Child taking a break during a tennis activity"
              />
            </div>
            <div className="training-copy">
              <h3>{slides[slide].title}</h3>
              <p>{slides[slide].description}</p>
              <ArrowButton href="#facilities">
                Explore activities
              </ArrowButton>
              <span className="slide-count">
                {slide + 1} <em>/</em> {slides.length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
