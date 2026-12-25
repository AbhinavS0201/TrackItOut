import React, { useState } from 'react';
import { Menu, Sparkles, Bell, Calendar, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCopilot } from '../../context/CopilotContext';
import GlassButton from '../common/GlassButton';

export default function Header({ onMenuClick, title = 'Overview', onOpenCommand }) {
  const { user } = useAuth();
  const { setIsOpen: setCopilotOpen } = useCopilot();
  const [hasUnreadNotifications] = useState(true);

  const todayStr = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="sticky top-0 z-30 w-full px-4 sm:px-6 lg:px-8 py-3.5 border-b border-white/10 bg-[#05060A]/85 backdrop-blur-xl flex items-center justify-between transition-all text-white">
      {/* Left: Mobile hamburger & Page Title with Date badge */}
      <div className="flex items-center gap-3.5">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
          aria-label="Open sidebar navigation"
        >
          <Menu size={20} />
        </button>

        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[.2em] text-slate-500 mb-0.5">
            {todayStr}
          </p>
          <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight font-display">{title}</h2>
        </div>
      </div>

      {/* Right: Quick command, notification & AI Copilot launcher */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Quick command search pill */}
        <button
          onClick={onOpenCommand}
          className="hidden sm:flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.05] px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
          title="Open Command Palette (⌘K / Ctrl+K)"
        >
          <Search size={14} className="text-slate-400" />
          <span>Quick command</span>
          <kbd className="ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-400">⌘K</kbd>
        </button>

        {/* Notification Bell */}
        <button
          onClick={() => {
            setCopilotOpen(true);
          }}
          className="relative grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          title="Daily Notifications & Alerts"
          aria-label="View notifications"
        >
          <Bell size={17} />
          {hasUnreadNotifications && (
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-sky-400 ring-2 ring-[#05060A] animate-pulse" />
          )}
        </button>

        {/* AI Copilot launcher button */}
        <GlassButton
          variant="primary"
          size="sm"
          icon={Sparkles}
          onClick={() => setCopilotOpen(true)}
          className="shadow-sm"
        >
          <span className="hidden sm:inline">Ask Copilot</span>
          <span className="sm:hidden">Copilot</span>
        </GlassButton>

        {/* User initials bubble */}
        <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-white/10">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 via-indigo-500 to-teal-400 text-white font-extrabold flex items-center justify-center text-xs shadow-sm">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </div>
          <span className="hidden md:inline-block text-xs font-semibold text-slate-300">
            {user?.name?.split(' ')[0] || 'User'}
          </span>
        </div>
      </div>
    </header>
  );
}
