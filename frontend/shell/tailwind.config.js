const path = require('node:path');

// Generate classes for the design kit's UI components that the shell uses (the dropdown).
const designUi = path.join(path.dirname(require.resolve('@smartcity/design/package.json')), 'src/ui.tsx');

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('@smartcity/design/tailwind.preset')],
  content: ['./src/**/*.{ts,tsx}', './public/index.html', designUi],
  plugins: [],
};
