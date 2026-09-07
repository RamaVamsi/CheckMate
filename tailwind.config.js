/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  // Preflight is disabled on purpose: CheckMate already ships a complete
  // hand-built design system (see src/styles.css) with its own reset and
  // CSS variables for theming. We only want Tailwind's utility classes
  // (for the new shadcn/ui + border-beam/thinking-orbs wiring) without it
  // clobbering existing component styles.
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        app: "var(--bg-app)",
        panel: "var(--bg-panel)",
        input: "var(--bg-input)",
        hover: "var(--bg-hover)",
        border: "var(--border)",
        "border-subtle": "var(--border-subtle)",
        accent: "var(--accent)",
        "text-primary": "var(--text-primary)",
        "text-secondary": "var(--text-secondary)",
        "text-muted": "var(--text-muted)",
        danger: "var(--danger)",
      },
      borderRadius: {
        DEFAULT: "6px",
      },
    },
  },
  plugins: [],
};
