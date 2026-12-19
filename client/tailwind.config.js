/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Awin-like network palette (2026-12-19): deep navy + orange.
           brand/forest/accent names kept so every existing page
           (shop, dashboard, admin, USA) recolors into the new UI
           without touching its data or logic. */
        brand: {
          50: '#fff4ed', 100: '#ffe6d5', 200: '#ffd0ae', 300: '#ffab73', 400: '#ff7a29',
          500: '#f96302', 600: '#e04e00', 700: '#c2410c', 800: '#13294f', 900: '#0b1e3a'
        },
        forest: {
          50: '#eef2f8', 100: '#dbe4f2', 600: '#f96302', 700: '#1d3a6b', 800: '#13294f', 900: '#0b1e3a', 950: '#07142a'
        },
        accent: {
          50: '#fff4ed', 100: '#ffe6d5', 200: '#ffd0ae', 400: '#ff7a29', 500: '#f96302', 600: '#e04e00', 700: '#c2410c'
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        bangla: ['Hind Siliguri', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1.25rem' },
      boxShadow: {
        card: '0 1px 2px rgba(11,30,58,.06), 0 1px 3px rgba(11,30,58,.08)',
        lift: '0 16px 36px -16px rgba(11,30,58,.4)'
      }
    }
  },
  plugins: []
};
