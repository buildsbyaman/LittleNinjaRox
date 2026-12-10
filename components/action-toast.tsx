"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, CircleAlert, X } from "lucide-react";

type Toast = { message: string; tone: "success" | "error" };
const eventName = "little-ninja-toast";
const flashKey = "little-ninja-flash";

export function notify(message: string, tone: Toast["tone"] = "success") {
  window.dispatchEvent(new CustomEvent<Toast>(eventName, { detail: { message, tone } }));
}

export function notifyAfterNavigation(message: string, tone: Toast["tone"] = "success") {
  sessionStorage.setItem(flashKey, JSON.stringify({ message, tone }));
}

export function ActionToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const pathname = usePathname();
  useEffect(() => {
    const show = (event: Event) => setToast((event as CustomEvent<Toast>).detail);
    window.addEventListener(eventName, show);
    return () => window.removeEventListener(eventName, show);
  }, []);
  useEffect(() => {
    const flash = sessionStorage.getItem(flashKey);
    if (flash) {
      sessionStorage.removeItem(flashKey);
      try { setToast(JSON.parse(flash) as Toast); } catch { /* Ignore invalid saved feedback. */ }
    }
  }, [pathname]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  return <div className="action-toast-region" role="status" aria-live="polite" aria-atomic="true">
    {toast && <div className={`action-toast action-toast-${toast.tone}`}>
      {toast.tone === "success" ? <CheckCircle2 size={19} /> : <CircleAlert size={19} />}
      <span>{toast.message}</span>
      <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={16} /></button>
    </div>}
  </div>;
}
