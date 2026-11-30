module.exports = {
  content: ["./src/**/*.{html,js}"],
  theme: {
    extend: {
      colors: {
        brand: "#F52800",
        blue: {
          50: "#f6f6f5", 100: "#ebebea", 200: "#d6d6d4", 300: "#b8b8b5", 400: "#8a8a86",
          500: "#55554f", 600: "#1c1c1a", 700: "#111110", 800: "#0b0b0a", 900: "#000000"
        }
      },
      fontFamily: {
        sans: ['"Work Sans"', "system-ui", "-apple-system", '"Segoe UI"', "sans-serif"],
        display: ["Outfit", '"Work Sans"', "system-ui", "sans-serif"]
      }
    }
  }
};
