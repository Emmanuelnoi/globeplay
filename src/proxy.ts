import type { NextRequest } from "next/server";
import { refreshAuthSession } from "@/lib/auth/request";

export function proxy(request: NextRequest) {
  return refreshAuthSession(request);
}

export const config = { matcher: ["/", "/auth/:path*"] };
