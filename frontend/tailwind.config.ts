import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ivory: '#F8F4EC',
        terracotta: '#D8A878',
        sage: '#A8B5A0',
        champagne: '#E8D8C5',
        brown: {
          DEFAULT: '#675548',
          deep: '#4D3F35',
          muted: '#8D7B6E',
          soft: '#B5A699',
        },
        border: '#E2D8C9',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 6px 24px -8px rgba(103, 85, 72, 0.08)',
        elevated: '0 18px 48px -12px rgba(103, 85, 72, 0.14)',
      },
      maxWidth: {
        gallery: '1440px',
      },
    },
  },
  plugins: [],
};

export default config;
