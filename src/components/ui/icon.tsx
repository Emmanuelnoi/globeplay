import type { LucideIcon } from "lucide-react";

interface IconProps {
  icon: LucideIcon;
  size?: number;
  strokeWidth?: number;
}

export function Icon({ icon: Glyph, size = 18, strokeWidth = 1.8 }: IconProps) {
  return <Glyph aria-hidden="true" size={size} strokeWidth={strokeWidth} />;
}
