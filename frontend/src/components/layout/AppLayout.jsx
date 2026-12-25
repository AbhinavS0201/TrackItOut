import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import CopilotFloatingTrigger from '../copilot/CopilotFloatingTrigger';
import CopilotChatPanel from '../copilot/CopilotChatPanel';
import CommandPalette from '../common/CommandPalette';

export default function AppLayout({ children, title }) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);

  // Global Ctrl+K / ⌘K listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-[#05060A] text-white flex relative overflow-x-hidden selection:bg-sky-500/30 selection:text-white">
      {/* Decorative ambient background glowing orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="orb left-[10%] top-[-15%] h-[480px] w-[480px] bg-indigo-600/20" />
        <div className="orb right-[-12%] top-[20%] h-[420px] w-[420px] bg-teal-500/10" />
        <div className="orb bottom-[-20%] left-[35%] h-[430px] w-[430px] bg-rose-500/10" />
      </div>

      {/* Grain overlay */}
      <div className="grain pointer-events-none fixed inset-0 z-0" />

      {/* Sidebar with collapse toggle */}
      <Sidebar
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
      />

      {/* Main Content Area */}
      <div
        className={`relative z-10 flex-1 flex flex-col ${
          isCollapsed ? 'lg:pl-[78px]' : 'lg:pl-64'
        } min-w-0 transition-all duration-300 ease-in-out`}
      >
        <Header
          onMenuClick={() => setIsMobileOpen(true)}
          title={title}
          onOpenCommand={() => setIsCommandOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto w-full animate-fade-in">
          {children}
        </main>
      </div>

      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
      />

      {/* Global AI Copilot Voice & Chat Elements */}
      <CopilotFloatingTrigger />
      <CopilotChatPanel />
    </div>
  );
}
