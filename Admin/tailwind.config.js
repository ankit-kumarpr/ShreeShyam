/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#EFFAF3',
          100: '#D9F2E2',
          200: '#B4E4C6',
          300: '#80CF9F',
          400: '#4BB578',
          500: '#23965A',
          600: '#167A45',
          700: '#145F37',
          800: '#124C2D',
          900: '#073B25',
        },
        sidebar: '#FFFFFF',
        mainbg: '#F4F8F5',
        card: '#FFFFFF',
        maintext: '#17261D',
        subtext: '#7A8A80',
        border: '#E3ECE6',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 4px rgba(0,0,0,0.06)',
        dropdown: '0 4px 16px rgba(0,0,0,0.10)',
      },
    },
  },
  plugins: [],
}
