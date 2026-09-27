import type { MetadataRoute } from "next";

import { getPublicEnvironment } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const { appUrl } = getPublicEnvironment();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/component-lab", "/offline"],
    },
    sitemap: `${appUrl}/sitemap.xml`,
  };
}
