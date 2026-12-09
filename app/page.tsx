import type { Metadata } from "next";
import { ClubSite } from "@/components/club-site";
import { homeDescription, homeTitle, siteName, siteUrl } from "@/lib/site-seo";

const canonical = siteUrl("/");
const title = `${homeTitle} · ${siteName}`;
const preview = { url: "/tennis-hero-kids.webp", alt: "A child playing tennis outdoors" };

export const metadata: Metadata = {
  title: { absolute: siteName },
  alternates: { canonical },
  openGraph: {
    type: "website",
    url: canonical,
    siteName,
    title,
    description: homeDescription,
    images: [preview],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: homeDescription,
    images: [preview],
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": siteUrl("/#organization"),
      name: siteName,
      url: canonical,
      logo: siteUrl("/logo.webp"),
      description: homeDescription,
    },
    {
      "@type": "WebSite",
      "@id": siteUrl("/#website"),
      name: siteName,
      url: canonical,
      inLanguage: "en",
      publisher: { "@id": siteUrl("/#organization") },
    },
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <ClubSite />
    </>
  );
}
