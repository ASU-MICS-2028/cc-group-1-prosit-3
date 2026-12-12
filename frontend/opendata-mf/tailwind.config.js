/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('../design/tailwind.preset')],
  content: ['./src/**/*.{ts,tsx}', './public/index.html', '../design/src/**/*.{ts,tsx}'],
  // Scope this remote's utilities to its own pages (App wraps them in .sca-mf), so they can never
  // override the shell's own utilities when both stylesheets are on the page.
  important: '.sca-mf',
  plugins: [],
};
