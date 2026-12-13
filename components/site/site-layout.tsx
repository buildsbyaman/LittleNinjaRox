import type { ReactNode } from "react";
import { SignInPrompt } from "../sign-in-prompt";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

export function SiteLayout({
  children,
  standalone = false,
  withSignIn = false,
}: {
  children: ReactNode;
  standalone?: boolean;
  withSignIn?: boolean;
}) {
  return (
    <main className="site-shell">
      <SiteHeader standalone={standalone} />
      <span className="section-anchor" id="top" />
      {children}
      <SiteFooter standalone={standalone} />
      {(!standalone || withSignIn) && <SignInPrompt />}
    </main>
  );
}
