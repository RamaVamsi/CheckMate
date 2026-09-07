import { ReactNode } from "react";
import { BorderBeam } from "border-beam";

interface BorderBeamFieldProps {
  children: ReactNode;
  /** Whether the animated beam is currently playing. Keep this tied to a real
   * signal (focus, in-flight request, fresh response) rather than always-on,
   * so the effect reads as feedback instead of decoration. */
  active?: boolean;
  size?: "sm" | "md" | "line" | "pulse-outside" | "pulse-inner";
  colorVariant?: "colorful" | "mono" | "ocean" | "sunset";
  strength?: number;
}

/**
 * Thin wrapper around the `border-beam` package so every place in CheckMate
 * that wants the animated border (the URL/search bar, the response panel)
 * configures it the same way instead of every call site re-picking presets.
 *
 * Pass a single child with its own sizing/layout classes already applied —
 * border-beam auto-detects that child's border-radius and doesn't itself
 * take part in the surrounding flex layout, so layout (flex/width) belongs
 * on a wrapper at the call site, not here.
 */
export default function BorderBeamField({
  children,
  active = true,
  size = "line",
  colorVariant = "mono",
  strength = 0.8,
}: BorderBeamFieldProps) {
  return (
    <BorderBeam active={active} size={size} colorVariant={colorVariant} strength={strength} theme="auto">
      {children}
    </BorderBeam>
  );
}
