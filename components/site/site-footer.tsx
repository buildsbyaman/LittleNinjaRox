import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Brand } from "./brand";

export function SiteFooter({ standalone }: { standalone: boolean }) {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Brand href={standalone ? "/#top" : "#top"} />
          <h2>
            <mark>Move, Play,</mark> Explore.
            <br /> Grow into <mark>confident kids</mark>
            <br /> one joyful step at a time
          </h2>
        </div>
        <div>
          <h3>Explore</h3>
          <Link href={standalone ? "/#about" : "#about"}>Our approach</Link>
          <Link href={standalone ? "/#facilities" : "#facilities"}>Activities</Link>
          <Link href={standalone ? "/#experience" : "#experience"}>What kids gain</Link>
          <Link href={standalone ? "/#reviews" : "#reviews"}>Reviews</Link>
        </div>
        <div className="footer-join">
          <h3>Let’s move</h3>
          <p>Make room for more joyful, active days.</p>
          <Link className="footer-cta" href={standalone ? "/#facilities" : "#facilities"}>
            Explore activities{" "}
            <span>
              <ArrowRight size={19} />
            </span>
          </Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>LittleNinjaRox &nbsp; Move. Play. Grow.</span>
        <nav className="footer-legal" aria-label="Legal links">
          <Link href="/privacy-policy#top">Privacy policy</Link>
          <Link href="/terms-of-service#top">Terms of service</Link>
          <span>Made for every child, every step.</span>
        </nav>
      </div>
    </footer>
  );
}
