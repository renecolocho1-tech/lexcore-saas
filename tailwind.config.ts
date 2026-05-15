import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        lexcore: {
          ink: '#111827',
          navy: '#172033',
          gold: '#b8944d',
          paper: '#f6f3ee',
        },
      },
    },
  },
  plugins: [],
}

export default config

