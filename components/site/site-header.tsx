"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Brand } from "./brand";

export function SiteHeader({ standalone = false }: { standalone?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    const shell = header?.closest<HTMLElement>(".site-shell");
    if (!header || !shell) return;

    const updateHeight = () => {
      shell.style.setProperty("--header-height", `${header.offsetHeight}px`);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <header className="site-header" ref={headerRef}>
      <Brand href={standalone ? "/#top" : "#top"} />
      <nav
        className={`navigation ${open ? "is-open" : ""}`}
        aria-label="Main navigation"
      >
        <Link onClick={() => setOpen(false)} href={standalone ? "/#about" : "#about"}>
          Our approach
        </Link>
        <Link onClick={() => setOpen(false)} href={standalone ? "/#facilities" : "#facilities"}>
          Activities
        </Link>
        <Link onClick={() => setOpen(false)} href={standalone ? "/#experience" : "#experience"}>
          What kids gain
        </Link>
        <Link onClick={() => setOpen(false)} href={standalone ? "/#reviews" : "#reviews"}>
          Reviews
        </Link>
      </nav>
      <div className="header-actions">
        <Link className="nav-community" href={standalone ? "/#reviews" : "#reviews"}>
          Parent reviews <ArrowUpRight size={15} />
        </Link>
        <Link className="nav-programs" href={standalone ? "/#facilities" : "#facilities"}>
          Explore activities <ArrowUpRight size={15} />
        </Link>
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
