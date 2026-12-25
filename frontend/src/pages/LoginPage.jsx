import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Mail, Lock, User, Phone, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GlassButton from '../components/common/GlassButton';
import GlassInput from '../components/common/GlassInput';

export default function LoginPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isSignUp) {
        await register(formData);
      } else {
        await login(formData.email, formData.password);
      }
      navigate('/dashboard');
    } catch (err) {
      console.error('Auth error:', err);
      const msg = err.response?.data?.message || err.message || 'Authentication failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#05060A] text-white flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Decorative ambient glowing lighting orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="orb left-[10%] top-[-15%] h-[500px] w-[500px] bg-indigo-600/20" />
        <div className="orb right-[-10%] top-[20%] h-[450px] w-[450px] bg-teal-500/10" />
        <div className="orb bottom-[-20%] left-[30%] h-[450px] w-[450px] bg-rose-500/10" />
      </div>

      <div className="grain" />

      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-[28px] overflow-hidden shadow-2xl border border-white/10 backdrop-blur-2xl bg-[#0B0E17]/90 relative z-10 animate-scale-in">
        {/* Left Side: Brand & Visual Showcase */}
        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between bg-gradient-to-b from-[#111725] to-[#0D1320] text-white border-b lg:border-b-0 lg:border-r border-white/10 relative overflow-hidden">
          <div className="relative z-10">
            {/* Logo */}
            <div className="flex items-center gap-3.5 mb-8">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 via-indigo-500 to-teal-400 flex items-center justify-center shadow-lg shadow-sky-500/25 font-black text-2xl text-white">
                T
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white leading-none font-display">
                  Track<span className="text-sky-400">It</span>Out
                </h1>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-[.2em] mt-1">
                  Personal Life Copilot
                </p>
              </div>
            </div>

            {/* Tagline & Statement */}
            <div className="space-y-4">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-300/[.07] text-sky-200 text-[10px] font-bold border border-sky-300/20 uppercase tracking-wider backdrop-blur-sm">
                <Sparkles size={12} className="text-sky-300" /> Unified Life Intelligence
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-white font-display">
                Track everything. <br />
                <span className="bg-gradient-to-r from-white via-sky-200 to-[#82A9FF] bg-clip-text text-transparent">
                  Understand yourself.
                </span> <br />
                Improve every day.
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed font-normal">
                Money, nutrition, training, and everyday momentum — brought together in one thoughtful space with an AI copilot that helps you make sense of it all.
              </p>
            </div>
          </div>

          {/* 3 Pillars Badge Ribbon */}
          <div className="pt-8 border-t border-white/10 relative z-10">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-white/[.04] p-3 rounded-2xl border border-white/10 backdrop-blur-sm">
                <div className="text-base font-bold text-sky-400">4-in-1</div>
                <div className="text-[10px] text-slate-400 font-medium">Life OS</div>
              </div>
              <div className="bg-white/[.04] p-3 rounded-2xl border border-white/10 backdrop-blur-sm">
                <div className="text-base font-bold text-teal-400">AI</div>
                <div className="text-[10px] text-slate-400 font-medium">Copilot</div>
              </div>
              <div className="bg-white/[.04] p-3 rounded-2xl border border-white/10 backdrop-blur-sm">
                <div className="text-base font-bold text-emerald-400">100%</div>
                <div className="text-[10px] text-slate-400 font-medium">Private</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Form */}
        <div className="lg:col-span-7 p-8 sm:p-10 bg-[#111725]/90 backdrop-blur-2xl flex flex-col justify-center">
          <div className="mb-6">
            <h3 className="text-2xl sm:text-3xl font-bold text-white tracking-tight font-display">
              {isSignUp ? 'Create your account' : 'Welcome back'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {isSignUp
                ? 'Sign up to start tracking your finance, nutrition, and life goals.'
                : 'Log in to access your personal dashboard and AI Copilot.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center justify-between animate-fade-in">
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <>
                <GlassInput
                  label="Full Name"
                  name="name"
                  type="text"
                  placeholder="e.g. Abhinav Rama"
                  icon={User}
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
                <GlassInput
                  label="Phone (Optional)"
                  name="phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  icon={Phone}
                  value={formData.phone}
                  onChange={handleChange}
                />
              </>
            )}

            <GlassInput
              label="Email Address"
              name="email"
              type="email"
              placeholder="you@example.com"
              icon={Mail}
              value={formData.email}
              onChange={handleChange}
              required
            />

            <GlassInput
              label="Password"
              name="password"
              type="password"
              placeholder="At least 6 characters"
              icon={Lock}
              value={formData.password}
              onChange={handleChange}
              required
              minLength={6}
            />

            <GlassButton
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              fullWidth
              className="mt-3"
              icon={ArrowRight}
              iconPosition="right"
            >
              {isSignUp ? 'Create Account' : 'Sign In to TrackItOut'}
            </GlassButton>
          </form>

          <div className="mt-6 text-center text-xs text-slate-400">
            {isSignUp ? 'Already have an account? ' : "Don't have an account yet? "}
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError('');
              }}
              className="text-sky-400 hover:text-sky-300 font-semibold transition cursor-pointer"
            >
              {isSignUp ? 'Log in' : 'Create one now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
