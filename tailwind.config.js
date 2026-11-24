/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        petrol: {
          50: '#edf7f8',
          100: '#d6eff1',
          200: '#b0dfe3',
          300: '#7bc5cb',
          400: '#38b2ba',
          500: '#1e969e',
          600: '#147b82',
          700: '#0f6167',
          800: '#0d4e53',
          900: '#0b3e42',
        },
        carmine: {
          50: '#fdf2f4',
          100: '#fbe3e7',
          200: '#f4c4cd',
          300: '#e99aa8',
          400: '#e67387',
          500: '#d94e66',
          600: '#c43e54',
          700: '#a62f43',
          800: '#872536',
          900: '#6e1f2d',
        },
        ochre: {
          50: '#fdf8ed',
          100: '#faeed4',
          200: '#f0d9a8',
          300: '#e3be76',
          400: '#e0a843',
          500: '#cf9028',
          600: '#b37a1e',
          700: '#916015',
          800: '#734b12',
          900: '#5c3c10',
        },
        sage: {
          50: '#ecf8f3',
          100: '#d4f0e4',
          200: '#aae0ca',
          300: '#74c9a8',
          400: '#47bf97',
          500: '#26a67d',
          600: '#1c8c68',
          700: '#147052',
          800: '#115942',
          900: '#0e4735',
        },
        sf: {
          bg: '#0c0d12',
          card: '#141622',
          cardBorder: '#232738',
          cardHover: '#1c1f30',
          accent: '#e11d48',
          gold: '#f59e0b',
          blue: '#3b82f6',
          purple: '#8b5cf6',
          green: '#10b981',
          cyan: '#06b6d4',
          orange: '#f97316',
          yellow: '#eab308',
          driveRush: '#00f0ff',
          punish: '#ef4444',
          activeHit: '#f43f5e',
          recovery: '#64748b',
          startup: '#3b82f6'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
        display: ['Teko', 'Impact', 'Arial Black', 'sans-serif']
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { opacity: '0.8', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.02)' },
        },
        scanline: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(1000%)' }
        }
      },
      animation: {
        'pulse-glow': 'pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'scanline': 'scanline 8s linear infinite'
      }
    },
  },
  plugins: [],
}
