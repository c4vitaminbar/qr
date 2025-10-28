/** @type {import("tailwindcss").Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#ff6b2b",
          light: "#ff8c5a",
          dark: "#e05a1f",
        },
        secondary: {
          DEFAULT: "#2bff6b",
          light: "#5aff8c",
          dark: "#1fe05a",
        },
        surface: {
          DEFAULT: "#1a1a1a",
          light: "#2a2a2a",
          softer: "#141414",
        },
      },
      fontFamily: {
        sans: ["var(--font-orbitron)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
