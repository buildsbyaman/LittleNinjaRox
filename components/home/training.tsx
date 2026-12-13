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
    heading: ["Move with joy.", "Grow with courage.", "Shine together."],
    title: "Big movement challenges make room for even bigger confidence",
    description:
      "Try new skills, celebrate effort and discover how strong you can feel.",
  },
  {
    tag: "Adventure",
    heading: ["Explore with wonder.", "Climb with spirit.", "Play without limits."],
    title: "Obstacle courses turn active play into a bold new adventure",
    description:
      "Climb, balance, run and explore at a pace that feels right for you.",
  },
  {
    tag: "Teamwork",
    heading: ["Cheer each other.", "Build real trust.", "Win as a team."],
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
        .share({
          title: "LittleNinjaRox",
          url: "https://www.littleninjarox.in",
        })
        .then(() => notify("Page shared successfully."))
        .catch((error) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          notify("Could not share the page. Please try again.", "error");
        });
    } else if (navigator.clipboard) {
      navigator.clipboard
        .writeText("https://www.littleninjarox.in")
        .then(() => {
          setCopied(true);
          notify("Link copied to clipboard.");
        })
        .catch(() => {
          setCopied(false);
          notify("Could not copy the link.", "error");
        });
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
          <h2 key={`heading-${slide}`} className="training-heading">
            {slides[slide].heading.map((line, i) => (
              <span className="heading-line-mask" key={line}>
                <span
                  className="heading-line"
                  style={{ animationDelay: `${i * 75}ms` }}
                >
                  {line}
                </span>
              </span>
            ))}
          </h2>
          <button className="training-share-button" type="button" onClick={share}>
            <Share2 size={18} aria-hidden="true" />
            {copied ? "Link copied" : "Share with family"}
          </button>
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
              <div key={`copy-${slide}`} className="training-copy-anim">
                <h3>{slides[slide].title}</h3>
                <p>{slides[slide].description}</p>
              </div>
              <ArrowButton href="#facilities">Explore activities</ArrowButton>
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
