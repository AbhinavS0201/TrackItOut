/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // TrackItOut Cinema Surface Palette
        'cinema-bg': '#08090C',
        'cinema-card': '#12141A',
        'cinema-elevated': '#181B23',
        'cinema-crimson': '#E50914',
        'cinema-rose': '#F43F5E',
        'cinema-gold': '#F5B942',
        'cinema-ice': '#F8FAFC',

        // Backward-compatible Surface Aliases
        'deep-obsidian': '#08090C',
        'dark-void': '#050608',
        'midnight-surface': '#12141A',
        'midnight-card': '#181B23',
        'midnight-navy': '#0F1219',
        'royal-navy': '#181D2B',
        'electric-blue': '#E50914',
        'aqua-teal': '#14B8A6',
        'pastel-lavender': '#C9B8FF',
        'pastel-blue': '#93C5FD',
        'pastel-mint': '#34D399',
        'soft-purple': '#A855F7',
        'surface-bg': '#08090C',
        'surface-card': '#12141A',
        'ink-primary': '#F8FAFC',
        'ink-secondary': '#94A3B8',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        'cinema-card': '0 18px 44px -18px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        'cinema-hover': '0 24px 56px -18px rgba(0, 0, 0, 0.92), 0 0 28px -8px rgba(229, 9, 20, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
        'cinema-crimson': '0 12px 30px -10px rgba(229, 9, 20, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
        'cinema-gold': '0 12px 28px -10px rgba(245, 185, 66, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.35)',
        'glass-dark': '0 18px 44px -18px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        'glass-hover': '0 24px 56px -18px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
        'glass-modal': '0 28px 72px -12px rgba(0, 0, 0, 0.95), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
        'glow-crimson': '0 0 28px -6px rgba(229, 9, 20, 0.45)',
        'glow-gold': '0 0 24px -6px rgba(245, 185, 66, 0.38)',
        'glow-blue': '0 0 28px -8px rgba(56, 189, 248, 0.35)',
        'glow-emerald': '0 0 28px -8px rgba(16, 185, 129, 0.35)',
        'glow-amber': '0 0 28px -8px rgba(245, 158, 11, 0.35)',
        'glow-rose': '0 0 28px -8px rgba(244, 63, 94, 0.38)',
        'glow-violet': '0 0 28px -8px rgba(168, 85, 247, 0.35)',
      },
      backdropBlur: {
        xs: '4px',
        '2xl': '32px',
        '3xl': '48px',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.35rem',
        '4xl': '1.75rem',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        waveform: {
          '0%, 100%': { height: '8px', opacity: '0.5' },
          '50%': { height: '24px', opacity: '1' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'fade-up': 'fadeUp 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-down': 'slideDown 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scaleIn 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        waveform: 'waveform 1.1s ease-in-out infinite',
        shimmer: 'shimmer 2s infinite',
      },
    },
  },
  plugins: [],
};
