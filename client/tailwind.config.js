/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#101D35',
          50: '#EEF1F7',
          100: '#D6DDE9',
          200: '#ABB8CE',
          300: '#7D92B3',
          400: '#4F6C97',
          500: '#2E4973',
          600: '#1D3356',
          700: '#101D35',
          800: '#0C1628',
          900: '#070E1A',
        },
        brand: {
          blue: '#2457A7',
          'blue-dark': '#1B4485',
          'blue-light': '#EBF1FA',
          gold: '#D9A441',
          'gold-dark': '#BA8729',
          'gold-light': '#FBF5E8',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          light: '#F4F6FA',
          border: '#E2E8F0',
        },
        charcoal: '#252B36',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(16, 29, 53, 0.06), 0 1px 2px rgba(16, 29, 53, 0.04)',
        elevated: '0 10px 30px -10px rgba(16, 29, 53, 0.14)',
      },
    },
  },
  plugins: [],
};
