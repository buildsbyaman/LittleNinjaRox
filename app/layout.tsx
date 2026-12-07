import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "LittleNinjaRox — Move, play, explore, grow",
  description:
    "Joyful fitness, active play and confidence-building adventures for children.",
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
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
        {children}
      </body>
    </html>
  );
}
