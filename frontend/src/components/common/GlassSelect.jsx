import React from 'react';
import { ChevronDown } from 'lucide-react';

export default function GlassSelect({
  label,
  icon: Icon,
  options = [],
  error,
  className = '',
  containerClassName = '',
  children,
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
          <div className="absolute left-3.5 text-slate-400 pointer-events-none z-10">
            <Icon size={16} />
          </div>
        )}
        <select
          className={`w-full glass-input appearance-none px-4 py-2.5 pr-9 text-sm text-white rounded-2xl cursor-pointer ${
            Icon ? 'pl-10' : ''
          } ${error ? 'border-rose-500/70' : ''} ${className}`}
          {...props}
        >
          {children ||
            options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
        </select>
        <ChevronDown size={15} className="absolute right-3.5 text-slate-400 pointer-events-none" />
      </div>
      {error && <p className="text-xs font-medium text-rose-400 mt-0.5">{error}</p>}
    </div>
  );
}
