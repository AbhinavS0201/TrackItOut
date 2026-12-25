import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  Utensils,
  Dumbbell,
  Target,
  LineChart,
  Sparkles,
  Settings,
  LogOut,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCopilot } from '../../context/CopilotContext';
import { MODULE_COLORS } from '../../theme/colors';

export default function Sidebar({ isMobileOpen, setIsMobileOpen, isCollapsed, setIsCollapsed }) {
  const { user, logout } = useAuth();
  const { setIsOpen: setCopilotOpen } = useCopilot();
  const navigate = useNavigate();

  const navItems = [
    { name: 'Overview', path: '/dashboard', icon: LayoutDashboard, color: MODULE_COLORS.insight },
    { name: 'Finance', path: '/finance', icon: Wallet, color: MODULE_COLORS.finance },
    { name: 'Nutrition', path: '/nutrition', icon: Utensils, color: MODULE_COLORS.nutrition },
    { name: 'Fitness', path: '/fitness', icon: Dumbbell, color: MODULE_COLORS.fitness },
    { name: 'Habits', path: '/habits', icon: Target, color: MODULE_COLORS.habits },
    { name: 'Analytics', path: '/analytics', icon: LineChart, color: MODULE_COLORS.insight },
    { name: 'AI Copilot', action: () => setCopilotOpen(true), icon: Sparkles, color: MODULE_COLORS.insight, badge: 'AI' },
    { name: 'Settings', path: '/settings', icon: Settings, color: '#94A3B8' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const closeMobile = () => {
    if (setIsMobileOpen) setIsMobileOpen(false);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-md lg:hidden transition-opacity"
          onClick={closeMobile}
        />
      )}

      {/* Main Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 glass-sidebar text-white flex flex-col justify-between transition-all duration-300 ease-in-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isCollapsed ? 'lg:w-[78px]' : 'lg:w-64'} w-64`}
      >
        {/* Top Logo & Brand */}
        <div>
          <div className="flex items-center justify-between px-4 py-5 border-b border-white/10 relative">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-indigo-500 to-teal-400 flex items-center justify-center font-black text-xl text-white shadow-lg shadow-sky-500/25 flex-shrink-0">
                T
              </div>
              {!isCollapsed && (
                <div className="overflow-hidden transition-opacity duration-200">
                  <h1 className="text-base font-bold tracking-tight text-white leading-none font-display">
                    Track<span className="text-sky-400">It</span>Out
                  </h1>
                  <p className="text-[9px] text-slate-400 font-semibold uppercase tracking-[.18em] mt-1">
                    Life Copilot
                  </p>
                </div>
              )}
            </div>

            {/* Mobile close button */}
            <button
              onClick={closeMobile}
              className="lg:hidden p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>

            {/* Desktop Collapse Toggle */}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden lg:flex absolute -right-3 top-6 w-6 h-6 rounded-full bg-[#111725] border border-white/20 text-slate-400 hover:text-white items-center justify-center shadow-md hover:scale-105 transition"
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
            </button>
          </div>

          {/* Navigation Items List */}
          <nav className="p-3 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const color = item.color;

              if (item.action) {
                return (
                  <button
                    key={item.name}
                    onClick={() => {
                      item.action();
                      closeMobile();
                    }}
                    title={isCollapsed ? item.name : undefined}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3.5 py-2.5'
                    } rounded-2xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/[.07] transition-all group`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/10"
                        style={{
                          color,
                          background: `${color}14`,
                        }}
                      >
                        <Icon size={17} strokeWidth={1.8} />
                      </div>
                      {!isCollapsed && <span className="text-slate-300 group-hover:text-white">{item.name}</span>}
                    </div>
                    {!isCollapsed && item.badge && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-300 border border-sky-400/30">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              }

              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={closeMobile}
                  title={isCollapsed ? item.name : undefined}
                  className={({ isActive }) =>
                    `flex items-center ${
                      isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3.5 py-2.5'
                    } rounded-2xl text-xs font-semibold transition-all group ${
                      isActive
                        ? 'bg-white/[.08] text-white'
                        : 'text-slate-400 hover:text-white hover:bg-white/[.05]'
                    }`
                  }
                  style={({ isActive }) =>
                    isActive
                      ? {
                          border: `1px solid ${color}40`,
                          boxShadow: `0 0 20px ${color}18`,
                        }
                      : {}
                  }
                >
                  {({ isActive }) => (
                    <div className="flex items-center gap-3">
                      <div
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/10"
                        style={{
                          color: isActive ? color : '#94A3B8',
                          background: isActive ? `${color}20` : 'rgba(255,255,255,0.03)',
                        }}
                      >
                        <Icon size={17} strokeWidth={1.8} />
                      </div>
                      {!isCollapsed && (
                        <span className={isActive ? 'text-white font-bold' : 'text-slate-300 group-hover:text-white'}>
                          {item.name}
                        </span>
                      )}
                    </div>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout Footer */}
        <div className="p-3 border-t border-white/10 bg-white/[.02]">
          <div
            className={`flex items-center ${
              isCollapsed ? 'justify-center' : 'justify-between p-2'
            } rounded-2xl bg-white/[.04] border border-white/10 mb-2`}
          >
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-white font-bold flex items-center justify-center text-xs flex-shrink-0 shadow-sm">
                {(user?.name || 'U').charAt(0).toUpperCase()}
              </div>
              {!isCollapsed && (
                <div className="overflow-hidden">
                  <p className="text-xs font-semibold text-white truncate leading-tight">
                    {user?.name || 'TrackItOut User'}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate mt-0.5">{user?.email || ''}</p>
                </div>
              )}
            </div>
            {!isCollapsed && (
              <button
                onClick={handleLogout}
                title="Log out"
                className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 rounded-lg transition"
              >
                <LogOut size={15} />
              </button>
            )}
          </div>

          {!isCollapsed && (
            <div className="text-center pt-1">
              <p className="text-[9px] text-slate-500 font-medium">TrackItOut SaaS v2.5 • Premium</p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
