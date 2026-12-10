"use client";

import Script from "next/script";
import { notify, notifyAfterNavigation } from "@/components/action-toast";
import { useCallback, useEffect, useState } from "react";
import { UserRound, LoaderCircle, X } from "lucide-react";

type SignedInUser = { email: string; name: string; picture?: string };
type GoogleCredentialResponse = { credential?: string };

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
          }) => void;
          prompt: () => void;
          renderButton: (element: HTMLElement, options: { type: "standard"; size: "large"; theme: "outline"; text: "signin_with"; shape: "pill" }) => void;
        };
      };
    };
  }
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width="18" height="18">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.9-.4-4.3H24v8.1h11a9.4 9.4 0 0 1-4.1 6.1v5.1h6.6c3.8-3.5 6.1-8.6 6.1-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3C9.2 39.6 16 44 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18Z" />
      <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4 16 4 9.2 8.4 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
    </svg>
  );
}

export function SignInPrompt() {
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [collapsed, setCollapsed] = useState(true);
  const [checkingSession, setCheckingSession] = useState(true);
  const [headerLoginRequested, setHeaderLoginRequested] = useState(false);

  useEffect(() => {
    const open = () => { setHeaderLoginRequested(true); setCollapsed(false); };
    window.addEventListener("little-ninja-open-signin", open);
    if (new URLSearchParams(window.location.search).has("signin")) {
      setCollapsed(false);
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    }
    return () => window.removeEventListener("little-ninja-open-signin", open);
  }, []);

  useEffect(() => {
    const hero = document.querySelector(".hero");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && entry.boundingClientRect.bottom <= 0) {
        setCollapsed(true);
      }
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not restore the saved sign-in.");
        return (await response.json()) as { user: SignedInUser | null };
      })
      .then(({ user }) => {
        if (active) setUser(user);
      })
      .catch(() => {
        if (active) setError("Your saved sign-in could not be loaded. Try refreshing this page.");
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const handleCredential = useCallback(async (credential?: string) => {
    if (!credential) {
      setError("Google didn’t return an account credential. Please try again.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ credential }),
      });
      const result = (await response.json()) as { user?: SignedInUser; error?: string };
      if (!response.ok || !result.user) throw new Error(result.error || "Google sign-in failed. Please try again.");
      setUser(result.user);
      notifyAfterNavigation("Signed in successfully.");
      window.location.assign("/dashboard");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Google sign-in failed. Please try again.";
      setError(message);
      notify(message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user || collapsed || checkingSession) return;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      setError("Google sign-in needs a Google client ID. Add NEXT_PUBLIC_GOOGLE_CLIENT_ID to your app environment.");
      return;
    }

    let active = true;
    let attempts = 0;
    const initialize = () => {
      if (!active || !window.google?.accounts.id) return false;
      try {
        window.google.accounts.id.initialize({ client_id: clientId, callback: (response) => void handleCredential(response.credential) });
      } catch {
        setError(`This site origin is not authorized for Google sign-in. Add ${window.location.origin} to Authorized JavaScript origins for this OAuth client in Google Cloud Console.`);
        return true;
      }
      setReady(true);
      const target = document.getElementById("google-header-login");
      if (target) window.google.accounts.id.renderButton(target, { type: "standard", size: "large", theme: "outline", text: "signin_with", shape: "pill" });
      if (headerLoginRequested) {
        window.google.accounts.id.prompt();
        setHeaderLoginRequested(false);
      }
      return true;
    };
    if (!initialize()) {
      const timer = window.setInterval(() => {
        attempts += 1;
        if (initialize() || attempts >= 50) {
          window.clearInterval(timer);
          if (active && attempts >= 50) setError("Google sign-in couldn’t load. Check your connection and refresh the page.");
        }
      }, 200);
      return () => {
        active = false;
        window.clearInterval(timer);
      };
    }
    return () => {
      active = false;
    };
  }, [handleCredential, user, collapsed, checkingSession, headerLoginRequested]);

  async function signOut() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      setUser(null);
      notify("Signed out successfully.");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not sign out. Please try again.";
      setError(message);
      notify(message, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside className={`signin-prompt${collapsed ? " is-collapsed" : ""}`} aria-label="Google account sign-in">
      {!user && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
      )}
      <div id="google-header-login" className="google-header-login" aria-hidden="true" />
      <button className="signin-collapse" type="button" aria-expanded={!collapsed} aria-controls="signin-panel" aria-label={collapsed ? "Open sign-in" : "Close sign-in"} onClick={() => setCollapsed(!collapsed)}>
        {collapsed ? <UserRound size={16} /> : <X size={16} />}
      </button>
      <div id="signin-panel" className="signin-prompt-content" inert={collapsed}>
      {user ? (
        <>
          <div className="signin-avatar" aria-hidden="true">
            {user.picture ? <img src={user.picture} alt="" /> : user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="signin-prompt-copy signin-account" aria-live="polite">
            <strong>Welcome, {user.name}</strong>
            <a href="/dashboard" style={{ textDecoration: "underline" }}>Parent dashboard</a>
          </div>
          <button className="signin-logout" type="button" disabled={loading} onClick={() => void signOut()}>
            {loading ? "Signing out…" : "Sign out"}
          </button>
        </>
      ) : (
        <>
          <div className="signin-prompt-copy">
            <strong>Parent sign-in</strong>
          </div>
          <button
            className="signin-google-button"
            type="button"
            disabled={checkingSession || !ready || loading}
            onClick={() => {
              setError("");
              window.google?.accounts.id.prompt();
            }}
          >
            {loading ? <LoaderCircle size={17} className="animate-spin" /> : <GoogleMark />}
            {loading ? "Signing in…" : ready ? "Sign in with Google" : "Loading…"}
          </button>
          {error && <p className="signin-prompt-error" role="status">{error}</p>}
        </>
      )}
      {user && error && <p className="signin-prompt-error" role="status">{error}</p>}
      </div>
    </aside>
  );
}
