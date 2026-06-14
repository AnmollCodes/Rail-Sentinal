import type {Config} from 'tailwindcss';

export default {
  darkMode: ['class'],
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        body: ['var(--font-body)', 'sans-serif'],
        headline: ['var(--font-headline)', 'sans-serif'],
        code: ['var(--font-code)', 'monospace'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // Neutral/structural (Staff Dashboard / Dark Mode)
        'ir-navy': '#0B1F3A',
        'ir-deep': '#0F2744',
        'ir-panel': '#172D4E',
        'ir-hover': '#1A3A5C',
        'ir-blue': '#2A5298',
        'ir-steel': '#5B8DB8',
        'ir-mist': '#93BBDF',
        'ir-white': '#E2E8F0',
        
        // Light surface (Passenger PWA / Light Mode)
        'surface-base': '#F8FAFC',
        'surface-card': '#FFFFFF',
        'surface-muted': '#F1F5F9',
        'text-primary': '#1E293B',
        'text-secondary': '#64748B',
        'text-tertiary': '#94A3B8',
        'border-subtle': '#E2E8F0',

        // Brand accent
        'ir-saffron': '#CC5500',

        // Semantic status
        'status-safe': '#22C55E',
        'status-safe-bg': '#052E16',
        'status-warn': '#F59E0B',
        'status-warn-bg': '#431407',
        'status-crit': '#EF4444',
        'status-crit-bg': '#3B0A0A',

        // AI-generated content indicator
        'ai-purple': '#7C3AED',
        'ai-purple-bg': '#1E0A3C',
      },
      keyframes: {
        'pulse-crit': {
          '0%, 100%': { borderColor: 'rgba(239,68,68,0.2)' },
          '50%': { borderColor: 'rgba(239,68,68,0.7)' },
        },
      },
      animation: {
        'pulse-crit': 'pulse-crit 1.5s ease-in-out infinite',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config;
