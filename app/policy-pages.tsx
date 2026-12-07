import type { ReactNode } from "react";
import { SiteLayout } from "@/components/site/site-layout";

export function PolicyPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <SiteLayout standalone>
      <article className="policy-card">
        <header className="policy-title">
          <h1>{title}</h1>
          <p>Last updated {updated}</p>
        </header>
        <div className="policy-content">{children}</div>
        <p className="policy-contact">Questions about this policy? Contact the LittleNinjaRox team through the contact details shared with your program.</p>
      </article>
    </SiteLayout>
  );
}
