import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg:      { DEFAULT: "#f5f7ff", 1: "#eef2ff", 2: "#e4eaff", 3: "#d9e2ff" },
        surface: { DEFAULT: "#ffffff", 2: "#eef2ff" },
        ink:     { DEFAULT: "#0f172a", 2: "#475569", 3: "#94a3b8" },
        blue:    { DEFAULT: "#2563eb", lt: "#dbeafe", dark: "#1d4ed8" },
        violet:  { DEFAULT: "#7c3aed", lt: "#ede9fe", dark: "#6d28d9" },
        yellow:  { DEFAULT: "#eab308", lt: "#fef9c3", dark: "#ca8a04" },
        accent:  { DEFAULT: "#2563eb", light: "#dbeafe" },
        ok:      { DEFAULT: "#16a34a", lt: "#dcfce7" },
        warn:    { DEFAULT: "#d97706", lt: "#fef3c7" },
        danger:  { DEFAULT: "#dc2626", lt: "#fee2e2" },
        line:    "#dae2ff",
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
      fontSize:   { "2xs": ["10px", "14px"] },
    },
  },
  plugins: [],
};

export default config;
