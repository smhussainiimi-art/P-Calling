/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        panel: '#10151f',
        ink: '#ecf2ff',
        accent: '#2dd4bf',
        soft: '#151e2c'
      }
    }
  },
  plugins: []
};
