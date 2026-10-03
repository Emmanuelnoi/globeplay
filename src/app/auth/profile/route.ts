import type { NextRequest } from "next/server";
import { mutateAccount } from "@/lib/auth/mutation";
export function POST(request: NextRequest) {
  return mutateAccount(request, "display-name");
}
