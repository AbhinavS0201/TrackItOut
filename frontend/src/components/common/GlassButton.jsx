import React from 'react';
import { Loader2 } from 'lucide-react';

export default function GlassButton({
  children,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
  onClick,
  type = 'button',
  ...props
}) {
  const baseClasses =
    'relative inline-flex items-center justify-center font-semibold tracking-tight transition-all duration-200 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none select-none cursor-pointer';

  const sizeClasses = {
    sm: 'px-3.5 py-1.5 text-xs rounded-full gap-1.5',
    md: 'px-4.5 py-2.5 text-sm rounded-2xl gap-2',
    lg: 'px-6 py-3 text-base rounded-2xl gap-2.5',
    icon: 'p-2.5 rounded-full',
  };

  const variantClasses = {
    primary:
      'btn-cinema-gloss bg-gradient-to-r from-[#E50914] to-[#F43F5E] hover:brightness-110 text-white border border-rose-400/35 shadow-cinema-crimson',
    secondary:
      'bg-[#181B23] hover:bg-[#222633] text-slate-100 border border-white/12 hover:border-white/25 shadow-md',
    gradient:
      'btn-cinema-gloss bg-gradient-to-r from-[#E50914] via-[#F43F5E] to-[#F5B942] hover:brightness-110 text-white border border-amber-300/35 shadow-cinema-crimson',
    gold:
      'btn-cinema-gloss bg-gradient-to-r from-[#F5B942] to-[#F59E0B] hover:brightness-105 text-[#08090C] font-bold border border-amber-200/45 shadow-cinema-gold',
    outline:
      'bg-white/[0.03] hover:bg-white/[0.08] text-slate-200 border border-white/15 hover:border-white/30',
    ghost:
      'bg-transparent hover:bg-white/[0.07] text-slate-300 hover:text-white border border-transparent',
    destructive:
      'btn-cinema-gloss bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border border-rose-500/40 shadow-md',
    icon: 'cinema-key text-slate-200',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseClasses} ${sizeClasses[size] || sizeClasses.md} ${variantClasses[variant] || variantClasses.primary} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="animate-spin" size={size === 'sm' ? 14 : 18} />
      ) : (
        <>
          {Icon && iconPosition === 'left' && <Icon size={size === 'sm' ? 14 : 18} />}
          {children}
          {Icon && iconPosition === 'right' && <Icon size={size === 'sm' ? 14 : 18} />}
        </>
      )}
    </button>
  );
}
