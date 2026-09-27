import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border font-mono text-xs font-medium uppercase tracking-[0.08em] transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        primary:
          "border-accent bg-accent px-4 text-inverse hover:border-accent-hover hover:bg-accent-hover",
        secondary:
          "border-border bg-surface px-4 text-foreground hover:border-border-strong hover:bg-surface-hover",
        ghost:
          "border-transparent bg-transparent px-3 text-muted hover:bg-surface-hover hover:text-foreground",
      },
      size: {
        default: "h-11",
        icon: "size-11 p-0",
      },
    },
    defaultVariants: { variant: "secondary", size: "default" },
  },
);

interface ButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  asChild,
  className,
  variant,
  size,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
