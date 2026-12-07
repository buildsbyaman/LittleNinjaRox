import { Star } from "lucide-react";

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
export function ReviewsSection() {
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
