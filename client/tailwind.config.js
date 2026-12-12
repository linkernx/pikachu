/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Maroon reference palette (2026-12-13): whole-site theme.
           brand/forest names kept so every page recolors at once. */
        brand: {
          50: '#fdf1f2', 100: '#fbe3e6', 200: '#f3c2cb', 300: '#e75480', 400: '#d6336c',
          500: '#c21847', 600: '#a4133c', 700: '#8a1236', 800: '#6d0f2b', 900: '#45071b'
        },
        forest: {
          50: '#fdf1f2', 100: '#fbe3e6', 600: '#a4133c', 700: '#8a1236', 800: '#6d0f2b', 900: '#570416', 950: '#2b0a14'
        },
        accent: {
          50: '#fff7ed', 100: '#ffedd5', 200: '#fed7aa', 400: '#e75480', 500: '#c21847', 600: '#a4133c', 700: '#8a1236'
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        bangla: ['Hind Siliguri', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1.25rem' },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.06), 0 1px 3px rgba(16,24,40,.1)',
        lift: '0 10px 30px -12px rgba(109,15,43,.35)'
      }
    }
  },
  plugins: []
};
