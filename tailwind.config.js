/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Design tokens borrowed from the reference design system:
        // emerald primary, amber accent, red danger, slate ink.
        brand: {
          DEFAULT: '#059669',
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
        accent: { DEFAULT: '#f59e0b', 500: '#f59e0b', 600: '#d97706' },
        danger: { DEFAULT: '#ef4444', 500: '#ef4444', 600: '#dc2626' },
        ink: '#0f172a',
        forest: {
          50: '#f2fbf4',
          100: '#e0f7e6',
          200: '#bfeecb',
          300: '#8ddfa6',
          400: '#54c878',
          500: '#2fae57',
          600: '#1f8f44',
          700: '#1a7238',
          800: '#175a30',
          900: '#134a29',
          950: '#062814',
        },
        leaf: {
          400: '#7ddc6b',
          500: '#4cc44c',
          600: '#33a13a',
        },
        cream: {
          50: '#fffdf8',
          100: '#fdf9ef',
          200: '#f8f1e0',
          300: '#efe3c8',
          400: '#e3d2ac',
        },
        earth: {
          400: '#c08850',
          500: '#a9713a',
          600: '#8b5a2b',
          700: '#6f4620',
          800: '#523317',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px -12px rgba(19, 74, 41, 0.25)',
        card: '0 4px 24px -8px rgba(19, 74, 41, 0.18)',
        glow: '0 0 0 6px rgba(47, 174, 87, 0.15)',
      },
      borderRadius: {
        '4xl': '2rem',
        card: '16px',
        button: '12px',
      },
      minHeight: {
        touch: '44px',
      },
      minWidth: {
        touch: '44px',
      },
      backgroundImage: {
        'hero-grid':
          'radial-gradient(circle at 1px 1px, rgba(47,174,87,0.18) 1px, transparent 0)',
      },
      keyframes: {
        floaty: {
          '0%,100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '70%': { transform: 'scale(1.6)', opacity: '0' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        wave: {
          '0%,100%': { transform: 'scaleY(0.4)' },
          '50%': { transform: 'scaleY(1)' },
        },
      },
      animation: {
        floaty: 'floaty 6s ease-in-out infinite',
        pulseRing: 'pulseRing 2s cubic-bezier(0.4,0,0.6,1) infinite',
        wave: 'wave 1s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
