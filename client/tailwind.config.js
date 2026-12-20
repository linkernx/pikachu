/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* New RibhLife design only (2026-12-20): teal primary #087F72,
           deep green #0B3436, mint canvas #F4F7F7, yellow highlight.
           Old Amazon/Awin palettes removed; legacy token names now
           resolve to the new customer/reseller/admin design. */
        ink: '#17323a',
        primary: { DEFAULT: '#0b3436', light: '#087f72', dark: '#07272a' },
        cta: { DEFAULT: '#087f72', dark: '#065f56' },
        canvas: '#eef4f3',
        line: '#d9e3df',
        muted: '#52666a',
        lilac: {
          50: '#eef4f3', 100: '#f4f7f7', 200: '#d9e3df', 300: '#d9e3df',
          400: '#b9cdc9', 500: '#6b7f83', 600: '#52666a', 700: '#0b3436',
          800: '#07272a', 900: '#17323a', 950: '#07272a'
        },
        brand: {
          50: '#eef7f4', 100: '#dcf0ea', 200: '#bfe3d8', 300: '#f4c542', 400: '#e8a13a',
          500: '#087f72', 600: '#065f56', 700: '#065f56', 800: '#0b3436', 900: '#17323a'
        },
        forest: {
          50: '#eef4f3', 100: '#f4f7f7', 200: '#d9e3df', 300: '#d9e3df',
          400: '#b9cdc9', 500: '#6b7f83', 600: '#087f72', 700: '#087f72',
          800: '#0b3436', 900: '#17323a', 950: '#07272a'
        },
        accent: {
          50: '#eef7f4', 100: '#dcf0ea', 200: '#bfe3d8', 300: '#f4c542', 400: '#e8a13a',
          500: '#087f72', 600: '#065f56', 700: '#065f56', 800: '#0b3436', 900: '#17323a'
        }
      },
      fontFamily: {
        sans: ['Inter','Noto Sans Bengali','Helvetica Neue','Helvetica','ui-sans-serif','system-ui','sans-serif'],
        bangla: ['Noto Sans Bengali', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1rem' },
      boxShadow: {
        card: '0 1px 2px rgba(11,52,54,.08)',
        lift: '0 4px 14px rgba(11,52,54,.18)'
      }
    }
  },
  plugins: []
};
