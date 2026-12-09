/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        cyber: {
          bg: '#050a18',
          surface: '#0b1426',
          panel: '#0f1c36',
          navy: '#132448',
          electric: '#2563eb',
          cyan: '#38bdf8',
        },
      },
      boxShadow: {
        glow: '0 0 25px rgba(37, 99, 235, 0.25)',
        'glow-sm': '0 0 12px rgba(56, 189, 248, 0.18)',
      },
    },
  },
  plugins: [],
};
