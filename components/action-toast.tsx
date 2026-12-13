"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, CircleAlert, X } from "lucide-react";

type Toast = { message: string; tone: "success" | "error"; action?: { label: string; href: string } };
type ActiveToast = Toast & { id: number };
const eventName = "little-ninja-toast";
const flashKey = "little-ninja-flash";
const EXIT_MS = 240;

export function notify(message: string, tone: Toast["tone"] = "success", action?: Toast["action"]) {
  window.dispatchEvent(new CustomEvent<Toast>(eventName, { detail: { message, tone, action } }));
}

export function notifyAfterNavigation(message: string, tone: Toast["tone"] = "success") {
  sessionStorage.setItem(flashKey, JSON.stringify({ message, tone }));
}

export function ActionToast() {
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const [leaving, setLeaving] = useState(false);
  const exitTimer = useRef<number | null>(null);
  const nextId = useRef(0);
  const pathname = usePathname();

  const showToast = useCallback((detail: Toast) => {
    if (exitTimer.current) {
      window.clearTimeout(exitTimer.current);
      exitTimer.current = null;
    }
    setLeaving(false);
    nextId.current += 1;
    setToast({ ...detail, id: nextId.current });
  }, []);

  const dismiss = useCallback(() => {
    setLeaving(true);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(() => {
      setToast(null);
      setLeaving(false);
      exitTimer.current = null;
    }, EXIT_MS);
  }, []);

  useEffect(() => {
    const show = (event: Event) => showToast((event as CustomEvent<Toast>).detail);
    window.addEventListener(eventName, show);
    return () => window.removeEventListener(eventName, show);
  }, [showToast]);

  useEffect(() => {
    const flash = sessionStorage.getItem(flashKey);
    if (flash) {
      sessionStorage.removeItem(flashKey);
      try {
        const saved = JSON.parse(flash) as Toast;
        const timer = window.setTimeout(() => showToast(saved), 0);
        return () => window.clearTimeout(timer);
      } catch { /* Ignore invalid saved feedback. */ }
    }
  }, [pathname, showToast]);

  useEffect(() => {
    if (!toast || leaving) return;
    const timer = window.setTimeout(dismiss, toast.action ? 8000 : 4500);
    return () => window.clearTimeout(timer);
  }, [toast, leaving, dismiss]);

  useEffect(() => () => {
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
  }, []);

  return <div className="action-toast-region" role="status" aria-live="polite" aria-atomic="true">
    {toast && <div key={toast.id} className={`action-toast action-toast-${toast.tone}${leaving ? " is-leaving" : ""}`}>
      {toast.tone === "success" ? <CheckCircle2 size={19} /> : <CircleAlert size={19} />}
      <span className="action-toast-content">{toast.message}{toast.action && <a href={toast.action.href}>{toast.action.label}</a>}</span>
      <button type="button" aria-label="Dismiss notification" onClick={dismiss}><X size={16} /></button>
    </div>}
  </div>;
}
