"use client";
import { useState } from "react";
import { DevicePassport } from "./device-passport";
import { AccountProgress } from "./account-progress";
import { useAccount } from "./use-account";
import { AccountPrompt } from "./account-prompt";

export function Passport({ onOpenAccount }: { onOpenAccount?: () => void }) {
  const account = useAccount();
  const [source, setSource] = useState<"device" | "account">("device");
  const verified = account.status === "ready" && account.user && account.client;
  return (
    <section aria-label="Passport sources">
      {onOpenAccount ? (
        <AccountPrompt context="passport" onOpenAccount={onOpenAccount} />
      ) : null}
      <div
        className="account-form-options"
        role="group"
        aria-label="Progress source"
      >
        <button
          type="button"
          aria-pressed={source === "device"}
          onClick={() => setSource("device")}
        >
          Device
        </button>
        <button
          type="button"
          aria-pressed={source === "account"}
          disabled={!verified}
          onClick={() => setSource("account")}
        >
          Account
        </button>
      </div>
      {source === "device" ? (
        <DevicePassport />
      ) : verified ? (
        <AccountProgress
          key={account.user!.id}
          ownerId={account.user!.id}
          client={account.client!}
          passportOnly
        />
      ) : (
        <p role="status">
          Sign in and verify your account to view its Passport. Device progress
          remains available.
        </p>
      )}
    </section>
  );
}
