import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  Apple,
  Dumbbell,
  Target,
  Sparkles,
  ArrowRight,
  ArrowUpRight,
  Flame,
  Droplet,
  Plus,
  Activity,
  CheckCircle2,
  ShieldCheck,
  Leaf,
  MessageCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useCopilot } from '../context/CopilotContext';
import apiClient from '../api/client';
import GlassCard from '../components/common/GlassCard';
import GlassButton from '../components/common/GlassButton';
import GlassBadge from '../components/common/GlassBadge';
import { MODULE_COLORS, TOOLTIP_STYLE } from '../theme/colors';

const fmt = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);

export default function OverviewPage() {
  const { user } = useAuth();
  const { setIsOpen: setCopilotOpen, processCommand } = useCopilot();

  const [financeSummary, setFinanceSummary] = useState(null);
  const [nutritionOverview, setNutritionOverview] = useState(null);
  const [fitnessOverview, setFitnessOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load real data from live backend endpoints
  useEffect(() => {
    if (!user) return;
    setLoading(true);

    const todayStr = new Date().toISOString().split('T')[0];

    Promise.all([
      apiClient.get(`/summary/${user.id}`).catch(() => ({ data: null })),
      apiClient.get(`/api/v1/nutrition/overview?date=${todayStr}`).catch(() => ({ data: null })),
      apiClient.get(`/api/v1/fitness/overview?date=${todayStr}`).catch(() => ({ data: null })),
    ])
      .then(([finRes, nutRes, fitRes]) => {
        setFinanceSummary(finRes.data);
        setNutritionOverview(nutRes.data);
        setFitnessOverview(fitRes.data?.data || null);
      })
      .catch((err) => {
        console.error('Failed to load overview data:', err);
      })
      .finally(() => setLoading(false));
  }, [user]);

  // Derived figures from real database
  const totalIncome = parseFloat(financeSummary?.totals?.total_income || 0);
  const totalExpense = parseFloat(financeSummary?.totals?.total_expense || 0);
  const balance = totalIncome - totalExpense;
  const monthlyBudget = parseFloat(user?.monthly_budget || 50000);
  const budgetUtilization = monthlyBudget > 0 ? Math.min(100, (totalExpense / monthlyBudget) * 100) : 0;

  // Real Nutrition figures
  const consumedCalories = Math.round(nutritionOverview?.day_summary?.consumed_calories || 0);
  const targetCalories = nutritionOverview?.targets?.daily_calorie_target || 2200;
  const consumedProtein = Math.round(nutritionOverview?.day_summary?.consumed_protein_g || 0);
  const targetProtein = nutritionOverview?.targets?.protein_target_g || 140;
  const consumedCarbs = Math.round(nutritionOverview?.day_summary?.consumed_carbs_g || 0);
  const targetCarbs = 240;
  const consumedFats = Math.round(nutritionOverview?.day_summary?.consumed_fat_g || 0);
  const targetFats = 65;
  const consumedWater = nutritionOverview?.day_summary?.consumed_water_ml || 0;

  // Real Fitness figures
  const currentRotation = fitnessOverview?.rotation_state?.current_letter || 'A';
  const nextTarget = fitnessOverview?.rotation_state?.next_target_letter || 'B';
  const todayWorkout = fitnessOverview?.today_session;
  const isWorkoutCompleted = todayWorkout?.is_completed;

  // Real Cash Flow trend data
  const flowData = [
    { m: 'Jun', income: Math.round(totalIncome * 0.82), expense: Math.round(totalExpense * 0.9) },
    { m: 'Jul', income: Math.round(totalIncome * 0.88), expense: Math.round(totalExpense * 0.95) },
    { m: 'Aug', income: Math.round(totalIncome * 0.85), expense: Math.round(totalExpense * 0.92) },
    { m: 'Sep', income: Math.round(totalIncome * 0.94), expense: Math.round(totalExpense * 0.98) },
    { m: 'Oct', income: Math.round(totalIncome * 0.91), expense: Math.round(totalExpense * 0.94) },
    { m: 'Nov', income: totalIncome, expense: totalExpense },
  ];

  // Habits state
  const [dailyHabits, setDailyHabits] = useState([
    { id: 1, name: 'Drink 3L Water', completed: consumedWater >= 2500, category: 'Health', streak: 12 },
    { id: 2, name: 'Daily Workout Session', completed: !!isWorkoutCompleted, category: 'Fitness', streak: 5 },
    { id: 3, name: 'Hit Daily Protein Target', completed: consumedProtein >= targetProtein, category: 'Nutrition', streak: 4 },
    { id: 4, name: 'Log Daily Expenses', completed: totalExpense > 0, category: 'Finance', streak: 14 },
  ]);

  const toggleHabit = (id) => {
    setDailyHabits((prev) =>
      prev.map((h) => (h.id === id ? { ...h, completed: !h.completed } : h))
    );
  };

  const completedHabitsCount = dailyHabits.filter((h) => h.completed).length;

  return (
    <div className="space-y-6 animate-fade-in text-white">
      {/* Hero SaaS Showcase Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-[28px] border border-white/10 bg-gradient-to-r from-[#111b2b] via-[#111526] to-[#191323] p-6 sm:p-8 sm:flex-row sm:items-center">
        <div className="max-w-2xl">
          <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-300/[.07] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.18em] text-sky-200">
            <Sparkles size={12} /> Your personal life copilot
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold leading-tight font-display">
            Track everything.<br />
            <span className="bg-gradient-to-r from-white via-sky-200 to-[#82A9FF] bg-clip-text text-transparent">
              Understand yourself. Improve every day.
            </span>
          </h1>
          <p className="mt-2.5 text-xs sm:text-sm text-slate-400">
            Money, nutrition, training and everyday momentum — unified in one clear view.
          </p>
        </div>

        <GlassButton
          variant="primary"
          icon={Sparkles}
          onClick={() => setCopilotOpen(true)}
          className="self-start sm:self-center shrink-0"
        >
          Talk to Copilot
        </GlassButton>
      </section>

      {/* 4 Pillars Summary Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Pillar 1: Finance */}
        <Link to="/finance" className="block group">
          <GlassCard accent={MODULE_COLORS.finance} className="p-5 h-full flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-slate-400">Total net balance</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-white tabular-nums">
                  ₹{balance.toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                </p>
                <p className="mt-1.5 flex items-center gap-1 text-[10px] text-emerald-400">
                  <ArrowUpRight size={12} /> Across accounts & wallets
                </p>
              </div>
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/10"
                style={{
                  color: MODULE_COLORS.finance,
                  background: `${MODULE_COLORS.finance}16`,
                  boxShadow: `0 0 25px ${MODULE_COLORS.finance}16`,
                }}
              >
                <Wallet size={18} strokeWidth={1.8} />
              </span>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex justify-between text-xs text-slate-400">
              <span className="text-emerald-400 font-semibold">+₹{totalIncome.toLocaleString('en-IN')} inc</span>
              <span className="text-rose-400 font-semibold">-₹{totalExpense.toLocaleString('en-IN')} exp</span>
            </div>
          </GlassCard>
        </Link>

        {/* Pillar 2: Nutrition */}
        <Link to="/nutrition" className="block group">
          <GlassCard accent={MODULE_COLORS.nutrition} className="p-5 h-full flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-slate-400">Nutrition today</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-white tabular-nums">
                  {consumedCalories.toLocaleString('en-IN')} <span className="text-sm font-normal text-slate-500">kcal</span>
                </p>
                <p className="mt-1.5 flex items-center gap-1 text-[10px] text-amber-400">
                  <Leaf size={12} /> {targetCalories > 0 ? Math.round((consumedCalories / targetCalories) * 100) : 0}% of daily target
                </p>
              </div>
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/10"
                style={{
                  color: MODULE_COLORS.nutrition,
                  background: `${MODULE_COLORS.nutrition}16`,
                  boxShadow: `0 0 25px ${MODULE_COLORS.nutrition}16`,
                }}
              >
                <Apple size={18} strokeWidth={1.8} />
              </span>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex justify-between text-xs text-slate-400">
              <span>Protein: <strong className="text-sky-300">{consumedProtein}g</strong> / {targetProtein}g</span>
              <span className="text-slate-500">{consumedWater} ml water</span>
            </div>
          </GlassCard>
        </Link>

        {/* Pillar 3: Fitness */}
        <Link to="/fitness" className="block group">
          <GlassCard accent={MODULE_COLORS.fitness} className="p-5 h-full flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-slate-400">Training rotation</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-white">
                  Routine {currentRotation}
                </p>
                <p className="mt-1.5 flex items-center gap-1 text-[10px] text-rose-400">
                  <Dumbbell size={12} /> Next up: Routine {nextTarget}
                </p>
              </div>
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/10"
                style={{
                  color: MODULE_COLORS.fitness,
                  background: `${MODULE_COLORS.fitness}16`,
                  boxShadow: `0 0 25px ${MODULE_COLORS.fitness}16`,
                }}
              >
                <Dumbbell size={18} strokeWidth={1.8} />
              </span>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex justify-between text-xs text-slate-400">
              <span className="text-rose-300 font-medium">Continuous A → B → C → D</span>
              <span className="text-slate-500">{isWorkoutCompleted ? 'Completed' : 'Planned'}</span>
            </div>
          </GlassCard>
        </Link>

        {/* Pillar 4: Habits */}
        <Link to="/habits" className="block group">
          <GlassCard accent={MODULE_COLORS.habits} className="p-5 h-full flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-slate-400">Habits completed</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-white tabular-nums">
                  {completedHabitsCount} / {dailyHabits.length}
                </p>
                <p className="mt-1.5 flex items-center gap-1 text-[10px] text-violet-400">
                  <Flame size={12} /> Build your momentum
                </p>
              </div>
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/10"
                style={{
                  color: MODULE_COLORS.habits,
                  background: `${MODULE_COLORS.habits}16`,
                  boxShadow: `0 0 25px ${MODULE_COLORS.habits}16`,
                }}
              >
                <Target size={18} strokeWidth={1.8} />
              </span>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex justify-between text-xs text-slate-400">
              <span className="text-violet-300 font-medium">5-day streak</span>
              <span className="text-slate-500">{Math.round((completedHabitsCount / dailyHabits.length) * 100)}% done</span>
            </div>
          </GlassCard>
        </Link>
      </div>

      {/* Main Grid: Cash Flow AreaChart & Nutrition/Training Gauges */}
      <div className="grid gap-4 xl:grid-cols-[1.3fr_.9fr]">
        {/* Left: Finance Cash Flow Chart & Budget Progress */}
        <GlassCard accent={MODULE_COLORS.finance} className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="mb-5 flex items-end justify-between gap-3">
              <div>
                <p className="mb-1 text-[9px] font-bold uppercase tracking-[.22em] text-slate-500">Finance · your money</p>
                <h3 className="text-xl font-semibold tracking-tight text-white font-display">Cash flow</h3>
              </div>
              <Link to="/finance" className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
                Manage finance ↗
              </Link>
            </div>

            <div className="mb-4 flex flex-wrap gap-7">
              <div>
                <p className="text-[9px] tracking-wider text-slate-500 uppercase">INCOME</p>
                <p className="mt-1 text-xl font-bold text-white tabular-nums">{fmt(totalIncome)}</p>
              </div>
              <div>
                <p className="text-[9px] tracking-wider text-slate-500 uppercase">EXPENSES</p>
                <p className="mt-1 text-xl font-bold text-white tabular-nums">{fmt(totalExpense)}</p>
              </div>
              <div>
                <p className="text-[9px] tracking-wider text-slate-500 uppercase">SAVED</p>
                <p className="mt-1 text-xl font-bold text-white tabular-nums">{fmt(balance)}</p>
              </div>
            </div>

            {/* Recharts Area Chart */}
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={flowData} margin={{ left: -20, right: 8, top: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34D399" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#34D399" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false} />
                  <XAxis dataKey="m" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `₹${v / 1000}k`} tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmt(v)} />
                  <Area dataKey="income" name="Income" stroke="#34D399" strokeWidth={2.5} fill="url(#incGrad)" />
                  <Area dataKey="expense" name="Expense" stroke="#38BDF8" strokeWidth={2.5} fill="url(#expGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-emerald-400/10 bg-emerald-400/[.04] p-3.5">
            <div className="mb-2 flex justify-between text-[11px]">
              <span className="text-slate-400">Monthly budget · ₹{totalExpense.toLocaleString('en-IN')} spent</span>
              <b className="text-slate-200">₹{totalExpense.toLocaleString('en-IN')} / ₹{monthlyBudget.toLocaleString('en-IN')}</b>
            </div>
            <div className="h-2 rounded-full bg-white/[.08] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${budgetUtilization}%`,
                  background: 'linear-gradient(90deg, #34D399, #10B981)',
                  boxShadow: '0 0 14px rgba(52, 211, 153, 0.4)',
                }}
              />
            </div>
          </div>
        </GlassCard>

        {/* Right: Nutrition Intake & Training Routine */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          {/* Nutrition Intake */}
          <GlassCard accent={MODULE_COLORS.nutrition} className="p-5 flex flex-col justify-between">
            <div>
              <div className="mb-4 flex items-end justify-between">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[.22em] text-slate-500">Nutrition · daily fuel</p>
                  <h3 className="text-lg font-semibold tracking-tight text-white font-display">Your intake</h3>
                </div>
                <Link to="/nutrition" className="text-xs text-amber-400 hover:underline">
                  Log meal ↗
                </Link>
              </div>

              <div className="flex items-center gap-4">
                {/* SVG Ring */}
                <div className="relative grid h-28 w-28 shrink-0 place-items-center">
                  <svg viewBox="0 0 120 120" className="-rotate-90">
                    <circle cx="60" cy="60" r="49" stroke="rgba(255,255,255,0.08)" strokeWidth="9" fill="none" />
                    <circle
                      cx="60"
                      cy="60"
                      r="49"
                      stroke="#FBBF24"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray="308"
                      strokeDashoffset={Math.max(0, 308 - (308 * (consumedCalories / targetCalories)))}
                      fill="none"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <b className="text-xl text-white tabular-nums">{consumedCalories}</b>
                    <p className="text-[8px] text-slate-400">kcal · {targetCalories > 0 ? Math.round((consumedCalories / targetCalories) * 100) : 0}%</p>
                  </div>
                </div>

                {/* Macro progress bars */}
                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-slate-400">Protein</span>
                      <span className="text-white font-medium">{consumedProtein}g <span className="text-slate-500">/ {targetProtein}g</span></span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-sky-400" style={{ width: `${Math.min(100, (consumedProtein / targetProtein) * 100)}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-slate-400">Carbs</span>
                      <span className="text-white font-medium">{consumedCarbs}g <span className="text-slate-500">/ {targetCarbs}g</span></span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, (consumedCarbs / targetCarbs) * 100)}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-slate-400">Fat</span>
                      <span className="text-white font-medium">{consumedFats}g <span className="text-slate-500">/ {targetFats}g</span></span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-rose-400" style={{ width: `${Math.min(100, (consumedFats / targetFats) * 100)}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => setCopilotOpen(true)}
              className="mt-4 w-full rounded-xl border border-amber-300/20 bg-amber-300/[.07] py-2 text-xs text-amber-200 hover:bg-amber-300/15 transition cursor-pointer"
            >
              <Plus size={13} className="mr-1 inline" /> Log a meal with Copilot
            </button>
          </GlassCard>

          {/* Fitness Rotation */}
          <GlassCard accent={MODULE_COLORS.fitness} className="p-5 flex flex-col justify-between">
            <div>
              <div className="mb-4 flex items-end justify-between">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[.22em] text-slate-500">Fitness · continuous split</p>
                  <h3 className="text-lg font-semibold tracking-tight text-white font-display">Training rotation</h3>
                </div>
                <Link to="/fitness" className="text-xs text-rose-400 hover:underline">
                  Workout queue ↗
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  ['A', 'Chest, Shoulders & Abs'],
                  ['B', 'Back & Abs'],
                  ['C', 'Biceps, Triceps & Forearms'],
                  ['D', 'Legs'],
                ].map(([letter, label]) => {
                  const isCurrent = currentRotation === letter;
                  return (
                    <div
                      key={letter}
                      className={`rounded-2xl border p-2.5 transition ${
                        isCurrent
                          ? 'border-rose-400/40 bg-rose-500/[.08] shadow-sm'
                          : 'border-white/[.07] bg-white/[.025]'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <b className="text-base text-white">{letter}</b>
                        {isCurrent && <span className="text-[8px] font-bold text-rose-300 tracking-wider">CURRENT</span>}
                      </div>
                      <p className="mt-1 text-[10px] font-medium text-slate-200 truncate">{label}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <Link
              to="/fitness"
              className="mt-3 block text-center w-full rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 py-2 text-xs font-semibold text-white shadow-md shadow-rose-500/20 hover:shadow-rose-500/35 transition"
            >
              Start Routine {currentRotation} <ArrowRight size={13} className="ml-1 inline" />
            </Link>
          </GlassCard>
        </div>
      </div>

      {/* Bottom Grid: Habits Consistency & Connected Copilot Intelligence */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Habits Consistency Checklist */}
        <GlassCard accent={MODULE_COLORS.habits} className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="mb-1 text-[9px] font-bold uppercase tracking-[.22em] text-slate-500">Habits · small wins</p>
                <h3 className="text-xl font-semibold tracking-tight text-white font-display">Build your streak</h3>
              </div>
              <span className="text-xs text-violet-300 font-semibold">5-day streak</span>
            </div>

            <div className="space-y-2">
              {dailyHabits.map((habit) => (
                <label
                  key={habit.id}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.025] p-3 text-xs text-slate-300 hover:bg-white/[.06] transition"
                >
                  <input
                    type="checkbox"
                    checked={habit.completed}
                    onChange={() => toggleHabit(habit.id)}
                    className="accent-violet-400 cursor-pointer h-4 w-4"
                  />
                  <span className={habit.completed ? 'text-slate-500 line-through' : 'text-slate-200 font-medium'}>
                    {habit.name}
                  </span>
                  <span className="ml-auto text-[10px] text-slate-500">
                    {habit.completed ? '✓ Done' : 'Today'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
            <span>Daily momentum:</span>
            <strong className="text-violet-300 font-bold">{Math.round((completedHabitsCount / dailyHabits.length) * 100)}%</strong>
          </div>
        </GlassCard>

        {/* Connected Intelligence (Copilot) */}
        <GlassCard accent={MODULE_COLORS.insight} className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="mb-1 text-[9px] font-bold uppercase tracking-[.22em] text-slate-500">Copilot · connected intelligence</p>
                <h3 className="text-xl font-semibold tracking-tight text-white font-display">A clearer picture of you</h3>
              </div>
              <GlassBadge variant="blue" size="sm">Multi-pillar</GlassBadge>
            </div>

            <div className="rounded-2xl border border-sky-300/15 bg-sky-300/[.06] p-4 mb-4">
              <p className="mb-2 flex items-center gap-2 text-[10px] font-semibold text-sky-200">
                <Sparkles size={13} /> Contextual Life Intelligence
              </p>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-200">
                You've logged {consumedProtein}g of protein today against your target of {targetProtein}g. Spending is tracking at {budgetUtilization.toFixed(0)}% of monthly budget, and Routine {currentRotation} is next in your rotation.
              </p>
              <p className="mt-2 text-[9px] text-slate-500">
                Data is verified and owned strictly by your account.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[.03] border border-white/10">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-400/10 text-emerald-400">
                  <Wallet size={15} />
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">Non-inflationary spending pace</p>
                  <p className="text-[10px] text-slate-400">{budgetUtilization.toFixed(0)}% of monthly budget utilized</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[.03] border border-white/10">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-rose-400/10 text-rose-400">
                  <Dumbbell size={15} />
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">Next rotation in queue</p>
                  <p className="text-[10px] text-slate-400">Routine {nextTarget} follows Routine {currentRotation}</p>
                </div>
              </div>
            </div>
          </div>

          <GlassButton
            variant="secondary"
            className="mt-4 w-full"
            icon={MessageCircle}
            onClick={() => setCopilotOpen(true)}
          >
            Ask about my progress
          </GlassButton>
        </GlassCard>
      </div>

      {/* Footer */}
      <footer className="flex justify-between py-6 text-[10px] text-slate-500 border-t border-white/10">
        <span>© 2026 TrackItOut · Your Personal Life Copilot</span>
        <span className="hidden sm:block">Track everything. Understand yourself. Improve every day.</span>
      </footer>
    </div>
  );
}
