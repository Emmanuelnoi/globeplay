import { z } from "zod";

const publicEnvironmentSchema = z.object({
  appUrl: z.url(),
});

export function getPublicEnvironment() {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const candidate =
    configuredUrl ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000");
  const normalizedUrl = /^https?:\/\//i.test(candidate)
    ? candidate
    : `https://${candidate}`;

  return publicEnvironmentSchema.parse({ appUrl: normalizedUrl });
}
