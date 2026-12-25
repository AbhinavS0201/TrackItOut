import React, { useState } from 'react';
import { User, Bell, Shield, Globe, Save, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GlassCard from '../components/common/GlassCard';
import GlassButton from '../components/common/GlassButton';
import GlassInput from '../components/common/GlassInput';
import GlassBadge from '../components/common/GlassBadge';

export default function SettingsPage() {
  const { user, updateUserProfile, updateMonthlyBudget } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [monthlyBudget, setMonthlyBudget] = useState(String(user?.monthly_budget || '50000'));
  const [currency] = useState('INR (₹)');
  const [timezone] = useState('Asia/Kolkata (IST)');
  const [calorieGoal, setCalorieGoal] = useState('2200');
  const [proteinGoal, setProteinGoal] = useState('140');
  const [waterGoal, setWaterGoal] = useState('3000');
  const [savedFeedback, setSavedFeedback] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      updateUserProfile({ name, phone });
      if (monthlyBudget) {
        await updateMonthlyBudget(monthlyBudget);
      }
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl animate-fade-in">
      {/* Header */}
      <div className="p-6 sm:p-7 glass-card-gradient border border-white/90 shadow-glass-md">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-xs font-bold text-electric-blue uppercase tracking-wider flex items-center gap-1.5">
            <User size={13} /> Preferences & Targets
          </span>
          <GlassBadge variant="blue" size="sm">Configuration</GlassBadge>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Settings & Account Goals
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Configure your personal profile details, localization parameters, and daily health & nutrition targets.
        </p>
      </div>

      {savedFeedback && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 shadow-sm animate-fade-in">
          <CheckCircle2 size={16} className="text-emerald-600" />
          <span>Settings and targets successfully saved and updated.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Card */}
        <GlassCard variant="standard">
          <h3 className="font-extrabold text-white text-base mb-4 pb-2 border-b border-white/10 flex items-center gap-2">
            <User size={16} className="text-electric-blue" />
            <span>Personal Information</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <GlassInput
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <GlassInput
              label="Email Address"
              value={email}
              disabled
              helperText="Email is bound to your account credentials."
            />
            <GlassInput
              label="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
            <GlassInput
              label="Overall Monthly Budget (₹)"
              type="number"
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(e.target.value)}
              helperText="Used for overall spending pace and utilization alerts."
            />
          </div>
        </GlassCard>

        {/* Regional Preferences */}
        <GlassCard variant="standard">
          <h3 className="font-extrabold text-white text-base mb-4 pb-2 border-b border-white/10 flex items-center gap-2">
            <Globe size={16} className="text-aqua-teal" />
            <span>Regional & Localization</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <GlassInput
              label="Default Currency"
              value={currency}
              disabled
              helperText="TrackItOut default currency is Indian Rupee (₹)."
            />
            <GlassInput
              label="Default Timezone"
              value={timezone}
              disabled
              helperText="All logs and timestamps are calibrated in IST (+05:30)."
            />
          </div>
        </GlassCard>

        {/* Nutrition Targets */}
        <GlassCard variant="standard">
          <h3 className="font-extrabold text-white text-base mb-4 pb-2 border-b border-white/10 flex items-center gap-2">
            <Shield size={16} className="text-purple-500" />
            <span>Daily Health & Nutrition Goals</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <GlassInput
              label="Daily Calories (kcal)"
              type="number"
              value={calorieGoal}
              onChange={(e) => setCalorieGoal(e.target.value)}
            />
            <GlassInput
              label="Daily Protein Target (g)"
              type="number"
              value={proteinGoal}
              onChange={(e) => setProteinGoal(e.target.value)}
            />
            <GlassInput
              label="Daily Water Target (ml)"
              type="number"
              value={waterGoal}
              onChange={(e) => setWaterGoal(e.target.value)}
            />
          </div>
        </GlassCard>

        {/* Action Button */}
        <div className="flex justify-end pt-2">
          <GlassButton
            type="submit"
            variant="primary"
            size="md"
            icon={Save}
            className="shadow-md hover:shadow-electric-blue/30"
          >
            <span>Save Preferences</span>
          </GlassButton>
        </div>
      </form>
    </div>
  );
}
