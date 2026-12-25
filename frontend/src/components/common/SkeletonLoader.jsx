import React from 'react';

/**
 * SkeletonLoader: Shimmer loading placeholder for premium glass surfaces
 */
export default function SkeletonLoader({
  variant = 'card',
  count = 1,
  className = '',
}) {
  const items = Array.from({ length: count }, (_, i) => i);

  if (variant === 'card') {
    return (
      <div className={`space-y-4 ${className}`}>
        {items.map((i) => (
          <div
            key={i}
            className="p-5 rounded-2xl glass-card border border-white/10 space-y-3"
          >
            <div className="h-4 w-1/3 rounded-lg skeleton-shimmer" />
            <div className="h-8 w-2/3 rounded-xl skeleton-shimmer" />
            <div className="h-3 w-1/2 rounded-lg skeleton-shimmer" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'text') {
    return (
      <div className={`space-y-2 ${className}`}>
        {items.map((i) => (
          <div key={i} className="h-4 w-full rounded-lg skeleton-shimmer" />
        ))}
      </div>
    );
  }

  if (variant === 'circle') {
    return (
      <div className={`flex gap-3 ${className}`}>
        {items.map((i) => (
          <div key={i} className="w-10 h-10 rounded-full skeleton-shimmer flex-shrink-0" />
        ))}
      </div>
    );
  }

  return (
    <div className={`h-12 w-full rounded-xl skeleton-shimmer ${className}`} />
  );
}
