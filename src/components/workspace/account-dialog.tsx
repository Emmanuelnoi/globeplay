"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";

interface AccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AccountDialog({ open, onOpenChange }: AccountDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <p className="eyebrow">Account / Local-first</p>
        <DialogTitle className="dialog-title">
          Your progress stays yours.
        </DialogTitle>
        <DialogDescription className="dialog-description">
          Accounts and cloud sync arrive in Sprint 6. GlobePlay will remain
          fully usable without signing in, with a clear migration path for local
          progress.
        </DialogDescription>
        <div className="dialog-callout">
          <Icon icon={ShieldCheck} size={20} />
          <p>
            Analytics and error reporting adapters are disabled by default in
            this foundation.
          </p>
        </div>
        <div className="dialog-links">
          <Link href="/privacy">Privacy placeholder</Link>
          <Link href="/accessibility">Accessibility placeholder</Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
