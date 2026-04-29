/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Paleta La Posada del Dado: madera + crema + tinta
        brand: {
          50:  '#fbf6ec',
          100: '#f4e4c1',
          200: '#e8d4a8',
          300: '#d4a574',
          400: '#b8804a',
          500: '#8b5a2b',
          600: '#6b3f1f',
          700: '#4d2d15',
          800: '#3a210f',
          900: '#2a180a',
        },
        parchment: {
          50:  '#fdfaf3',
          100: '#fbf3df',
          200: '#f4e4c1',
          300: '#ecd4a3',
          400: '#dcb978',
        },
        ink: '#1a1410',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Bree Serif"', 'Georgia', 'serif'],
      },
      backgroundImage: {
        'wood': "url('/textures/wood.svg')",
        'parchment-tex': "url('/textures/parchment.svg')",
      },
    },
  },
  plugins: [],
};
