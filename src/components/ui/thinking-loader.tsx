import { ThinkingOrb } from "thinking-orbs";

type OrbState =
  | "working"
  | "searching"
  | "solving"
  | "listening"
  | "connecting"
  | "weaving"
  | "composing"
  | "breathing"
  | "shaping";

interface ThinkingLoaderProps {
  /** Which thinking-orbs animation to play. Defaults to "searching" (a
   * request in flight reads a lot like a search). */
  state?: OrbState;
  /** thinking-orbs only ships two tuned presets — 20 (inline-text scale) and
   * 64 (chat-avatar scale). There is no arbitrary sizing. */
  size?: 20 | 64;
  label?: string;
  className?: string;
}

/**
 * Consistent loading indicator used everywhere CheckMate needs to show
 * "something is happening in the background" — sending a request,
 * pushing/pulling the sync folder, etc.
 */
export default function ThinkingLoader({
  state = "searching",
  size = 20,
  label,
  className,
}: ThinkingLoaderProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <ThinkingOrb state={state} size={size} />
      {label && <span>{label}</span>}
    </span>
  );
}
