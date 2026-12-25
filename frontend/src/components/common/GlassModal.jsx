import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function GlassModal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
  footer,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className={`relative w-full ${maxWidth} glass-card-strong rounded-3xl shadow-glass-modal animate-scale-in overflow-hidden border border-white/12`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top subtle crimson-gold hairline accent */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#E50914] via-[#F43F5E] to-[#F5B942] opacity-80" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            {title && (
              <h3 className="text-lg font-bold text-[#F8FAFC] font-display tracking-tight">{title}</h3>
            )}
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cinema-key p-2 text-slate-400 hover:text-white"
            aria-label="Close modal"
          >
            <X size={17} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto text-slate-200">{children}</div>

        {/* Optional Footer */}
        {footer && (
          <div className="px-6 py-4 border-t border-white/10 bg-black/25 flex items-center justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
