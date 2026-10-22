"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRef, type RefObject } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

const AccountPanel = dynamic(
  () =>
    import("../account/account-panel").then((module) => module.AccountPanel),
  {
    loading: () => <p role="status">Loading account controls…</p>,
  },
);

const Passport = dynamic(
  () => import("../account/passport").then((module) => module.Passport),
  {
    loading: () => <p role="status">Loading Passport…</p>,
  },
);

interface AccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
  view: "account" | "passport";
  onViewChange: (view: "account" | "passport") => void;
  passportSource?: "device" | "account";
}

export function AccountDialog({
  open,
  onOpenChange,
  returnFocusRef,
  view,
  onViewChange,
  passportSource,
}: AccountDialogProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  function changeView(value: "account" | "passport") {
    onViewChange(value);
    requestAnimationFrame(() => titleRef.current?.focus());
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onViewChange("account");
        onOpenChange(value);
      }}
    >
      <DialogContent
        className="account-dialog"
        data-view={view}
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef?.current;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
      >
        <DialogTitle
          className={view === "account" ? "sr-only" : "dialog-title"}
          ref={titleRef}
          tabIndex={-1}
        >
          {view === "account" ? "Account" : "Passport"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Sign in or manage your account. Your progress stays on this device
          unless you enable sync.
        </DialogDescription>
        {open ? (
          view === "account" ? (
            <AccountPanel />
          ) : (
            <Passport
              initialSource={passportSource}
              onOpenAccount={() => changeView("account")}
            />
          )
        ) : null}
        <div className="account-dialog-footer">
          {view === "passport" ? (
            <button
              className="account-text-action"
              type="button"
              onClick={() => changeView("account")}
            >
              Back to account
            </button>
          ) : null}
          <details className="account-more" key={view}>
            <summary>More</summary>
            <div className="dialog-links">
              {view === "account" ? (
                <button
                  className="account-text-action"
                  type="button"
                  onClick={() => changeView("passport")}
                >
                  Passport
                </button>
              ) : null}
              <Link href="/privacy">Privacy</Link>
              <Link href="/accessibility">Accessibility</Link>
            </div>
          </details>
        </div>
      </DialogContent>
    </Dialog>
  );
}
