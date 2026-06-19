import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: "hsl(var(--card))",
        "card-foreground": "hsl(var(--card-foreground))",
        primary: "hsl(var(--primary))",
        "primary-foreground": "hsl(var(--primary-foreground))",
        secondary: "hsl(var(--secondary))",
        "secondary-foreground": "hsl(var(--secondary-foreground))",
        muted: "hsl(var(--muted))",
        "muted-foreground": "hsl(var(--muted-foreground))",
        accent: "hsl(var(--accent))",
        "accent-foreground": "hsl(var(--accent-foreground))",
        border: "hsl(var(--border))",
        success: "#10B981",
        warning: "#F59E0B",
        danger: "#EF4444",
        navy: "hsl(var(--navy))",
        violet: "hsl(var(--violet))"
      },
      boxShadow: {
        panel: "0 20px 50px rgba(18, 58, 114, 0.12)",
        soft: "0 10px 30px rgba(209, 167, 42, 0.16)"
      },
      borderRadius: {
        xl2: "1.5rem"
      },
      backgroundImage: {
        "page-glow":
          "radial-gradient(circle at top left, rgba(209,167,42,0.18), transparent 28%), radial-gradient(circle at top right, rgba(18,58,114,0.12), transparent 24%)"
      }
    }
  },
  plugins: []
};

export default config;
