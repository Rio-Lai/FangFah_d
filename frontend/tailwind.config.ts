import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: "var(--forest)",
        "forest-2": "var(--forest-2)",
        "forest-3": "var(--forest-3)",
        gold: "var(--gold)",
        "gold-deep": "var(--gold-deep)",
        cream: "var(--cream)",
        paper: "var(--paper)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        leaf: "var(--leaf)",
        fire: "var(--fire)",
      },
      borderRadius: { card: "var(--card-radius)" },
    },
  },
  plugins: [],
} satisfies Config;
