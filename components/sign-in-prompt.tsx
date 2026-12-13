"use client";

import Script from "next/script";
import { notify } from "@/components/action-toast";
import { PENDING_REGISTER_EVENT_KEY } from "@/lib/registration-intent";
import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
import { withMinimumRequestTime } from "@/lib/minimum-request-time";
import styles from "./sign-in-prompt.module.css";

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
  const [open, setOpen] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener("little-ninja-open-signin", handleOpen);
    if (new URLSearchParams(window.location.search).has("signin")) {
      const timer = window.setTimeout(handleOpen, 0);
      window.history.replaceState(null, "", window.location.pathname + window.location.hash);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener("little-ninja-open-signin", handleOpen);
      };
    }
    return () => window.removeEventListener("little-ninja-open-signin", handleOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading]);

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
        if (active) notify("Your saved sign-in could not be loaded. Try refreshing this page.", "error");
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
      notify("Google didn’t return an account credential. Please try again.", "error");
      return;
    }

    setLoading(true);
    try {
      const response = await withMinimumRequestTime(() => fetch("/api/auth/google", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ credential }),
      }));
      const result = (await response.json()) as {
        user?: SignedInUser;
        isAdmin?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!response.ok || !result.user) throw new Error(result.error || "Google sign-in failed. Please try again.");

      setUser(result.user);
      setLoading(false);
      setOpen(false);
      window.dispatchEvent(
        new CustomEvent("little-ninja-auth-changed", {
          detail: { user: result.user, isAdmin: Boolean(result.isAdmin) },
        }),
      );

      const pendingEvent = sessionStorage.getItem(PENDING_REGISTER_EVENT_KEY);
      if (pendingEvent && !result.isAdmin) {
        notify("Signed in! Complete your event registration.");
      } else {
        notify("Signed in successfully.");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Google sign-in failed. Please try again.";
      notify(message, "error");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user || checkingSession) return;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      notify("Google sign-in is not configured right now.", "error");
      return;
    }

    let active = true;
    let attempts = 0;
    const initialize = () => {
      if (!active || !window.google?.accounts.id) return false;
      try {
        window.google.accounts.id.initialize({ client_id: clientId, callback: (response) => void handleCredential(response.credential) });
      } catch {
        notify("Google sign-in could not be initialized on this origin.", "error");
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
          if (active && attempts >= 50) notify("Google sign-in couldn’t load. Check your connection and refresh the page.", "error");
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
    <>
      {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && (
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
      )}
      <div
        className={`signin-modal-backdrop${open ? " is-open" : ""}`}
        aria-hidden={!open}
        inert={!open}
        onClick={(event) => {
          if (event.target === event.currentTarget && !loading) setOpen(false);
        }}
      >
        <aside
          id="signin-panel"
          className="signin-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="signin-modal-title"
        >
          <button
            className="signin-modal-close"
            type="button"
            aria-label="Close sign-in"
            disabled={loading}
            onClick={() => setOpen(false)}
          >
            <X size={16} />
          </button>
          <div className="signin-modal-badge">
            <img src="/logo.svg" alt="" width={68} height={68} />
          </div>
          <div className="signin-modal-copy">
            <h2 id="signin-modal-title">Welcome back</h2>
            <p>
              Sign in with Google to manage child profiles, register for events,
              and stay updated.
            </p>
          </div>
          <div className="signin-google-slot">
            <div id="google-header-login" hidden={loading || !ready} />
            {(loading || !ready) && (
              <span className={styles.status} role="status">
                {loading ? <><LoaderCircle size={18} className={styles.statusSpinner} aria-hidden="true" /><span className="sr-only">Signing in…</span></> : "Loading Google Sign-In…"}
              </span>
            )}
          </div>
          <p className="signin-modal-note">
            No password needed — you’ll stay right on this page.
          </p>
        </aside>
      </div>
    </>
  );
}
