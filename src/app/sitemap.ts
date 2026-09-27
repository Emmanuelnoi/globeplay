import type { MetadataRoute } from "next";

import { getPublicEnvironment } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const { appUrl } = getPublicEnvironment();
  return [{ url: appUrl, changeFrequency: "weekly", priority: 1 }];
}
