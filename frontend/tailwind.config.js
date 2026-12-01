/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: '#F9F8F5',
          subtle: '#F4F2EC',
          muted: '#EBE7DD',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          secondary: '#FAF9F6',
          tertiary: '#F3EFE8',
        },
        border: {
          subtle: '#E8E3D7',
          DEFAULT: '#DDD7C7',
          strong: '#C2BCAB',
        },
        ink: {
          DEFAULT: '#1F1E1B',
          secondary: '#57544C',
          muted: '#858074',
          faint: '#ACA699',
        },
        status: {
          idle: '#858074',
          active: '#2E6930',
          activeBg: '#EEF6EE',
          warning: '#945800',
          warningBg: '#FDF6E9',
          alert: '#A32929',
          alertBg: '#FCEEEE',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'IBM Plex Mono', 'monospace'],
      },
      boxShadow: {
        'subtle': '0 1px 2px 0 rgba(28, 25, 23, 0.04)',
        'card': '0 1px 3px 0 rgba(28, 25, 23, 0.05), 0 1px 2px -1px rgba(28, 25, 23, 0.03)',
      }
    },
  },
  plugins: [],
}
