/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('../design/tailwind.preset')],
  content: ['./src/**/*.{ts,tsx}', './public/index.html'],
  plugins: [],
};
