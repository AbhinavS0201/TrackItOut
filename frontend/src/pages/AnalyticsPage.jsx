import React, { useState, useEffect } from 'react';
import {
  Activity,
  Wallet,
  Apple,
  Dumbbell,
  Target,
  Sparkles,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Filter,
  PieChart as PieIcon,
  BarChart2,
  ShieldCheck,
  Flame,
  Droplet,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Layers,
  Award,
  Clock,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import apiClient from '../api/client';
import GlassCard from '../components/common/GlassCard';
import GlassButton from '../components/common/GlassButton';
import GlassBadge from '../components/common/GlassBadge';
import SkeletonLoader from '../components/common/SkeletonLoader';
import { MODULE_COLORS, TOOLTIP_STYLE, CHART_PALETTE } from '../theme/colors';

const fmt = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n || 0);

export default function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'finance' | 'nutrition' | 'fitness' | 'habits'
  const [timeRange, setTimeRange] = useState('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showCustomRange, setShowCustomRange] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);

  // Fetch Analytics from Backend API
  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      let url = `/api/v1/analytics/overview?timeRange=${timeRange}`;
      if (timeRange === 'custom' && customStart && customEnd) {
        url += `&startDate=${customStart}&endDate=${customEnd}`;
      }
      const res = await apiClient.get(url);
      if (res.data && res.data.success) {
        setAnalyticsData(res.data.data);
      } else {
        throw new Error(res.data?.message || 'Failed to load analytics');
      }
    } catch (err) {
      console.error('Analytics load error:', err);
      setError(err.response?.data?.message || err.message || 'Error loading analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [timeRange]);

  const handleApplyCustom = (e) => {
    e.preventDefault();
    if (customStart && customEnd) {
      setTimeRange('custom');
      fetchAnalytics();
    }
  };

  const timeRangeOptions = [
    { id: 'today', label: 'Today' },
    { id: '7d', label: 'Last 7 Days' },
    { id: '30d', label: 'Last 30 Days' },
    { id: 'this_month', label: 'This Month' },
    { id: 'last_month', label: 'Last Month' },
    { id: '3m', label: 'Last 3 Months' },
    { id: 'this_year', label: 'This Year' },
    { id: 'custom', label: 'Custom Range' },
  ];

  const tabs = [
    { id: 'overview', label: 'Unified Overview', icon: Activity, color: MODULE_COLORS.insight },
    { id: 'finance', label: 'Finance Analytics', icon: Wallet, color: MODULE_COLORS.finance },
    { id: 'nutrition', label: 'Nutrition Intelligence', icon: Apple, color: MODULE_COLORS.nutrition },
    { id: 'fitness', label: 'Fitness & Progression', icon: Dumbbell, color: MODULE_COLORS.fitness },
    { id: 'habits', label: 'Habit Consistency', icon: Target, color: MODULE_COLORS.habits },
  ];

  return (
    <div className="space-y-6 animate-fade-in text-white">
      {/* Top Header & Time Filter Bar */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 sm:p-7 glass-card-gradient border border-white/10 shadow-glass-md relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
              <Activity size={14} /> Life Intelligence & Analytics Engine
            </span>
            <GlassBadge variant="sky" size="sm">Multi-Pillar</GlassBadge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight font-display">
            Life Analytics & Progression Trends
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Correlate your financial velocity, nutritional adherence, resistance training progression, and daily habit consistency.
          </p>
        </div>

        {/* Date Filter Pills */}
        <div className="relative z-10 flex flex-wrap items-center gap-1.5 bg-black/30 p-1.5 rounded-2xl border border-white/10">
          {timeRangeOptions.map((opt) => (
            <button
              key={opt.id}
              onClick={() => {
                if (opt.id === 'custom') {
                  setShowCustomRange(true);
                } else {
                  setShowCustomRange(false);
                  setTimeRange(opt.id);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer select-none ${
                timeRange === opt.id
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-white/[.07]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Custom Date Range Picker Dropdown */}
      {showCustomRange && (
        <form onSubmit={handleApplyCustom} className="p-4 rounded-2xl border border-white/10 bg-[#111725] flex flex-wrap items-center gap-3 animate-fade-in">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
            <Calendar size={15} className="text-sky-400" /> Custom Range:
          </div>
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            required
            className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/[.05] text-xs text-white outline-none focus:border-sky-400"
          />
          <span className="text-slate-500 text-xs">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            required
            className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/[.05] text-xs text-white outline-none focus:border-sky-400"
          />
          <GlassButton type="submit" variant="primary" size="sm">
            Apply Custom Filter
          </GlassButton>
        </form>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-3 overflow-x-auto scrollbar-none">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white/[.08] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/[.04]'
              }`}
              style={
                isActive
                  ? {
                      borderColor: `${tab.color}40`,
                      boxShadow: `0 0 20px ${tab.color}15`,
                      borderWidth: '1px',
                    }
                  : {}
              }
            >
              <Icon size={16} style={{ color: isActive ? tab.color : '#94A3B8' }} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4">
          <SkeletonLoader variant="card" count={3} />
        </div>
      )}

      {/* Error Display */}
      {!loading && error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={fetchAnalytics} className="underline font-bold">Try again</button>
        </div>
      )}

      {/* ─── TAB 1: UNIFIED OVERVIEW ────────────────────────────────────────── */}
      {!loading && analyticsData && activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Health Score & Multi-Pillar Radar */}
          <div className="grid gap-4 md:grid-cols-12">
            {/* Unified Score Card */}
            <GlassCard accent={MODULE_COLORS.insight} className="md:col-span-4 p-6 flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">Life OS Consistency</p>
                <h3 className="text-xl font-bold text-white mt-1 font-display">Unified Health Score</h3>
                <div className="mt-5 flex items-center gap-4">
                  <div className="relative grid h-24 w-24 shrink-0 place-items-center">
                    <svg viewBox="0 0 100 100" className="-rotate-90">
                      <circle cx="50" cy="50" r="42" stroke="rgba(255,255,255,0.08)" strokeWidth="8" fill="none" />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        stroke="#38BDF8"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray="264"
                        strokeDashoffset={264 - (264 * (analyticsData.unifiedHealthScore || 0)) / 100}
                        fill="none"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <span className="text-2xl font-black text-white tabular-nums">{analyticsData.unifiedHealthScore}</span>
                      <p className="text-[8px] text-slate-400">/ 100</p>
                    </div>
                  </div>
                  <div className="text-xs space-y-1 text-slate-300">
                    <p className="font-semibold text-white">4-Pillar Weighted Score</p>
                    <p className="text-[11px] text-slate-400">Derived from actual financial savings, macro targets, workouts, and daily habits.</p>
                  </div>
                </div>
              </div>

              {/* Sub-Pillar breakdown bars */}
              <div className="mt-5 pt-4 border-t border-white/10 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-emerald-300">Finance ({analyticsData.pillarScores?.finance || 0}/25)</span>
                  <span className="text-sky-300">Nutrition ({analyticsData.pillarScores?.nutrition || 0}/25)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-rose-300">Fitness ({analyticsData.pillarScores?.fitness || 0}/25)</span>
                  <span className="text-violet-300">Habits ({analyticsData.pillarScores?.habits || 0}/25)</span>
                </div>
              </div>
            </GlassCard>

            {/* Cross-Domain Correlations */}
            <GlassCard accent={MODULE_COLORS.insight} className="md:col-span-8 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">Connected Intelligence</p>
                    <h3 className="text-xl font-bold text-white font-display">Factual Cross-Domain Correlations</h3>
                  </div>
                  <GlassBadge variant="sky" size="sm">Rule-Based Insights</GlassBadge>
                </div>

                <div className="space-y-3">
                  {analyticsData.correlations && analyticsData.correlations.length > 0 ? (
                    analyticsData.correlations.map((corr, idx) => (
                      <div key={idx} className="p-3.5 rounded-2xl border border-white/10 bg-white/[.03] space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                            <Sparkles size={13} /> {corr.title}
                          </span>
                          <span className="text-[10px] text-slate-500">{corr.domains.join(' + ')}</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{corr.observation}</p>
                        <p className="text-[9px] text-slate-500 italic mt-1">*{corr.caveat}</p>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Insufficient historical data to establish statistically supported cross-domain correlations for this period.
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-white/10 flex justify-between text-[10px] text-slate-500">
                <span>Observational analytics only.</span>
                <span>Correlation strictly distinguished from causation.</span>
              </div>
            </GlassCard>
          </div>

          {/* 4 Pillars Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <GlassCard accent={MODULE_COLORS.finance} className="p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-slate-400">Net Cash Flow</p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-white tabular-nums">
                    {fmt(analyticsData.finance?.summary?.netCashFlow)}
                  </p>
                  <p className="mt-1 text-[10px] text-emerald-400">
                    Savings Rate: {analyticsData.finance?.summary?.savingsRate?.toFixed(1)}%
                  </p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-400">
                  <Wallet size={18} />
                </span>
              </div>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.nutrition} className="p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-slate-400">Avg Daily Calories</p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-white tabular-nums">
                    {Math.round(analyticsData.nutrition?.averages?.calories || 0)} <span className="text-sm font-normal text-slate-500">kcal</span>
                  </p>
                  <p className="mt-1 text-[10px] text-amber-400">
                    Protein: {Math.round(analyticsData.nutrition?.averages?.protein || 0)}g / day
                  </p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-400/15 text-amber-400">
                  <Apple size={18} />
                </span>
              </div>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.fitness} className="p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-slate-400">Completed Workouts</p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-white tabular-nums">
                    {analyticsData.fitness?.summary?.completedWorkouts || 0} <span className="text-sm font-normal text-slate-500">sessions</span>
                  </p>
                  <p className="mt-1 text-[10px] text-rose-400">
                    Volume: {Math.round(analyticsData.fitness?.summary?.totalVolumeKg || 0).toLocaleString('en-IN')} kg
                  </p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-rose-400/15 text-rose-400">
                  <Dumbbell size={18} />
                </span>
              </div>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.habits} className="p-5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs text-slate-400">Habit Consistency</p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-white tabular-nums">
                    {analyticsData.habits?.consistencyScore || 0}%
                  </p>
                  <p className="mt-1 text-[10px] text-violet-400">
                    Active Habits: {analyticsData.habits?.habitPerformance?.length || 4}
                  </p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-400/15 text-violet-400">
                  <Target size={18} />
                </span>
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* ─── TAB 2: FINANCE ANALYTICS ───────────────────────────────────────── */}
      {!loading && analyticsData?.finance && activeTab === 'finance' && (
        <div className="space-y-6">
          {/* Summary Row */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <GlassCard accent={MODULE_COLORS.finance} className="p-5">
              <p className="text-xs text-slate-400">Total Income</p>
              <p className="mt-2 text-2xl font-bold text-emerald-400 tabular-nums">
                {fmt(analyticsData.finance.summary.totalIncome)}
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                Period change: {analyticsData.finance.summary.incomeChangePct?.toFixed(1)}%
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.finance} className="p-5">
              <p className="text-xs text-slate-400">Total Expenses (Excl. Transfers)</p>
              <p className="mt-2 text-2xl font-bold text-rose-400 tabular-nums">
                {fmt(analyticsData.finance.summary.totalExpense)}
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                Period change: {analyticsData.finance.summary.expenseChangePct?.toFixed(1)}%
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.finance} className="p-5">
              <p className="text-xs text-slate-400">Net Retained Cash Flow</p>
              <p className="mt-2 text-2xl font-bold text-white tabular-nums">
                {fmt(analyticsData.finance.summary.netCashFlow)}
              </p>
              <p className="mt-1 text-[10px] text-emerald-400">
                Savings Rate: {analyticsData.finance.summary.savingsRate?.toFixed(1)}%
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.finance} className="p-5">
              <p className="text-xs text-slate-400">Total Wealth Balance</p>
              <p className="mt-2 text-2xl font-bold text-sky-400 tabular-nums">
                {fmt(analyticsData.finance.summary.totalBalance)}
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                Across {analyticsData.finance.accountAnalysis?.length || 0} active accounts
              </p>
            </GlassCard>
          </div>

          {/* Charts Row: Cash Flow Trend & Category Breakdown */}
          <div className="grid gap-4 xl:grid-cols-[1.3fr_.9fr]">
            <GlassCard accent={MODULE_COLORS.finance} className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white font-display">Cash Flow Velocity</h3>
                  <p className="text-xs text-slate-400">Chronological daily income and non-transfer expenditure</p>
                </div>
                <GlassBadge variant="emerald" size="sm">Zero-Sum Compliant</GlassBadge>
              </div>

              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analyticsData.finance.cashFlowTrend} margin={{ left: -15, right: 10, top: 10 }}>
                    <defs>
                      <linearGradient id="finInc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34D399" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#34D399" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="finExp" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FB7185" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#FB7185" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => `₹${v / 1000}k`} tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmt(v)} />
                    <Area dataKey="income" name="Income" stroke="#34D399" strokeWidth={2} fill="url(#finInc)" />
                    <Area dataKey="expense" name="Expense" stroke="#FB7185" strokeWidth={2} fill="url(#finExp)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            {/* Expense Categories Donut */}
            <GlassCard accent={MODULE_COLORS.finance} className="p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-white font-display mb-1">Expense by Category</h3>
                <p className="text-xs text-slate-400 mb-4">Expenditure distribution across categories</p>
                {analyticsData.finance.categoryBreakdown?.length > 0 ? (
                  <div className="h-[210px] w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analyticsData.finance.categoryBreakdown}
                          dataKey="amount"
                          nameKey="category"
                          cx="50%"
                          cy="50%"
                          outerRadius={75}
                          innerRadius={45}
                          paddingAngle={3}
                        >
                          {analyticsData.finance.categoryBreakdown.map((entry, idx) => (
                            <Cell key={`cell-${idx}`} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val) => fmt(val)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-500">No categorized expenses recorded for this period.</div>
                )}
              </div>

              {/* Top Category List */}
              <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
                {analyticsData.finance.categoryBreakdown?.slice(0, 3).map((c, idx) => (
                  <div key={idx} className="flex justify-between text-xs">
                    <span className="text-slate-300">{c.category}</span>
                    <span className="font-semibold text-white">{fmt(c.amount)} ({c.percentage.toFixed(0)}%)</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>

          {/* Budgets & Savings Goals Progress */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Category Budgets */}
            <GlassCard accent={MODULE_COLORS.finance} className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-white font-display mb-3">Category Budget Utilization</h3>
              <div className="space-y-3">
                {analyticsData.finance.budgetAnalysis?.map((b) => (
                  <div key={b.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-300">{b.category}</span>
                      <span className={b.isOverspent ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                        {fmt(b.spent)} / {fmt(b.budget)} ({b.utilizationPct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          b.isOverspent ? 'bg-rose-500' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            {/* Savings Goals */}
            <GlassCard accent={MODULE_COLORS.finance} className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-white font-display mb-3">Financial Savings Goals</h3>
              <div className="space-y-3">
                {analyticsData.finance.savingsGoalsProgress?.map((g) => (
                  <div key={g.id} className="p-3 rounded-xl border border-white/10 bg-white/[.02] space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-white">{g.name}</span>
                      <span className="text-sky-300">{g.percentComplete.toFixed(0)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-sky-400" style={{ width: `${g.percentComplete}%` }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Saved: {fmt(g.currentAmount)}</span>
                      <span>Target: {fmt(g.targetAmount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* ─── TAB 3: NUTRITION ANALYTICS ─────────────────────────────────────── */}
      {!loading && analyticsData?.nutrition && activeTab === 'nutrition' && (
        <div className="space-y-6">
          {/* Summary Row */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <GlassCard accent={MODULE_COLORS.nutrition} className="p-5">
              <p className="text-xs text-slate-400">Avg Daily Calories</p>
              <p className="mt-2 text-2xl font-bold text-amber-300 tabular-nums">
                {Math.round(analyticsData.nutrition.averages.calories)} <span className="text-sm font-normal text-slate-500">kcal</span>
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                Target: {analyticsData.nutrition.targets.calories} kcal/day
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.nutrition} className="p-5">
              <p className="text-xs text-slate-400">Avg Daily Protein</p>
              <p className="mt-2 text-2xl font-bold text-sky-300 tabular-nums">
                {Math.round(analyticsData.nutrition.averages.protein)} <span className="text-sm font-normal text-slate-500">g</span>
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                Target: {analyticsData.nutrition.targets.protein} g/day
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.nutrition} className="p-5">
              <p className="text-xs text-slate-400">Target Adherence Days</p>
              <p className="mt-2 text-2xl font-bold text-emerald-400 tabular-nums">
                {analyticsData.nutrition.compliance.daysMeetingProtein} / {analyticsData.nutrition.compliance.loggedDays}
              </p>
              <p className="mt-1 text-[10px] text-emerald-400">
                {analyticsData.nutrition.compliance.proteinAdherencePct.toFixed(0)}% Protein Compliance
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.nutrition} className="p-5">
              <p className="text-xs text-slate-400">Verified Product Ratio</p>
              <p className="mt-2 text-2xl font-bold text-teal-300 tabular-nums">
                {analyticsData.nutrition.verificationRatio.verifiedRatioPct.toFixed(0)}%
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                {analyticsData.nutrition.verificationRatio.verifiedItems} verified brand entries
              </p>
            </GlassCard>
          </div>

          {/* Daily Intake Trend Chart */}
          <GlassCard accent={MODULE_COLORS.nutrition} className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white font-display">Daily Caloric & Protein Intake</h3>
                <p className="text-xs text-slate-400">Daily calorie consumption against targets</p>
              </div>
              <GlassBadge variant="amber" size="sm">Nutrition Target Sync</GlassBadge>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analyticsData.nutrition.dailyIntake} margin={{ left: -15, right: 10, top: 10 }}>
                  <defs>
                    <linearGradient id="nutCal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FBBF24" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#FBBF24" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area dataKey="calories" name="Calories (kcal)" stroke="#FBBF24" strokeWidth={2} fill="url(#nutCal)" />
                  <Line dataKey="protein" name="Protein (g)" stroke="#38BDF8" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          {/* Meal Breakdown & Top Foods */}
          <div className="grid gap-4 lg:grid-cols-2">
            <GlassCard accent={MODULE_COLORS.nutrition} className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-white font-display mb-3">Meal-wise Nutritional Allocation</h3>
              <div className="space-y-3">
                {analyticsData.nutrition.mealWiseBreakdown?.map((m) => (
                  <div key={m.mealType} className="p-3 rounded-xl border border-white/10 bg-white/[.02] flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-white">{m.mealType}</p>
                      <p className="text-[10px] text-slate-400">{m.itemsCount} food items logged</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-amber-300">{Math.round(m.calories)} kcal</p>
                      <p className="text-[10px] text-sky-300">{Math.round(m.protein)}g Protein</p>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.nutrition} className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-white font-display mb-3">Frequently Consumed Items</h3>
              <div className="space-y-2.5">
                {analyticsData.nutrition.topFoods?.map((f, idx) => (
                  <div key={idx} className="flex justify-between items-center p-2.5 rounded-xl border border-white/10 bg-white/[.02] text-xs">
                    <div>
                      <p className="font-semibold text-white">{f.name}</p>
                      <p className="text-[10px] text-slate-400">{f.brand || 'Verified Food'} • Logged {f.frequency}x</p>
                    </div>
                    <div className="text-right">
                      <GlassBadge variant={f.status === 'Verified' ? 'emerald' : 'neutral'} size="sm">
                        {f.status === 'Verified' ? '✓ Verified' : 'Custom'}
                      </GlassBadge>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* ─── TAB 4: FITNESS ANALYTICS ───────────────────────────────────────── */}
      {!loading && analyticsData?.fitness && activeTab === 'fitness' && (
        <div className="space-y-6">
          {/* Summary Row */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <GlassCard accent={MODULE_COLORS.fitness} className="p-5">
              <p className="text-xs text-slate-400">Completed Sessions</p>
              <p className="mt-2 text-2xl font-bold text-rose-400 tabular-nums">
                {analyticsData.fitness.summary.completedWorkouts}
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                Avg duration: {Math.round(analyticsData.fitness.summary.avgDurationMinutes)} mins
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.fitness} className="p-5">
              <p className="text-xs text-slate-400">Total Volume Load</p>
              <p className="mt-2 text-2xl font-bold text-white tabular-nums">
                {Math.round(analyticsData.fitness.summary.totalVolumeKg).toLocaleString('en-IN')} <span className="text-sm font-normal text-slate-500">kg</span>
              </p>
              <p className="mt-1 text-[10px] text-rose-300">
                Weight × Reps × Sets
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.fitness} className="p-5">
              <p className="text-xs text-slate-400">Net Active Energy</p>
              <p className="mt-2 text-2xl font-bold text-sky-400 tabular-nums">
                {Math.round(analyticsData.fitness.summary.totalActiveKcalBurned)} <span className="text-sm font-normal text-slate-500">kcal</span>
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                Scientific MET formula derived
              </p>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.fitness} className="p-5">
              <p className="text-xs text-slate-400">Split Adherence</p>
              <p className="mt-2 text-2xl font-bold text-amber-300 tabular-nums">
                A/B/C/D
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                A: {analyticsData.fitness.rotationBreakdown.A} • B: {analyticsData.fitness.rotationBreakdown.B} • C: {analyticsData.fitness.rotationBreakdown.C} • D: {analyticsData.fitness.rotationBreakdown.D}
              </p>
            </GlassCard>
          </div>

          {/* Volume Progression Chart */}
          <GlassCard accent={MODULE_COLORS.fitness} className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white font-display">Session Resistance Volume Progression</h3>
                <p className="text-xs text-slate-400">Cumulative load accumulated per completed workout</p>
              </div>
              <GlassBadge variant="rose" size="sm">Strength Trajectory</GlassBadge>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analyticsData.fitness.volumeProgression} margin={{ left: -15, right: 10, top: 10 }}>
                  <defs>
                    <linearGradient id="fitVol" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FB7185" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#FB7185" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `${v}kg`} tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area dataKey="volumeKg" name="Volume Load (kg)" stroke="#FB7185" strokeWidth={2} fill="url(#fitVol)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          {/* Muscle Distribution & PR History */}
          <div className="grid gap-4 lg:grid-cols-2">
            <GlassCard accent={MODULE_COLORS.fitness} className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-white font-display mb-3">Muscle Group Volume Distribution</h3>
              <div className="space-y-3">
                {analyticsData.fitness.muscleBreakdown?.map((m) => (
                  <div key={m.muscle} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-300">{m.muscle}</span>
                      <span className="text-rose-300 font-bold">{m.sets} sets • {m.volume.toLocaleString('en-IN')} kg</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-500"
                        style={{ width: `${Math.min(100, (m.sets / 20) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            <GlassCard accent={MODULE_COLORS.fitness} className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-white font-display mb-3">Personal Record (1RM) Milestones</h3>
              <div className="space-y-2.5">
                {analyticsData.fitness.personalRecordsHistory?.map((pr, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl border border-white/10 bg-white/[.02] flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-white">{pr.exercise}</p>
                      <p className="text-[10px] text-slate-400">{pr.muscle} • {pr.date}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-extrabold text-rose-300 text-sm">{pr.value} kg</p>
                      <GlassBadge variant={pr.type === 'Confirmed 1RM' ? 'amber' : 'neutral'} size="sm">
                        {pr.type}
                      </GlassBadge>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* ─── TAB 5: HABITS ANALYTICS ────────────────────────────────────────── */}
      {!loading && analyticsData?.habits && activeTab === 'habits' && (
        <div className="space-y-6">
          {/* Consistency Score Banner */}
          <GlassCard accent={MODULE_COLORS.habits} className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">Compound Micro-Routines</p>
                <h3 className="text-2xl font-bold text-white font-display">Habit Consistency Index</h3>
                <p className="text-xs text-slate-400 mt-1">Real daily execution of hydration, training, nutrition, and ledger accountability.</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-4xl font-black text-violet-300 tabular-nums">
                  {analyticsData.habits.consistencyScore}%
                </span>
                <GlassBadge variant="purple" size="md">Overall Consistency</GlassBadge>
              </div>
            </div>
          </GlassCard>

          {/* Consistency Calendar Heatmap (28-day grid) */}
          <GlassCard accent={MODULE_COLORS.habits} className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white font-display">Consistency Calendar Matrix</h3>
                <p className="text-xs text-slate-400">Daily completion intensity across all tracked habits</p>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                <span>Less</span>
                <span className="w-3 h-3 rounded bg-white/[.04] border border-white/10" />
                <span className="w-3 h-3 rounded bg-violet-500/30" />
                <span className="w-3 h-3 rounded bg-violet-500/60" />
                <span className="w-3 h-3 rounded bg-violet-500" />
                <span>More</span>
              </div>
            </div>

            <div className="grid grid-cols-7 sm:grid-cols-14 gap-2 pt-2">
              {analyticsData.habits.consistencyHeatmap?.map((day, idx) => {
                const bgStyles = [
                  'bg-white/[.04] border-white/10',
                  'bg-violet-500/20 border-violet-400/30',
                  'bg-violet-500/40 border-violet-400/50',
                  'bg-violet-500/70 border-violet-300/60',
                  'bg-violet-500 border-violet-300 shadow-sm shadow-violet-500/30',
                ];
                return (
                  <div
                    key={idx}
                    title={`${day.date}: ${day.completedCount}/${day.totalHabits} completed (${day.completionPct.toFixed(0)}%)`}
                    className={`aspect-square rounded-lg border p-1 flex flex-col justify-between transition hover:scale-105 cursor-pointer ${
                      bgStyles[day.level] || bgStyles[0]
                    }`}
                  >
                    <span className="text-[8px] text-slate-400">{day.dayOfWeek}</span>
                    <span className="text-[9px] font-bold text-white self-end">{day.date.split('-')[2]}</span>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {/* Habit Streaks Leaderboard */}
          <div className="grid gap-4 lg:grid-cols-2">
            <GlassCard accent={MODULE_COLORS.habits} className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-white font-display mb-3">Habit Streaks & Adherence</h3>
              <div className="space-y-3">
                {analyticsData.habits.habitPerformance?.map((h) => (
                  <div key={h.id} className="p-3 rounded-xl border border-white/10 bg-white/[.02] flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-white">{h.name}</p>
                      <p className="text-[10px] text-slate-400">{h.category} • {h.totalCompletedDays} days completed</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-xs font-extrabold text-violet-300">{h.currentStreak}d streak</span>
                        <p className="text-[9px] text-slate-500">Max: {h.longestStreak}d</p>
                      </div>
                      <GlassBadge variant="purple" size="sm">
                        {h.completionRatePct.toFixed(0)}%
                      </GlassBadge>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            {/* Missed Day Analysis */}
            <GlassCard accent={MODULE_COLORS.habits} className="p-5 sm:p-6">
              <h3 className="text-base font-bold text-white font-display mb-3">Day-of-Week Consistency Pattern</h3>
              <div className="space-y-2.5">
                {analyticsData.habits.missedDayAnalysis?.map((dow) => (
                  <div key={dow.dayOfWeek} className="flex justify-between items-center text-xs p-2 rounded-xl border border-white/10 bg-white/[.02]">
                    <span className="font-bold text-slate-300">{dow.dayOfWeek}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400">{dow.missedDaysCount} missed of {dow.totalDays}</span>
                      <GlassBadge variant={dow.missRatePct > 50 ? 'rose' : 'emerald'} size="sm">
                        {dow.missRatePct > 50 ? `${dow.missRatePct.toFixed(0)}% Missed` : 'Consistent'}
                      </GlassBadge>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="flex justify-between py-6 text-[10px] text-slate-500 border-t border-white/10">
        <span>© 2026 TrackItOut · Phase 7 Advanced Analytics</span>
        <span className="hidden sm:block">Track everything. Understand yourself. Improve every day.</span>
      </footer>
    </div>
  );
}
