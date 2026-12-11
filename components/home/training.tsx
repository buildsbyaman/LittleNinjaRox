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
        .catch(() => {});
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
          <div className="refer-card">
            <strong>Celebrate every step</strong>
            <div>
              <button onClick={share}>
                <Share2 size={15} />
                {copied ? "Link copied" : "Share with family"}
              </button>
              <span
                className={`refer-emblem ${copied ? "is-copied" : ""}`}
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 112 46"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    className="refer-arc"
                    d="M14 34C31 34 36 16 56 16C74 16 79 26 96 10"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="1.75"
                    strokeDasharray="3.5 3.5"
                    strokeLinecap="round"
                  />
                  <rect
                    className="refer-step refer-step-1"
                    x="4"
                    y="26"
                    width="22"
                    height="14"
                    rx="7"
                    fill="var(--green)"
                  />
                  <rect
                    className="refer-step refer-step-2"
                    x="36"
                    y="16"
                    width="26"
                    height="14"
                    rx="7"
                    fill="var(--terracotta)"
                  />
                  <rect
                    className="refer-step refer-step-3"
                    x="72"
                    y="6"
                    width="28"
                    height="14"
                    rx="7"
                    fill="#f4eee9"
                  />
                  <circle cx="15" cy="33" r="2.2" fill="#fff" />
                  <circle cx="49" cy="23" r="2.2" fill="#fff" />
                  <path
                    className="refer-spark"
                    d="M86 9.5L87.2 12.1L89.8 13.3L87.2 14.5L86 17.1L84.8 14.5L82.2 13.3L84.8 12.1L86 9.5Z"
                    fill="var(--ink)"
                  />
                </svg>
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
