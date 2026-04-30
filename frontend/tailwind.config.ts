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
        bid: '#16a34a',
        ask: '#dc2626',
        surface: '#0f172a',
        panel: '#1e293b',
        border: '#334155',
      },
    },
  },
  plugins: [],
};

export default config;
