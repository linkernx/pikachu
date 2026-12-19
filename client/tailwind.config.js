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
          50: '#fff4ec', 100: '#ffe8d9', 200: '#ffd9c2', 300: '#ffb27d', 400: '#ff7a1a',
          500: '#f96302', 600: '#d94f00', 700: '#f96302', 800: '#132c4d', 900: '#0b1e3a'
        },
        forest: {
          50: '#eef2f8', 100: '#dbe4f2', 600: '#f96302', 700: '#1d3a5f', 800: '#132c4d', 900: '#0b1e3a', 950: '#111113'
        },
        accent: {
          50: '#fff4ec', 100: '#ffe8d9', 200: '#ffd9c2', 400: '#ff7a1a', 500: '#f96302', 600: '#d94f00', 700: '#f96302'
        }
      },
      fontFamily: {
        sans: ['-apple-system','BlinkMacSystemFont','SF Pro Text','Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        bangla: ['Hind Siliguri', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1.25rem' },
      boxShadow: {
        card: '0 1px 2px rgba(29,29,31,.05), 0 12px 30px -24px rgba(249,99,2,.35)',
        lift: '0 16px 36px -16px rgba(29,29,31,.4)'
      }
    }
  },
  plugins: []
};
