/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'acopio-primary': '#2563eb',
        'acopio-bg': '#f8fafc',
        'acopio-card': 'rgba(255, 255, 255, 0.7)',
        'acopio-border': 'rgba(100, 116, 139, 0.2)',
        'acopio-text': '#1e293b',
        'acopio-muted': '#64748b',
        'acopio-critico': '#ef4444',
        'acopio-suficiente': '#10b981',
        'acopio-saturado': '#f59e0b',
      }
    },
  },
  plugins: [],
}
