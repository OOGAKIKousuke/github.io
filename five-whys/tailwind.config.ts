import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // 心理的安全性のための暖色系パレット
        warm: {
          50:  '#fdf8f2',
          100: '#faefd8',
          200: '#f3d9a8',
          300: '#e8bc6e',
          400: '#dc9a3a',
          500: '#c97d1e',
          600: '#a86018',
          700: '#874818',
          800: '#6e3a19',
          900: '#5a3018',
        },
        problem: {
          50:  '#fef2f2',
          100: '#fee2e2',
          300: '#fca5a5',
          500: '#ef4444',
          700: '#b91c1c',
        },
        strength: {
          50:  '#f0fdf4',
          100: '#dcfce7',
          300: '#86efac',
          500: '#22c55e',
          700: '#15803d',
        },
      },
      fontFamily: {
        sans: ['Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        pulse_soft: 'pulseSoft 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: { from: { transform: 'translateY(8px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        pulseSoft: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.6' } },
      },
    },
  },
  plugins: [],
}

export default config
