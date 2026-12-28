import type { Config } from "tailwindcss";

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      white: "#fff",
      paper: token("paper"),
      surface: token("surface"),
      sunk: token("sunk"),
      ink: token("ink"),
      soft: token("soft"),
      line: token("line"),
      sarson: token("sarson"),
      "on-sarson": token("on-sarson"),
      neel: token("neel"),
      "on-neel": token("on-neel"),
      khet: token("khet"),
      laal: token("laal"),
      paani: token("paani"),
    },
    fontFamily: {
      sans: ["Mukta", "Noto Sans", "system-ui", "sans-serif"],
      display: ["'Baloo 2'", "Mukta", "system-ui", "sans-serif"],
    },
    fontSize: {
      sm: ["0.9375rem", "1.4"],
      base: ["1.0625rem", "1.55"],
      lg: ["1.25rem", "1.4"],
      xl: ["1.5rem", "1.25"],
      "2xl": ["2rem", "1.15"],
      "3xl": ["clamp(2.25rem, 6vw, 3.5rem)", "1.05"],
    },
    borderRadius: { none: "0", sm: "4px", DEFAULT: "8px", lg: "20px", full: "999px" },
  },
} satisfies Config;
