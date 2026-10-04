import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

export type AccountClient = Pick<SupabaseClient, "auth">;
export type AccountForm = "sign-in" | "sign-up" | "reset";
const emailSchema = z.email("Enter a valid email address.").max(254);
export const newPasswordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "Use no more than 128 characters.");
export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters.")
  .max(40, "Use no more than 40 characters.");

export function accountErrorMessage(error: unknown) {
  if (error instanceof z.ZodError)
    return error.issues[0]?.message ?? "Check the form and try again.";
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? error.code
      : null;
  if (code === "invalid_credentials") return "Email or password is incorrect.";
  if (code === "email_not_confirmed")
    return "Confirm your email before signing in.";
  if (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit"
  )
    return "Too many attempts. Wait a little before trying again.";
  if (code === "weak_password")
    return "Choose a stronger password and try again.";
  if (code === "account_changed")
    return "Your account changed. Reopen the account connection before saving.";
  if (code === "sign_in_required") return "Sign in again before saving.";
  return "The account request couldn’t be completed. Check your connection and try again.";
}

/** Browser presentation only. Server mutations must verify identity separately. */
export async function readAccount(client: AccountClient) {
  const { data, error } = await client.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") throw error;
  if (!data.user) return null;
  const name = displayNameSchema.safeParse(
    data.user.user_metadata.display_name,
  );
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    displayName: name.success ? name.data : "Explorer",
  };
}

export async function submitAccountForm(
  client: AccountClient,
  form: AccountForm,
  email: string,
  password: string,
  origin: string,
) {
  const address = emailSchema.parse(email.trim());
  if (form === "reset") {
    const { error } = await client.auth.resetPasswordForEmail(address, {
      redirectTo: `${origin}/auth/callback?intent=recovery`,
    });
    if (error) throw error;
    return "If this address has an account, a password reset link will arrive shortly.";
  }
  if (form === "sign-up") {
    const { data, error } = await client.auth.signUp({
      email: address,
      password: newPasswordSchema.parse(password),
      options: { emailRedirectTo: `${origin}/auth/callback` },
    });
    if (error) {
      if (error.code === "user_already_exists")
        return "Check your email for the next step, or sign in if you already have an account.";
      throw error;
    }
    return data.session
      ? "You’re signed in. Device history is unchanged; cloud uploads require explicit permission in Account."
      : "Check your email for the next step, or sign in if you already have an account.";
  }
  const { error } = await client.auth.signInWithPassword({
    email: address,
    password: z
      .string()
      .min(1, "Enter your password.")
      .max(1024)
      .parse(password),
  });
  if (error) throw error;
  return "You’re signed in. Device history is unchanged; cloud uploads require explicit permission in Account.";
}

export async function startGoogleSignIn(client: AccountClient, origin: string) {
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error) throw error;
}

async function postAccountUpdate(
  path: string,
  expectedUserId: string,
  value: string,
) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expectedUserId, value }),
  });
  if (!response.ok) {
    if (response.status === 409)
      throw Object.assign(new Error("Account changed"), {
        code: "account_changed",
      });
    if (response.status === 401)
      throw Object.assign(new Error("Sign-in required"), {
        code: "sign_in_required",
      });
    throw new Error("Account update failed");
  }
}

export function updateDisplayName(expectedUserId: string, name: string) {
  return postAccountUpdate(
    "/auth/profile",
    expectedUserId,
    displayNameSchema.parse(name),
  );
}

export function updatePassword(expectedUserId: string, password: string) {
  return postAccountUpdate(
    "/auth/password/update",
    expectedUserId,
    newPasswordSchema.parse(password),
  );
}

export async function signOutThisBrowser(client: AccountClient) {
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw error;
  // Intentionally never reset IndexedDB, localStorage, quiz, or discoveries.
}
