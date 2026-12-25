import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Wallet,
  Utensils,
  Dumbbell,
  Target,
  Sparkles,
  ChevronRight,
  Activity,
  Settings,
  X,
} from 'lucide-react';
import { useCopilot } from '../../context/CopilotContext';

export default function CommandPalette({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { setIsOpen: setCopilotOpen, processCommand } = useCopilot();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const quickActions = [
    {
      title: 'Log an expense',
      desc: 'e.g. "I spent ₹150 on lunch"',
      icon: Wallet,
      color: '#34D399',
      action: () => {
        onClose();
        setCopilotOpen(true);
      },
    },
    {
      title: 'Log a meal',
      desc: 'e.g. "I ate three eggs for breakfast"',
      icon: Utensils,
      color: '#FBBF24',
      action: () => {
        onClose();
        setCopilotOpen(true);
      },
    },
    {
      title: 'Log a workout',
      desc: 'e.g. "Completed Routine A with bench press 40kg"',
      icon: Dumbbell,
      color: '#FB7185',
      action: () => {
        onClose();
        setCopilotOpen(true);
      },
    },
    {
      title: 'Ask your Copilot',
      desc: 'How am I doing this week?',
      icon: Sparkles,
      color: '#38BDF8',
      action: () => {
        onClose();
        setCopilotOpen(true);
      },
    },
    {
      title: 'Go to Finance',
      desc: 'Accounts, budgets, goals & recurring',
      icon: Wallet,
      color: '#34D399',
      action: () => {
        onClose();
        navigate('/finance');
      },
    },
    {
      title: 'Go to Nutrition',
      desc: 'Daily calories, verified items & water',
      icon: Utensils,
      color: '#FBBF24',
      action: () => {
        onClose();
        navigate('/nutrition');
      },
    },
    {
      title: 'Go to Fitness',
      desc: 'Continuous A → B → C → D rotation & PRs',
      icon: Dumbbell,
      color: '#FB7185',
      action: () => {
        onClose();
        navigate('/fitness');
      },
    },
    {
      title: 'Go to Habits',
      desc: 'Streaks, hydration & consistency heat',
      icon: Target,
      color: '#A78BFA',
      action: () => {
        onClose();
        navigate('/habits');
      },
    },
    {
      title: 'Go to Analytics',
      desc: 'Financial, nutritional, physical & habit metrics',
      icon: Activity,
      color: '#38BDF8',
      action: () => {
        onClose();
        navigate('/analytics');
      },
    },
    {
      title: 'Go to Settings',
      desc: 'Profile, preferences & data security',
      icon: Settings,
      color: '#94A3B8',
      action: () => {
        onClose();
        navigate('/settings');
      },
    },
  ];

  const filtered = query.trim()
    ? quickActions.filter(
        (a) =>
          a.title.toLowerCase().includes(query.toLowerCase()) ||
          a.desc.toLowerCase().includes(query.toLowerCase())
      )
    : quickActions;

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/75 backdrop-blur-xl animate-fade-in">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-lg rounded-t-[28px] sm:rounded-[28px] border border-white/10 bg-[#111725]/98 p-5 sm:p-6 shadow-2xl backdrop-blur-2xl z-10 animate-scale-in text-white max-h-[85vh] flex flex-col">
        {/* Mobile drag handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20 sm:hidden" />

        {/* Search Input Bar */}
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.04] px-3.5 py-3 mb-4">
          <Search size={18} className="text-slate-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="What would you like to do? (e.g. log meal, workout...)"
            className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-slate-400 hover:text-white">
              <X size={16} />
            </button>
          )}
        </div>

        {/* Action List */}
        <div className="space-y-1.5 overflow-y-auto pr-1 flex-1 max-h-[50vh]">
          {filtered.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title + idx}
                onClick={item.action}
                className="flex w-full items-center gap-3.5 rounded-xl border border-white/[.05] bg-white/[.02] p-3 text-left hover:bg-white/[.08] hover:border-white/15 transition group"
              >
                <div
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10"
                  style={{
                    color: item.color,
                    background: `${item.color}15`,
                  }}
                >
                  <Icon size={17} strokeWidth={1.8} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-white group-hover:text-sky-300 transition">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">{item.desc}</p>
                </div>
                <ChevronRight size={15} className="text-slate-500 group-hover:text-white transition" />
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-8 text-center text-slate-500 text-xs">
              No matching actions found for "{query}".
            </div>
          )}
        </div>

        {/* Footer Shortcut hint */}
        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-500">
          <span>Press Esc to close</span>
          <span>Shortcut: ⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
