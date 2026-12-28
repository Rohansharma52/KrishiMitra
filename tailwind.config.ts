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
      sans: ["Anek Devanagari Variable", "Anek Bangla Variable", "Anek Gurmukhi Variable", "Anek Kannada Variable", "Anek Tamil Variable", "Anek Telugu Variable", "system-ui", "sans-serif"],
      display: ["Anek Devanagari Variable", "Anek Bangla Variable", "Anek Gurmukhi Variable", "Anek Kannada Variable", "Anek Tamil Variable", "Anek Telugu Variable", "system-ui", "sans-serif"],
    },
    fontSize: {
      sm: ["0.9375rem", "1.4"],
      base: ["1.0625rem", "1.5"],
      lg: ["1.3125rem", "1.35"],
      xl: ["1.75rem", "1.2"],
      "2xl": ["clamp(2.25rem, 5vw, 3.25rem)", "1.08"],
      "3xl": ["clamp(3rem, 8.4vw, 6.75rem)", "1"],
    },
    borderRadius: { none: "0", sm: "6px", DEFAULT: "14px", lg: "28px", full: "999px" },
  },
} satisfies Config;
