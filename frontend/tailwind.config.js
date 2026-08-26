/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkBg: '#0b0f19',
        darkSurface: '#161d30',
        primary: '#3b82f6',
        accent: '#f43f5e',
      }
    },
  },
  plugins: [],
}
