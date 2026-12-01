/** @type {import('tailwindcss').Config} */
const shade = (n) => `rgb(var(--brand-${n}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: shade(50),
          100: shade(100),
          200: shade(200),
          500: shade(500),
          600: shade(600),
          700: shade(700),
          900: shade(900),
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
