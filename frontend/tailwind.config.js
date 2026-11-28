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
        brand: {
          orange: '#ff8a3d',
          'orange-hover': '#f97316',
          'orange-light': '#fff7ed',
          indigo: '#4338ca',
          'indigo-hover': '#3730a3',
          'indigo-light': '#eef2ff',
          'indigo-dark': '#312e81',
        },
        sector: {
          clinic: '#10b981',
          realestate: '#0ea5e9',
          jewellery: '#f59e0b',
          salon: '#ec4899',
          fitness: '#f97316',
          general: '#64748b',
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        'xl': '12px',
        '2xl': '16px',
        '3xl': '20px',
      },
      boxShadow: {
        'subtle': '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)',
        'card': '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05)',
        'glow-orange': '0 0 20px -3px rgba(255, 138, 61, 0.35)',
        'glow-indigo': '0 0 20px -3px rgba(67, 56, 202, 0.35)',
      },
    },
  },
  plugins: [],
}
