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
        ink: '#0f1111',
        primary: { DEFAULT: '#232f3e', light: '#007185', dark: '#131921' },
        cta: { DEFAULT: '#f08804', dark: '#c7511f' },
        canvas: '#eaeded',
        line: '#d5d9d9',
        muted: '#565959',
        lilac: {
          50: '#eaeded', 100: '#f0f2f2', 200: '#d5d9d9', 300: '#d5d9d9',
          400: '#aab7b8', 500: '#767676', 600: '#565959', 700: '#37475a',
          800: '#131921', 900: '#0f1111', 950: '#131921'
        },
        brand: {
          50: '#fef8f2', 100: '#fdeeda', 200: '#fbd8b4', 300: '#febd69', 400: '#ff7a1a',
          500: '#f08804', 600: '#c7511f', 700: '#c7511f', 800: '#232f3e', 900: '#0f1111'
        },
        forest: {
          50: '#eaeded', 100: '#f0f2f2', 200: '#d5d9d9', 300: '#d5d9d9',
          400: '#aab7b8', 500: '#767676', 600: '#007185', 700: '#007185',
          800: '#232f3e', 900: '#0f1111', 950: '#131921'
        },
        accent: {
          50: '#fef8f2', 100: '#fdeeda', 200: '#fbd8b4', 300: '#febd69', 400: '#ff7a1a',
          500: '#f08804', 600: '#c7511f', 700: '#c7511f', 800: '#232f3e', 900: '#0f1111'
        }
      },
      fontFamily: {
        sans: ['Arial','Hind Siliguri','Helvetica Neue','Helvetica','ui-sans-serif','system-ui','sans-serif'],
        bangla: ['Hind Siliguri', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: { xl2: '1rem' },
      boxShadow: {
        card: '0 1px 2px rgba(15,17,17,.08)',
        lift: '0 4px 14px rgba(15,17,17,.18)'
      }
    }
  },
  plugins: []
};
