import type { MetadataRoute } from "next";
import { publicPages, siteUrl } from "@/lib/site-seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.values(publicPages).map(({ path }) => ({ url: siteUrl(path) }));
}
