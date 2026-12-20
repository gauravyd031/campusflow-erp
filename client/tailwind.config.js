const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: token("background"),
        foreground: token("foreground"),
        card: token("card"),
        "card-foreground": token("foreground"),
        popover: token("card"),
        "popover-foreground": token("foreground"),
        muted: token("muted"),
        "muted-foreground": token("muted-foreground"),
        border: token("border"),
        input: token("border"),
        ring: token("ring"),
        primary: {
          DEFAULT: token("primary"),
          foreground: token("primary-foreground"),
          end: token("primary-end")
        },
        accent: {
          DEFAULT: token("accent"),
          foreground: token("accent-foreground")
        },
        success: token("success"),
        warning: token("warning"),
        danger: token("danger"),
        info: token("info")
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        heading: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"]
      },
      borderRadius: {
        card: "var(--radius-card)",
        control: "var(--radius-control)"
      },
      boxShadow: {
        card: "var(--shadow-card)",
        raised: "var(--shadow-raised)"
      },
      backgroundImage: {
        brand: "linear-gradient(120deg, rgb(var(--primary)), rgb(var(--primary-end)))"
      }
    }
  },
  plugins: []
};
