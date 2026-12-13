export const siteName = "LittleNinjaRox";
export const siteOrigin = "https://www.littleninjarox.in";
export const homeTitle = "Outdoor Adventure & Fitness Camps for Kids";
export const homeDescription =
  "LittleNinjaRox offers outdoor adventure camps for kids, with obstacle challenges, active play, and sports like football, cricket, running, and tennis.";

export const publicPages = {
  home: { path: "/", label: "Home", description: homeDescription },
  events: { path: "/events", label: "Events", description: "Explore current and past LittleNinjaRox events for children." },
  privacy: {
    path: "/privacy-policy",
    label: "Privacy Policy",
    description: "How LittleNinjaRox handles information shared by parents and families.",
  },
  terms: {
    path: "/terms-of-service",
    label: "Terms of Service",
    description: "Terms for using LittleNinjaRox programs and online services.",
  },
} as const;

export function siteUrl(path: string) {
  return new URL(path, siteOrigin).href;
}
