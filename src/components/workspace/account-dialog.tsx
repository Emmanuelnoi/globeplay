"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, type RefObject } from "react";
import { ShieldCheck } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";

const AccountPanel = dynamic(
  () =>
    import("../account/account-panel").then((module) => module.AccountPanel),
  {
    loading: () => <p role="status">Loading account controls…</p>,
  },
);

const DevicePassport = dynamic(
  () =>
    import("../account/device-passport").then(
      (module) => module.DevicePassport,
    ),
  {
    loading: () => <p role="status">Loading Passport…</p>,
  },
);

interface AccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

export function AccountDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: AccountDialogProps) {
  const [view, setView] = useState<"account" | "passport">("account");
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) setView("account");
        onOpenChange(value);
      }}
    >
      <DialogContent
        className="account-dialog"
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef?.current;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
      >
        <p className="eyebrow">Account / Local-first</p>
        <DialogTitle className="dialog-title">
          Account &amp; Passport
        </DialogTitle>
        <DialogDescription className="dialog-description">
          Explore and play without signing in. Your learning progress is saved
          on this device.
        </DialogDescription>
        <div
          className="account-view-options account-form-options"
          role="group"
          aria-label="Account views"
        >
          <button
            type="button"
            aria-pressed={view === "account"}
            onClick={() => setView("account")}
          >
            Account
          </button>
          <button
            type="button"
            aria-pressed={view === "passport"}
            onClick={() => setView("passport")}
          >
            Passport
          </button>
        </div>
        {open ? (
          view === "account" ? (
            <AccountPanel />
          ) : (
            <DevicePassport />
          )
        ) : null}
        <div className="dialog-callout">
          <Icon icon={ShieldCheck} size={20} />
          <p>Optional diagnostics stay off unless you choose to share them.</p>
        </div>
        <div className="dialog-links">
          <Link href="/privacy">Privacy</Link>
          <Link href="/accessibility">Accessibility</Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
