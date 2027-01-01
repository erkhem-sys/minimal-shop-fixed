/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FFFFFF',
        ink: '#1A1A1E',
        clay: '#6B6B72',
        rule: '#E4E4E8',
        blob: '#E7E7EB',
        navy: '#111111',
        'navy-dark': '#000000',
        sand: '#FAFAFA',
        // Барааны зургийн дэвсгэр: цагаан дэвсгэртэй зураг дээр нь уусаж харагдана (.photo).
        stone: '#F3F3F3',
        rust: '#B5533C',
        sun: '#F5B800',
        'rust-light': '#F7EAE6',
      },
      fontFamily: {
        display: ['Onest', 'Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '8px',
        xl: '20px',
      },
      letterSpacing: {
        widest2: '0.18em',
      },
    },
  },
  plugins: [],
}
