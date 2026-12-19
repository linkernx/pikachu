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
          50: '#fdf3f2', 100: '#f9e3e1', 200: '#f0d7da', 300: '#e3a7ae', 400: '#9b1c2e',
          500: '#7f1424', 600: '#64101d', 700: '#7f1424', 800: '#2c2c2e', 900: '#1d1d1f'
        },
        forest: {
          50: '#eef2f8', 100: '#dbe4f2', 600: '#7f1424', 700: '#3a3a3c', 800: '#2c2c2e', 900: '#1d1d1f', 950: '#111113'
        },
        accent: {
          50: '#fdf3f2', 100: '#f9e3e1', 200: '#f0d7da', 400: '#9b1c2e', 500: '#7f1424', 600: '#64101d', 700: '#7f1424'
        }
      },
      fontFamily: {
        sans: ['-apple-system','BlinkMacSystemFont','SF Pro Text','Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        bangla: ['Hind Siliguri', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1.25rem' },
      boxShadow: {
        card: '0 1px 2px rgba(29,29,31,.05), 0 12px 30px -24px rgba(127,20,36,.35)',
        lift: '0 16px 36px -16px rgba(29,29,31,.4)'
      }
    }
  },
  plugins: []
};
