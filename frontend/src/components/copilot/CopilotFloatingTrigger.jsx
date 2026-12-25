import React from 'react';
import { Mic, Sparkles } from 'lucide-react';
import { useCopilot } from '../../context/CopilotContext';

export default function CopilotFloatingTrigger() {
  const { isOpen, setIsOpen, isListening, toggleVoiceListening } = useCopilot();

  return (
    <div className="fixed bottom-6 right-6 z-40 flex items-center gap-3">
      {/* Speech prompt pill on desktop */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-2xl border border-white/10 bg-[#111725]/90 backdrop-blur-xl shadow-xl text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
        >
          <Sparkles size={14} className="text-sky-400 animate-pulse" />
          <span>Ask Copilot</span>
        </button>
      )}

      {/* Main Floating Glass Microphone Action Button */}
      <button
        type="button"
        onClick={() => {
          if (!isOpen) {
            setIsOpen(true);
            toggleVoiceListening();
          } else {
            toggleVoiceListening();
          }
        }}
        aria-label="Open AI Copilot Voice Assistant"
        className={`copilot-fab shine relative grid h-13 w-13 place-items-center rounded-2xl text-white cursor-pointer select-none transition-all duration-300 shadow-xl ${
          isListening
            ? 'bg-gradient-to-br from-rose-500 to-pink-600 ring-4 ring-rose-400/30 scale-105'
            : 'bg-gradient-to-br from-sky-500 via-indigo-600 to-teal-500 hover:scale-105 hover:shadow-sky-500/25 border border-white/20'
        }`}
      >
        {isListening ? (
          <span className="relative flex h-6 w-6 items-center justify-center">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <Mic size={20} className="relative z-10 text-white" />
          </span>
        ) : (
          <Mic size={20} className="text-white drop-shadow" />
        )}

        {/* Small floating AI star badge */}
        <span className="absolute -top-1 -right-1 flex h-4 w-4">
          <span className="relative inline-flex rounded-full h-4 w-4 bg-gradient-to-br from-sky-400 to-indigo-600 text-[8px] font-extrabold text-white items-center justify-center shadow-md border border-white/30">
            ✦
          </span>
        </span>
      </button>
    </div>
  );
}
