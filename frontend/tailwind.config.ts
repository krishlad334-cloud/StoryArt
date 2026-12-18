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
        ivory: '#F7F2E7',
        terracotta: '#28594B',
        sage: '#8FA89B',
        champagne: '#EDE5D4',
        brown: {
          DEFAULT: '#183D34',
          deep: '#102C25',
          muted: '#4D5A52',
          soft: '#748078',
        },
        border: '#DBD2C1',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Arial', 'sans-serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 6px 24px -10px rgba(24, 61, 52, 0.08)',
        elevated: '0 20px 50px -14px rgba(24, 61, 52, 0.14)',
      },
      maxWidth: {
        gallery: '1680px',
      },
    },
  },
  plugins: [],
};

export default config;
