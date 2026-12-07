import type { Metadata, Viewport } from "next";
import { homeDescription, homeTitle, siteName, siteOrigin } from "@/lib/site-seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: { default: `${homeTitle} · ${siteName}`, template: `%s · ${siteName}` },
  description: homeDescription,
  icons: {
    icon: "/logo.svg",
  },
};
export const viewport: Viewport = { themeColor: "#f2f2f2" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="bg-background" suppressHydrationWarning>
      <body className="font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
