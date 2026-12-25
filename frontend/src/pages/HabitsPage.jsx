import React, { useState } from 'react';
import {
  CheckSquare,
  Droplet,
  Moon,
  BookOpen,
  Plus,
  Flame,
  Award,
  Sparkles,
  Calendar,
  Layers,
  TrendingUp,
} from 'lucide-react';
import GlassCard from '../components/common/GlassCard';
import GlassButton from '../components/common/GlassButton';
import GlassInput from '../components/common/GlassInput';
import GlassModal from '../components/common/GlassModal';
import GlassBadge from '../components/common/GlassBadge';
import GlassSelect from '../components/common/GlassSelect';
import ProgressRing from '../components/common/ProgressRing';

export default function HabitsPage() {
  const [waterMl, setWaterMl] = useState(2250);
  const waterTarget = 3000;
  const [isAddHabitModalOpen, setIsAddHabitModalOpen] = useState(false);

  const [habits, setHabits] = useState([
    { id: 1, name: 'Drink 3L Water', category: 'Health', streak: 12, completed: true },
    { id: 2, name: 'Chest & Shoulders Workout (Split A)', category: 'Fitness', streak: 5, completed: true },
    { id: 3, name: 'Read 30 mins', category: 'Learning', streak: 8, completed: false },
    { id: 4, name: 'Sleep 8 Hours', category: 'Rest', streak: 3, completed: false },
    { id: 5, name: 'Review Daily Spending Ledger', category: 'Finance', streak: 14, completed: true },
  ]);

  const [newHabitForm, setNewHabitForm] = useState({
    name: '',
    category: 'Health',
    frequency: 'Daily',
  });

  const toggleHabit = (id) => {
    setHabits((prev) =>
      prev.map((h) => (h.id === id ? { ...h, completed: !h.completed } : h))
    );
  };

  const addWater = (amount) => {
    setWaterMl((prev) => Math.min(5000, prev + amount));
  };

  const handleCreateHabit = (e) => {
    e.preventDefault();
    if (!newHabitForm.name.trim()) return;
    const newHabit = {
      id: Date.now(),
      name: newHabitForm.name,
      category: newHabitForm.category,
      streak: 1,
      completed: false,
    };
    setHabits((prev) => [newHabit, ...prev]);
    setIsAddHabitModalOpen(false);
    setNewHabitForm({ name: '', category: 'Health', frequency: 'Daily' });
  };

  const completedCount = habits.filter((h) => h.completed).length;
  const completionPercent = Math.round((completedCount / habits.length) * 100);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 glass-card-gradient border border-white/90 shadow-glass-md">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-electric-blue uppercase tracking-wider flex items-center gap-1.5">
              <CheckSquare size={13} /> Habit & Lifestyle Mastery
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Daily Habits & Streaks
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Maintain daily micro-routines, build compound streaks, and track continuous hydration.
          </p>
        </div>

        <GlassButton
          variant="primary"
          size="md"
          icon={Plus}
          onClick={() => setIsAddHabitModalOpen(true)}
          className="shadow-sm hover:shadow-electric-blue/30"
        >
          <span>New Habit</span>
        </GlassButton>
      </div>

      {/* Hydration & Overview Ring Hero */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left: Hydration Tracker */}
        <div className="md:col-span-8">
          <GlassCard variant="highlight" className="h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-cyan-500/15 text-cyan-600 shadow-sm">
                    <Droplet size={22} />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-white text-base">Continuous Hydration Tracker</h3>
                    <p className="text-xs text-slate-400">Daily Target: {waterTarget} ml</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-extrabold text-cyan-600 tracking-tight">{waterMl} ml</div>
                  <div className="text-[11px] font-bold text-slate-400">
                    {Math.round((waterMl / waterTarget) * 100)}% of Target
                  </div>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden mb-4 p-0.5 border border-white/10/50">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-electric-blue to-aqua-teal transition-all duration-500"
                  style={{ width: `${Math.min(100, (waterMl / waterTarget) * 100)}%` }}
                />
              </div>
            </div>

            {/* Quick add water buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
              <span className="text-xs text-slate-400 font-medium mr-2">Quick Log:</span>
              <button
                type="button"
                onClick={() => addWater(250)}
                className="px-3.5 py-1.5 rounded-xl bg-white/[.05] hover:bg-white text-xs font-bold text-white border border-white/10 shadow-sm hover:shadow transition cursor-pointer"
              >
                +250 ml (1 Glass)
              </button>
              <button
                type="button"
                onClick={() => addWater(500)}
                className="px-3.5 py-1.5 rounded-xl bg-white/[.05] hover:bg-white text-xs font-bold text-white border border-white/10 shadow-sm hover:shadow transition cursor-pointer"
              >
                +500 ml (1 Bottle)
              </button>
              <button
                type="button"
                onClick={() => addWater(1000)}
                className="px-3.5 py-1.5 rounded-xl bg-white/[.05] hover:bg-white text-xs font-bold text-white border border-white/10 shadow-sm hover:shadow transition cursor-pointer"
              >
                +1,000 ml (1 Flask)
              </button>
            </div>
          </GlassCard>
        </div>

        {/* Right: Daily Score Ring */}
        <div className="md:col-span-4">
          <GlassCard variant="standard" className="h-full flex flex-col items-center justify-center text-center p-6">
            <ProgressRing
              radius={55}
              stroke={8}
              progress={completionPercent}
              startColor="#397FE8"
              endColor="#A9EDE5"
            >
              <div className="text-center">
                <span className="text-2xl font-extrabold text-white">{completionPercent}%</span>
                <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Done</span>
              </div>
            </ProgressRing>
            <h4 className="font-extrabold text-white text-sm mt-3">Daily Habit Score</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              {completedCount} of {habits.length} routines completed today
            </p>
          </GlassCard>
        </div>
      </div>

      {/* Habits List Card */}
      <GlassCard variant="standard">
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10 mb-4">
          <div>
            <h3 className="font-extrabold text-white text-base">Active Habits Checklist</h3>
            <p className="text-xs text-slate-400">Click to toggle daily status and maintain unbroken streaks</p>
          </div>
          <GlassBadge variant="blue" size="sm">
            {completedCount} / {habits.length} Complete
          </GlassBadge>
        </div>

        <div className="space-y-3">
          {habits.map((habit) => (
            <div
              key={habit.id}
              onClick={() => toggleHabit(habit.id)}
              className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[.05] border border-white/10/70 hover:border-electric-blue/40 hover:bg-white cursor-pointer transition shadow-sm"
            >
              <div className="flex items-center gap-3.5">
                <input
                  type="checkbox"
                  checked={habit.completed}
                  onChange={() => toggleHabit(habit.id)}
                  className="w-5 h-5 rounded-lg text-electric-blue focus:ring-electric-blue cursor-pointer"
                />
                <div>
                  <h4
                    className={`text-sm font-bold tracking-tight ${
                      habit.completed ? 'line-through text-slate-400' : 'text-white'
                    }`}
                  >
                    {habit.name}
                  </h4>
                  <span className="text-[11px] text-slate-400 font-medium">{habit.category}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <GlassBadge variant={habit.completed ? 'mint' : 'lavender'} size="sm">
                  <Flame size={12} className="inline mr-1 text-rose-500" />
                  {habit.streak} day streak
                </GlassBadge>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Modal: New Habit */}
      <GlassModal
        isOpen={isAddHabitModalOpen}
        onClose={() => setIsAddHabitModalOpen(false)}
        title="Create New Habit"
        subtitle="Set up a routine with custom target and streak tracking"
      >
        <form onSubmit={handleCreateHabit} className="space-y-4">
          <GlassInput
            label="Habit Name"
            placeholder="e.g. Read for 30 minutes, 10k Steps"
            value={newHabitForm.name}
            onChange={(e) => setNewHabitForm({ ...newHabitForm, name: e.target.value })}
            required
          />

          <GlassSelect
            label="Category"
            value={newHabitForm.category}
            onChange={(e) => setNewHabitForm({ ...newHabitForm, category: e.target.value })}
            options={['Health', 'Fitness', 'Learning', 'Rest', 'Finance', 'Mindfulness']}
          />

          <GlassSelect
            label="Target Frequency"
            value={newHabitForm.frequency}
            onChange={(e) => setNewHabitForm({ ...newHabitForm, frequency: e.target.value })}
            options={['Daily', 'Weekdays (5 days/week)', 'Weekends', '3 times per week']}
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <GlassButton variant="ghost" size="sm" onClick={() => setIsAddHabitModalOpen(false)}>
              Cancel
            </GlassButton>
            <GlassButton type="submit" variant="primary" size="sm">
              Create Habit
            </GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}
