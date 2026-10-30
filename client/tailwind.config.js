/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0d5059',
          dark: '#0a3d44',
          light: '#0f6c70',
        },
        accent: {
          DEFAULT: '#f26f4a',
          hover: '#ea580c',
        }
      },
    },
  },
  plugins: [],
}