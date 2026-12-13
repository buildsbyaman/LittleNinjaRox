import { ArrowUpRight } from "lucide-react";
import { PhotoCrop } from "@/components/site/photo-crop";

const facilities = [
  {
    label: "Football fun",
    title: "Build coordination with every pass, run and goal",
    className: "facility-one",
    image: "/activity-football.webp",
  },
  {
    label: "Cricket skills",
    title: "Try new skills together and cheer each other on",
    className: "facility-two",
    image: "/activity-cricket.webp",
  },
  {
    label: "Running & movement",
    title: "Find your stride and enjoy the feeling of moving",
    className: "facility-three",
    image: "/activity-running.webp",
  },
  {
    label: "Tennis play",
    title: "Discover the joy of learning a new game",
    className: "facility-four",
    image: "/activity-tennis.webp",
  },
];
export function Facilities() {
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
                href="#experience"
                className="circle dark"
                aria-label={`Explore what kids gain from ${item.label}`}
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
