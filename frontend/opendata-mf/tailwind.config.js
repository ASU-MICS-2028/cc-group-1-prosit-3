const path = require('node:path');

// Scan the shared kit's components so their classes are generated in this app's stylesheet.
const designContent = path.join(path.dirname(require.resolve('@smartcity/design/package.json')), 'src/**/*.{ts,tsx}');

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('@smartcity/design/tailwind.preset')],
  content: ['./src/**/*.{ts,tsx}', './public/index.html', designContent],
  // Scope this remote's utilities to its own pages (App wraps them in .sca-mf), so they can never
  // override the shell's own utilities when both stylesheets are on the page.
  important: '.sca-mf',
  plugins: [],
};
