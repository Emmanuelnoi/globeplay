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
          GlobePlay works without signing in. Your learning progress stays on
          this device unless you choose to connect an account.
        </DialogDescription>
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
