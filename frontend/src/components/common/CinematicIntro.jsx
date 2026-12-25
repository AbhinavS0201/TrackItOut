import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';

const SESSION_KEY = 'trackitout_intro_seen';
export const REPLAY_INTRO_EVENT = 'trackitout-replay-intro';

export function triggerIntroReplay() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage access issues
  }
  window.dispatchEvent(new CustomEvent(REPLAY_INTRO_EVENT));
}

export default function CinematicIntro() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem(SESSION_KEY);
    } catch {
      return true;
    }
  });
  const [dissolving, setDissolving] = useState(false);

  useEffect(() => {
    const handleReplay = () => {
      setDissolving(false);
      setVisible(true);
    };
    window.addEventListener(REPLAY_INTRO_EVENT, handleReplay);
    return () => window.removeEventListener(REPLAY_INTRO_EVENT, handleReplay);
  }, []);

  useEffect(() => {
    if (!visible) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fadeStartMs = prefersReduced ? 280 : 1950;
    const hideMs = prefersReduced ? 550 : 2450;

    const t1 = window.setTimeout(() => {
      setDissolving(true);
    }, fadeStartMs);

    const t2 = window.setTimeout(() => {
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // ignore storage access issues
      }
      setVisible(false);
      setDissolving(false);
    }, hideMs);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [visible]);

  const handleSkip = () => {
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // ignore
    }
    setDissolving(true);
    window.setTimeout(() => {
      setVisible(false);
      setDissolving(false);
    }, 220);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="TrackItOut Intro Animation"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-[#050608] overflow-hidden select-none transition-all duration-500 ${
        dissolving ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle Crimson + Warm Gold Cinema Bloom */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(229, 9, 20, 0.22) 0%, rgba(245, 185, 66, 0.08) 28%, rgba(5, 6, 8, 0) 64%)',
        }}
      />

      {/* Skip Corner Pill */}
      <button
        type="button"
        onClick={handleSkip}
        className="btn-cinema-gloss absolute top-5 right-5 z-20 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 border border-white/15 text-xs font-semibold tracking-wide transition cursor-pointer"
      >
        <span>Skip</span>
        <X size={13} />
      </button>

      {/* Center Stage Wordmark Sequence */}
      <div className="relative flex flex-col items-center justify-center px-6 text-center">
        {/* Horizontal Kinetic Light Trail behind "Track" */}
        <div
          aria-hidden="true"
          className="anim-track-trail absolute top-1/2 -translate-y-1/2 w-[320px] sm:w-[460px] h-1 rounded-full bg-gradient-to-r from-transparent via-[#E50914] to-[#F5B942] blur-sm"
        />

        {/* Restrained Gold-White Micro Glitter Burst on "It Out" Slam */}
        <div
          aria-hidden="true"
          className="anim-glitter-burst pointer-events-none absolute -inset-x-12 -inset-y-8"
          style={{
            backgroundImage:
              'radial-gradient(circle at 62% 38%, rgba(255,255,255,0.95) 1.5px, transparent 2.4px), radial-gradient(circle at 72% 62%, rgba(245,185,66,0.95) 1.8px, transparent 2.8px), radial-gradient(circle at 55% 24%, rgba(244,63,94,0.9) 1.4px, transparent 2.4px), radial-gradient(circle at 80% 35%, rgba(255,255,255,0.85) 1.2px, transparent 2px), radial-gradient(circle at 48% 72%, rgba(245,185,66,0.85) 1.3px, transparent 2.2px)',
          }}
        />

        <div className="relative flex items-baseline justify-center gap-0.5 sm:gap-1 font-display font-black tracking-tight text-4xl sm:text-6xl md:text-7xl">
          <span className="anim-track-stretch inline-block text-[#F8FAFC] drop-shadow-[0_4px_24px_rgba(255,255,255,0.18)]">
            Track
          </span>
          <span className="anim-itout-slam inline-block bg-gradient-to-r from-[#E50914] via-[#F43F5E] to-[#F5B942] bg-clip-text text-transparent drop-shadow-[0_6px_28px_rgba(229,9,20,0.45)]">
            ItOut
          </span>
        </div>

        <div className="anim-cinema-tagline mt-3 flex items-center gap-2 text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase text-slate-400">
          <Sparkles size={13} className="text-[#F5B942]" />
          <span>Your Personal Life Copilot</span>
        </div>
      </div>
    </div>
  );
}
