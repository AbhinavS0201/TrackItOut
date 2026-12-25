import React from 'react';

export default function GlassIconButton({
  icon: Icon,
  label,
  variant = 'icon',
  size = 'md',
  className = '',
  onClick,
  ...props
}) {
  const sizes = {
    sm: 'p-1.5 rounded-full',
    md: 'p-2 rounded-full',
    lg: 'p-3 rounded-full',
  };

  const iconSizes = {
    sm: 14,
    md: 18,
    lg: 22,
  };

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`cinema-key text-slate-200 hover:text-white ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {Icon && <Icon size={iconSizes[size] || 18} />}
    </button>
  );
}
