/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Professional Awin-layout palette (2026-12-19): deep-purple
           ink, primary purple, orange CTA, lilac canvas/lines.
           brand/forest/accent names kept so every existing page
           (shop, dashboard, admin, USA) recolors into the new UI
           without touching its data or logic:
           forest = purple/ink scale, brand/accent = orange CTA scale
           with purple dark ends. Semantic green/red/amber stay
           on Tailwind's emerald/red/amber. */
        ink: '#211133',
        primary: { DEFAULT: '#5b21b6', light: '#6d28d9', dark: '#35115e' },
        cta: { DEFAULT: '#f96302', dark: '#d94f00' },
        canvas: '#f7f4fc',
        line: '#e9e2f4',
        muted: '#66547e',
        lilac: {
          50: '#f7f4fc', 100: '#f1ebfa', 200: '#e9e2f4', 300: '#d8c8f5',
          400: '#b3a1cc', 500: '#8a76a8', 600: '#66547e', 700: '#4a3766',
          800: '#35115e', 900: '#211133', 950: '#17082e'
        },
        brand: {
          50: '#fff4ec', 100: '#ffe8d9', 200: '#ffd9c2', 300: '#ffb27d', 400: '#ff7a1a',
          500: '#f96302', 600: '#d94f00', 700: '#d94f00', 800: '#5b21b6', 900: '#211133'
        },
        forest: {
          50: '#f7f4fc', 100: '#f1ebfa', 200: '#e9e2f4', 300: '#d8c8f5',
          400: '#b3a1cc', 500: '#8a76a8', 600: '#6d28d9', 700: '#6d28d9',
          800: '#5b21b6', 900: '#211133', 950: '#17082e'
        },
        accent: {
          50: '#fff4ec', 100: '#ffe8d9', 200: '#ffd9c2', 300: '#ffb27d', 400: '#ff7a1a',
          500: '#f96302', 600: '#d94f00', 700: '#d94f00', 800: '#5b21b6', 900: '#211133'
        }
      },
      fontFamily: {
        sans: ['-apple-system','BlinkMacSystemFont','SF Pro Text','Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        bangla: ['Hind Siliguri', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1rem' },
      boxShadow: {
        card: '0 1px 2px rgba(53,17,94,.05), 0 16px 36px -24px rgba(91,33,182,.35)',
        lift: '0 18px 38px -18px rgba(53,17,94,.4)'
      }
    }
  },
  plugins: []
};
