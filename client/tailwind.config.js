/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Logo palette (2026-12-13): dark green + gold, whole-site theme.
           brand/forest names kept so every page recolors at once. */
        brand: {
          50: '#eef6f0', 100: '#e6f0e4', 200: '#d8e6cf', 300: '#c9a24b', 400: '#b8912f',
          500: '#b8912f', 600: '#a9822e', 700: '#0a5a3c', 800: '#07402c', 900: '#04281c'
        },
        forest: {
          50: '#eef6f0', 100: '#e6f0e4', 600: '#a9822e', 700: '#0a5a3c', 800: '#07402c', 900: '#04281c', 950: '#0a2e22'
        },
        accent: {
          50: '#fbf6e3', 100: '#f3ecd4', 200: '#eee3c2', 400: '#c9a24b', 500: '#b8912f', 600: '#a9822e', 700: '#0a5a3c'
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        bangla: ['Hind Siliguri', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1.25rem' },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.06), 0 1px 3px rgba(16,24,40,.1)',
        lift: '0 10px 30px -12px rgba(7,64,44,.35)'
      }
    }
  },
  plugins: []
};
