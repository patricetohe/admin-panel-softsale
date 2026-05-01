/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#25D366', dark: '#128C7E' },
        accent: '#075E54',
      }
    }
  },
  plugins: [],
}
