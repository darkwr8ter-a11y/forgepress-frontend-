import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          50: "#FDFCF9",
          100: "#F6F4EF",
          200: "#ECE8DF",
          300: "#DDD7C9",
          400: "#C5BCAE",
        },
        ink: {
          950: "#111317",
          900: "#181B20",
          800: "#262B33",
          700: "#3C434F",
          500: "#636B78",
          400: "#8A92A0",
        },
        forest: {
          950: "#12211D",
          900: "#1A302A",
          800: "#24433B",
          700: "#2F584D",
          100: "#E4EFEA",
        },
        signal: {
          500: "#D9532F",
          600: "#BF4322",
          700: "#9E351A",
          100: "#FBECE7",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(17, 19, 23, 0.05), 0 4px 16px rgba(17, 19, 23, 0.04)",
        elevated: "0 10px 30px -10px rgba(17, 19, 23, 0.14)",
      },
    },
  },
  plugins: [],
};

export default config;

