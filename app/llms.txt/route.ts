import { homeDescription, publicPages, siteName, siteUrl } from "@/lib/site-seo";

export const dynamic = "force-static";

export function GET() {
  const links = Object.values(publicPages).map(
    ({ label, path, description }) => `- [${label}](${siteUrl(path)}): ${description}`,
  );

  return new Response(
    [`# ${siteName}`, "", `> ${homeDescription}`, "", "## Public pages", "", ...links, ""].join("\n"),
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
