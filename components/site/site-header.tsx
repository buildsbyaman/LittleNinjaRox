"use client";

import Link from "next/link";
import { notifyAfterNavigation } from "@/components/action-toast";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, LogOut, Menu, X } from "lucide-react";
import { Brand } from "./brand";

type HeaderAccount = { name: string; email: string; picture?: string };

export function SiteHeader({ standalone = false, initialAccount = null, signOutAction }: { standalone?: boolean; initialAccount?: HeaderAccount | null; signOutAction?: () => Promise<void> } = {}) {
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<HeaderAccount | null>(initialAccount);
  const [accountReady, setAccountReady] = useState(Boolean(initialAccount));
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (signOutAction) return;
    const controller = new AbortController();
    fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: { user: typeof account; isAdmin?: boolean }) => {
        setAccount(data.user);
        setIsAdmin(Boolean(data.isAdmin));
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setAccountReady(true); });

    const onAuthChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ user: HeaderAccount | null; isAdmin?: boolean }>).detail;
      setAccount(detail?.user ?? null);
      setIsAdmin(Boolean(detail?.isAdmin));
      setAccountReady(true);
    };
    window.addEventListener("little-ninja-auth-changed", onAuthChanged);
    return () => {
      controller.abort();
      window.removeEventListener("little-ninja-auth-changed", onAuthChanged);
    };
  }, [signOutAction]);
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
        {accountReady && <div className="mobile-account">
          {account ? <><span>{account.name} · {account.email}</span>{signOutAction ? <form action={signOutAction} className="header-signout" onSubmit={() => { setOpen(false); notifyAfterNavigation("Signed out successfully."); }}><button type="submit"><LogOut size={14} aria-hidden="true" /> Sign out</button></form> : <Link href={isAdmin ? "/admin" : "/dashboard"} onClick={() => setOpen(false)}>{isAdmin ? "Admin" : "Dashboard"}</Link>}</> : !signOutAction && <button type="button" onClick={() => { setOpen(false); standalone ? window.location.assign("/?signin=1") : window.dispatchEvent(new Event("little-ninja-open-signin")); }}>Log in</button>}
        </div>}
      </nav>
      <div className="header-actions">
        {accountReady && (account ? (
          <div className="header-account">
            {account.picture ? <img src={account.picture} alt="" /> : <span className="header-account-initial">{account.name.slice(0, 1)}</span>}
            <span className="header-account-details"><strong>{account.name}</strong><small>{account.email}</small></span>
            {signOutAction ? (
              <form action={signOutAction} className="header-signout" onSubmit={() => notifyAfterNavigation("Signed out successfully.")}><button type="submit"><LogOut size={14} aria-hidden="true" /> Sign out</button></form>
            ) : (
              <Link href={isAdmin ? "/admin" : "/dashboard"} className="header-dashboard">{isAdmin ? "Admin" : "Dashboard"}</Link>
            )}
          </div>
        ) : signOutAction ? (
          <form action={signOutAction} className="header-signout" onSubmit={() => notifyAfterNavigation("Signed out successfully.")}><button type="submit"><LogOut size={14} aria-hidden="true" /> Sign out</button></form>
        ) : (
          <button className="header-login" type="button" onClick={() => standalone ? window.location.assign("/?signin=1") : window.dispatchEvent(new Event("little-ninja-open-signin"))}>Log in <ArrowUpRight size={15} /></button>
        ))}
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
