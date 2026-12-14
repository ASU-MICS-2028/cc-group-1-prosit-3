/**
 * SmartCity Accra design tokens, from the team's brand kit (BRAND-AND-INTEGRATION.md). Shared by the shell and every
 * micro-frontend through `presets: [require('@smartcity/design/tailwind.preset')]`.
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  theme: {
    extend: {
      colors: {
        ink: '#1E1E2D',
        muted: '#686D76',
        raised: '#F4F4F4',
        line: '#E8E8EC',
        brand: { DEFAULT: '#0066FF', dark: '#0052CC', tint: '#E6F0FF', soft: '#7EAEFF' },
        hero: { DEFAULT: '#25253D', line: '#2A2C3C', muted: '#A2A2A7', text: '#D4D4DC', raised: '#3A3A55' },
        good: { DEFAULT: '#13703A', bg: '#E3F5EA' },
        watch: { DEFAULT: '#8A4B00', bg: '#FFF1D6', dot: '#C77700' },
        act: { DEFAULT: '#B0122A', bg: '#FDE4E6' },
      },
      fontFamily: {
        sans: ['Poppins', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'Menlo', 'monospace'],
      },
      borderRadius: { card: '25px', btn: '16px' },
    },
  },
};
