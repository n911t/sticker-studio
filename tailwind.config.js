/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        ui: ['"Cairo"', '"Tajawal"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        studio: {
          950: '#08090e',
          900: '#0f1119',
          850: '#151824',
          800: '#1c2030',
          700: '#272c42',
          600: '#353c59',
        },
        brand: {
          500: '#7c5cff',
          400: '#987dff',
          cyan: '#22d3ee',
        },
      },
    },
  },
  plugins: [],
};
