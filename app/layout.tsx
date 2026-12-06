import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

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
    <html lang="en" className="bg-background">
      <body className={`${geist.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
