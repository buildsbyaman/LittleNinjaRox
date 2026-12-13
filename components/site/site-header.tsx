"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, LogOut, Menu, X } from "lucide-react";
import { Brand } from "./brand";
import { notifyAfterNavigation } from "@/components/action-toast";

type HeaderAccount = { name: string; email: string; picture?: string };

export function SiteHeader({ standalone = false, initialAccount = null, signOutAction }: { standalone?: boolean; initialAccount?: HeaderAccount | null; signOutAction?: () => Promise<void> } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<HeaderAccount | null>(initialAccount);
  const [accountReady, setAccountReady] = useState(Boolean(initialAccount));
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setOpen(false);
    setAccount(null);
    setIsAdmin(false);
    setAccountReady(true);
    notifyAfterNavigation("You’ve been signed out.");
    void fetch("/api/auth/logout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })
      .catch(() => undefined)
      .finally(() => window.location.replace("/"));
  }

  const signOutButton = <button type="button" onClick={signOut} disabled={signingOut}><LogOut size={14} aria-hidden="true" /> {signingOut ? "Signing out…" : "Sign out"}</button>;

  useEffect(() => {
    if (signOutAction) return;
    const controller = new AbortController();
    fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: { user: typeof account; isAdmin?: boolean }) => {
        setAccount(data.user);
        setIsAdmin(Boolean(data.isAdmin));
      })
      .catch((error) => { if (!controller.signal.aborted) console.warn("Account status could not be loaded", error); })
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
        <Link onClick={() => setOpen(false)} href="/events" aria-current={pathname === "/events" ? "page" : undefined}>
          Live events
        </Link>
        {accountReady && <div className="mobile-account">
          {account ? <><span>{account.name} · {account.email}</span>{signOutAction ? <div className="header-signout">{signOutButton}</div> : <Link href={isAdmin ? "/admin" : "/dashboard"} onClick={() => setOpen(false)}>{isAdmin ? "Admin" : "Dashboard"}</Link>}</> : !signOutAction && <button type="button" onClick={() => { setOpen(false); if (standalone) router.push("/?signin=1"); else window.dispatchEvent(new Event("little-ninja-open-signin")); }}>Log in</button>}
        </div>}
      </nav>
      <div className="header-actions">
        {accountReady && (account ? (
          <div className="header-account">
            {account.picture ? <img src={account.picture} alt="" /> : <span className="header-account-initial">{account.name.slice(0, 1)}</span>}
            <span className="header-account-details"><strong>{account.name}</strong><small>{account.email}</small></span>
            {signOutAction ? (
              <div className="header-signout">{signOutButton}</div>
            ) : (
              <Link href={isAdmin ? "/admin" : "/dashboard"} className="header-dashboard">{isAdmin ? "Admin" : "Dashboard"}</Link>
            )}
          </div>
        ) : signOutAction ? (
          <div className="header-signout">{signOutButton}</div>
        ) : (
          <button className="header-login" type="button" onClick={() => standalone ? router.push("/?signin=1") : window.dispatchEvent(new Event("little-ninja-open-signin"))}>Log in <ArrowUpRight size={15} /></button>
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
