import React from 'react';
import { MODULE_COLORS } from '../../theme/colors';

export default function GlassCard({
  children,
  variant = 'default',
  accent = null,
  className = '',
  onClick,
  style = {},
}) {
  const baseVariants = {
    default: 'cinema-card',
    strong: 'glass-card-strong',
    interactive: 'cinema-card cinema-card-hover cursor-pointer',
    dark: 'bg-[#0E1016] border border-white/10 rounded-2xl shadow-cinema-card',
    spotlight: 'cinema-spotlight border border-white/10 rounded-2xl shadow-cinema-card',
  };

  const accentStyle =
    accent && MODULE_COLORS[accent] ? MODULE_COLORS[accent].glow : '';

  return (
    <div
      onClick={onClick}
      style={style}
      className={`p-5 sm:p-6 transition-all duration-200 ${baseVariants[variant] || baseVariants.default} ${accentStyle} ${className}`}
    >
      {children}
    </div>
  );
}
