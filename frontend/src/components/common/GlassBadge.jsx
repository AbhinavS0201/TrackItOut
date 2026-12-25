import React from 'react';

export default function GlassBadge({ children, variant = 'default', className = '' }) {
  const variants = {
    default: 'bg-white/[0.07] text-slate-200 border-white/15',
    primary: 'bg-[#E50914]/15 text-rose-200 border-[#E50914]/35',
    gold: 'bg-[#F5B942]/15 text-amber-200 border-[#F5B942]/35',
    success: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    warning: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
    danger: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    purple: 'bg-purple-500/15 text-purple-200 border-purple-400/30',
    aqua: 'bg-teal-500/15 text-teal-200 border-teal-400/30',
    neutral: 'bg-slate-800/80 text-slate-300 border-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border tracking-wide ${
        variants[variant] || variants.default
      } ${className}`}
    >
      {children}
    </span>
  );
}
