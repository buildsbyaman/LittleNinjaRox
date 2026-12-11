"use client";

import Script from "next/script";
import { notify, notifyAfterNavigation } from "@/components/action-toast";
import { useCallback, useEffect, useState } from "react";
import { UserRound, X } from "lucide-react";
import { withMinimumRequestTime } from "@/lib/minimum-request-time";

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
          renderButton: (element: HTMLElement, options: { type: "standard"; size: "large"; theme: "outline"; text: "signin_with"; shape: "pill" }) => void;
        };
      };
    };
  }
}

export function SignInPrompt() {
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [collapsed, setCollapsed] = useState(true);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const open = () => { setCollapsed(false); };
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
      const response = await withMinimumRequestTime(() => fetch("/api/auth/google", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ credential }),
      }));
      const result = (await response.json()) as { user?: SignedInUser; error?: string };
      if (!response.ok || !result.user) throw new Error(result.error || "Google sign-in failed. Please try again.");
      notifyAfterNavigation("Signed in successfully.");
      window.location.assign("/dashboard");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Google sign-in failed. Please try again.";
      setError(message);
      notify(message, "error");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user || checkingSession) return;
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
  }, [handleCredential, user, checkingSession]);

  if (user) return null;

  return (
    <aside className={`signin-prompt${collapsed ? " is-collapsed" : ""}`} aria-label="Google account sign-in">
      {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
      )}
      <button className="signin-collapse" type="button" aria-expanded={!collapsed} aria-controls="signin-panel" aria-label={collapsed ? "Open sign-in" : "Close sign-in"} onClick={() => setCollapsed(!collapsed)}>
        {collapsed ? <UserRound size={16} /> : <X size={16} />}
      </button>
      <div id="signin-panel" className="signin-prompt-content" inert={collapsed}>
        <div className="signin-prompt-copy">
          <strong>Parent sign-in</strong>
        </div>
        <div className="signin-google-slot">
          <div id="google-header-login" hidden={loading || !ready || !!error} />
          {(loading || !ready) && !error && (
            <span className="signin-status" role="status">
              {loading ? "Signing in…" : "Loading Google Sign-In…"}
            </span>
          )}
        </div>
        {error && <p className="signin-prompt-error" role="status">{error}</p>}
      </div>
    </aside>
  );
}
