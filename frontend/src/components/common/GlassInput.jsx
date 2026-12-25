import React from 'react';

export default function GlassInput({
  label,
  icon: Icon,
  error,
  className = '',
  containerClassName = '',
  rightElement,
  ...props
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
      {label && (
        <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-3.5 text-slate-400 pointer-events-none">
            <Icon size={16} />
          </div>
        )}
        <input
          className={`w-full glass-input px-4 py-2.5 text-sm text-white placeholder-slate-500 rounded-2xl ${
            Icon ? 'pl-10' : ''
          } ${rightElement ? 'pr-10' : ''} ${
            error ? 'border-rose-500/70 focus:border-rose-500 focus:ring-rose-500/20' : ''
          } ${className}`}
          {...props}
        />
        {rightElement && <div className="absolute right-3">{rightElement}</div>}
      </div>
      {error && <p className="text-xs font-medium text-rose-400 mt-0.5">{error}</p>}
    </div>
  );
}
