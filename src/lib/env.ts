import { z } from "zod";

const publicEnvironmentSchema = z.object({
  appUrl: z.url(),
});

export function getPublicEnvironment() {
  const candidate =
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000");

  return publicEnvironmentSchema.parse({ appUrl: candidate });
}
