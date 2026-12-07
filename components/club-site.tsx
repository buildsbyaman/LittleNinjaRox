"use client";

import { useEffect, useRef, useState } from "react";
import { SignInPrompt } from "@/components/sign-in-prompt";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Menu,
  Share2,
  Star,
  X,
} from "lucide-react";

const introImage = "/intro-track.png";
const trainingImage = "/training-child.png";

function Brand() {
  return (
    <a
      href="#top"
      className="brand"
      aria-label="LittleNinjaRox home"
    >
      <img
        className="brand-mark"
        src="/logo.svg"
        alt=""
        width={34}
        height={34}
      />
      <span>LittleNinjaRox</span>
    </a>
  );
}
function ArrowButton({
  href,
  children,
  light = false,
}: {
  href: string;
  children: React.ReactNode;
  light?: boolean;
}) {
  return (
    <a className={`pill-button ${light ? "pill-light" : ""}`} href={href}>
      {children}
      <span>
        <ArrowUpRight size={17} />
      </span>
    </a>
  );
}
function PhotoCrop({
  image,
  className = "",
  label,
}: {
  image: string;
  className?: string;
  label: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`photo-crop ${className}`}
      style={{ backgroundImage: `url("${image}")` }}
    />
  );
}
function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <Brand />
      <nav
        className={`navigation ${open ? "is-open" : ""}`}
        aria-label="Main navigation"
      >
        <a onClick={() => setOpen(false)} href="#about">
          Our approach
        </a>
        <a onClick={() => setOpen(false)} href="#facilities">
          Activities
        </a>
        <a onClick={() => setOpen(false)} href="#experience">
          What kids gain
        </a>
        <a onClick={() => setOpen(false)} href="#reviews">
          Reviews
        </a>
      </nav>
      <div className="header-actions">
        <a className="nav-community" href="#reviews">
          Parent reviews <ArrowUpRight size={15} />
        </a>
        <a className="nav-programs" href="#facilities">
          Explore activities <ArrowUpRight size={15} />
        </a>
      </div>
      <button
        className="mobile-menu"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
      >
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}
function Hero() {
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
function Introduction() {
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
        <ArrowButton href="#reviews">See parent reviews</ArrowButton>
      </div>
      <div className="intro-side">
        <div className="intro-side-photo">
          <PhotoCrop
            image="/intro-field-track.png"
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
function Training() {
  const [slide, setSlide] = useState(0);
  const [copied, setCopied] = useState(false);
  function share() {
    if (navigator.share) {
      navigator
        .share({ title: "LittleNinjaRox", url: window.location.href })
        .catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard
        .writeText(window.location.href)
        .then(() => setCopied(true))
        .catch(() => setCopied(false));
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
const facilities = [
  {
    label: "Football fun",
    title: "Build coordination with every pass, run and goal",
    className: "facility-one",
    image: "/activity-football.png",
  },
  {
    label: "Cricket skills",
    title: "Try new skills together and cheer each other on",
    className: "facility-two",
    image: "/activity-cricket.png",
  },
  {
    label: "Running & movement",
    title: "Find your stride and enjoy the feeling of moving",
    className: "facility-three",
    image: "/activity-running.png",
  },
  {
    label: "Tennis play",
    title: "Discover the joy of learning a new game",
    className: "facility-four",
    image: "/activity-tennis.png",
  },
];
function Facilities() {
  return (
    <section className="facilities reveal">
      <div className="facilities-heading">
        <span className="tag">Ways to play</span>
        <h2>Explore, Move and Grow</h2>
      </div>
      <div className="facility-rail">
        {facilities.map((item, i) => (
          <article className="facility-card" key={`${item.label}-${i}`}>
            <PhotoCrop
              image={item.image}
              className={item.className}
              label={item.label}
            />
            <span className="tag tag-white facility-tag">{item.label}</span>
            <div className="facility-info">
              <span className="tag tag-white">All welcome</span>
              <a
                href="#reviews"
                className="circle dark"
                aria-label={`Read reviews about ${item.label}`}
              >
                <ArrowUpRight size={18} />
              </a>
              <h3>{item.title}</h3>
            </div>
          </article>
        ))}
      </div>
      <div className="facilities-bottom">
        <p>
          Play-based fitness for schools, families and communities,
          <br className="desktop-only" /> with space for every child to find
          their own stride.
        </p>
      </div>
    </section>
  );
}
function Experience() {
  return (
    <section className="experience section-pad reveal">
      <h2>
        Help every child move
        <br className="desktop-only" /> with confidence
      </h2>
      <div className="experience-grid">
        <div className="experience-main">
          <img
            src="/experience-court.png"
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
              image="/experience-field.png"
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
const parentReviews = [
  {
    name: "Ananya Sharma",
    location: "Bengaluru",
    program: "Tennis & agility",
    rating: "5.0",
    tone: "light",
    quote:
      "Aarav (7) used to hesitate before joining group games, and now he counts down the days to his weekend sessions. His coordination and confidence have grown so much.",
  },
  {
    name: "Rohan & Meera Deshmukh",
    location: "Pune",
    program: "Active play",
    tone: "terracotta",
    quote:
      "Finally a program that focuses on joyful movement instead of pressure. Our daughter Diya comes home smiling and full of energy every single time.",
  },
  {
    name: "Vikramaditya Nair",
    location: "Kochi",
    program: "Football",
    tone: "light",
    quote:
      "The coaches are patient and genuinely encouraging. My son's balance, teamwork and stamina improved noticeably within just two months.",
  },
  {
    name: "Priya Kulkarni",
    location: "Mumbai",
    program: "Outdoor games",
    tone: "green",
    quote:
      "Evening screen time has dropped on its own because Kabir actually looks forward to running around outdoors with his friends here.",
  },
  {
    name: "Siddharth & Neha Gupta",
    location: "Gurugram",
    program: "Running club",
    tone: "light",
    quote:
      "Thoughtful obstacle courses and games that keep kids engaged without feeling like a drill. Every child gets space to try and improve.",
  },
  {
    name: "Kavita Iyer",
    location: "Chennai",
    program: "Cricket",
    tone: "light",
    quote:
      "My twins have completely different personalities, yet both found their rhythm here. The coaches notice effort, not just speed.",
  },
];
function ReviewsSection() {
  const marqueeItems = [...parentReviews, ...parentReviews];
  return (
    <section className="reviews section-pad reveal">
      <div className="reviews-header">
        <h2>
          Trusted by parents,
          <br className="desktop-only" /> loved by kids
        </h2>
        <div className="reviews-summary">
          <div className="rating-pill" aria-label="Rated 4.9 out of 5 stars">
            <span className="rating-stars" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, index) => (
                <Star key={index} size={15} fill="currentColor" />
              ))}
            </span>
            <strong>4.9 / 5</strong>
          </div>
          <span className="reviews-meta">
            320+ verified reviews from families across India
          </span>
        </div>
      </div>
      <div className="reviews-marquee" aria-label="Parent reviews">
        <div className="reviews-track">
          {marqueeItems.map((review, index) => (
            <article
              key={`${review.name}-${index}`}
              className={`review-card review-${review.tone}`}
              aria-hidden={index >= parentReviews.length}
            >
              <div className="review-top">
                <span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, starIndex) => (
                    <Star key={starIndex} size={14} fill="currentColor" />
                  ))}
                </span>
                <span className="review-program">{review.program}</span>
              </div>
              <p className="review-quote">“{review.quote}”</p>
              <div className="review-author">
                <strong>{review.name}</strong>
                <span>{review.location}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Brand />
          <h2>
            <mark>Move, Play,</mark> Explore.
            <br /> Grow into <mark>confident kids</mark>
            <br /> one joyful step at a time
          </h2>
        </div>
        <div>
          <h3>Explore</h3>
          <a href="#about">Our approach</a>
          <a href="#facilities">Activities</a>
          <a href="#experience">What kids gain</a>
          <a href="#reviews">Reviews</a>
        </div>
        <div className="footer-join">
          <h3>Let’s move</h3>
          <p>Make room for more joyful, active days.</p>
          <a className="footer-cta" href="#facilities">
            Explore activities{" "}
            <span>
              <ArrowRight size={19} />
            </span>
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>LittleNinjaRox &nbsp; Move. Play. Grow.</span>
        <span>Made for every child, every step.</span>
      </div>
    </footer>
  );
}
export function ClubSite() {
  const shell = useRef<HTMLElement>(null);

  useEffect(() => {
    const container = shell.current;
    const header = container?.querySelector<HTMLElement>(".site-header");
    if (!container || !header) return;

    const observer = new ResizeObserver(() => {
      container.style.setProperty("--header-height", `${header.offsetHeight}px`);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <main className="site-shell" ref={shell}>
      <Header />
      <span className="section-anchor" id="top" />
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
      <Footer />
      <SignInPrompt />
    </main>
  );
}
