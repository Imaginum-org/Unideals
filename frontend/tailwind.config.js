/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // Big monitors (27"+): the page widens and grids add columns here.
      // Named wide/ultra (not 3xl/4xl): auth pages already carry inert 3xl:
      // classes that were never wired up, and shouldn't change silently.
      screens: { wide: "1920px", ultra: "2400px" },
      textColor: ["selection"],
      // Night Deals palette (index.css: --nd-*). Navy in dark mode, soft
      // white in light mode, so night screens follow the theme with one class.
      colors: {
        nd: {
          page: "rgb(var(--nd-page) / <alpha-value>)",
          deep: "rgb(var(--nd-deep) / <alpha-value>)",
          field: "rgb(var(--nd-field) / <alpha-value>)",
          surface: "rgb(var(--nd-surface) / <alpha-value>)",
          surface2: "rgb(var(--nd-surface2) / <alpha-value>)",
          raised: "rgb(var(--nd-raised) / <alpha-value>)",
          raised2: "rgb(var(--nd-raised2) / <alpha-value>)",
          selected: "rgb(var(--nd-selected) / <alpha-value>)",
          line: "rgb(var(--nd-line) / <alpha-value>)",
          line2: "rgb(var(--nd-line2) / <alpha-value>)",
          line3: "rgb(var(--nd-line3) / <alpha-value>)",
          ink: "rgb(var(--nd-ink) / <alpha-value>)",
          ink2: "rgb(var(--nd-ink2) / <alpha-value>)",
          ink3: "rgb(var(--nd-ink3) / <alpha-value>)",
          muted: "rgb(var(--nd-muted) / <alpha-value>)",
          faint: "rgb(var(--nd-faint) / <alpha-value>)",
          accent: "rgb(var(--nd-accent) / <alpha-value>)",
          tint: "rgb(var(--nd-tint) / <alpha-value>)",
        },
      },
      fontFamily: {
        figtree: ["Figtree", "sans-serif"],
        inter: ["Inter", "sans-serif"],
      },
      listStyleType: {
        alpha: "lower-alpha",
      },
    },
  },
  plugins: [],
};
