import React, { useState, useEffect, useCallback } from 'react';
import {
  Dumbbell,
  Flame,
  TrendingUp,
  Plus,
  Calendar,
  Award,
  Activity,
  AlertTriangle,
  ChevronRight,
  Heart,
  Scale,
  Zap,
} from 'lucide-react';
import apiClient from '../api/client';
import GlassCard from '../components/common/GlassCard';
import GlassButton from '../components/common/GlassButton';
import GlassInput from '../components/common/GlassInput';
import GlassModal from '../components/common/GlassModal';
import GlassBadge from '../components/common/GlassBadge';
import FitnessStudioView from '../components/fitness/FitnessStudioView';

export default function FitnessPage() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [overview, setOverview] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateDetail, setSelectedTemplateDetail] = useState(null);
  const [personalRecords, setPersonalRecords] = useState([]);
  const [exercisesList, setExercisesList] = useState([]);
  const [tdeeCalibration, setTdeeCalibration] = useState(null);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [selectedSessionDetail, setSelectedSessionDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Active Tab: 'dashboard' | 'templates' | 'treadmill' | 'prs' | 'energy'
  const [activeTab, setActiveTab] = useState('dashboard');

  // Modals
  const [isLogWorkoutModalOpen, setIsLogWorkoutModalOpen] = useState(false);
  const [isWeighInModalOpen, setIsWeighInModalOpen] = useState(false);
  const [isRescheduleModalOpen, setIsRescheduleModalOpen] = useState(false);
  const [rescheduleSessionId, setRescheduleSessionId] = useState(null);
  const [newRescheduleDate, setNewRescheduleDate] = useState('');
  const [is1RMConfirmModalOpen, setIs1RMConfirmModalOpen] = useState(false);
  const [pending1RMData, setPending1RMData] = useState(null);

  // Form State: New Session / Custom Workout
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionTemplateId, setNewSessionTemplateId] = useState('');
  const [newSessionSets, setNewSessionSets] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State: Weigh-In
  const [weighInWeight, setWeighInWeight] = useState('');
  const [weighInFatPct, setWeighInFatPct] = useState('');
  const [weighInNotes, setWeighInNotes] = useState('');

  const fetchFitnessData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overviewRes, templatesRes, prsRes, exercisesRes, calibRes] = await Promise.all([
        apiClient.get(`/api/v1/fitness/overview?date=${selectedDate}`),
        apiClient.get('/api/v1/fitness/templates'),
        apiClient.get('/api/v1/fitness/personal-records'),
        apiClient.get('/api/v1/fitness/exercises'),
        apiClient.get('/api/v1/fitness/energy/calibration/trend'),
      ]);

      const ov = overviewRes.data?.data || null;
      setOverview(ov);
      setTemplates(templatesRes.data?.data || []);
      setPersonalRecords(prsRes.data?.data || []);
      setExercisesList(exercisesRes.data?.data || []);
      setTdeeCalibration(calibRes.data?.data || null);

      const firstSession = ov?.sessions?.[0];
      if (firstSession) {
        setSelectedSessionId((prev) =>
          ov.sessions.some((s) => s.id === prev) ? prev : firstSession.id
        );
      } else {
        setSelectedSessionId(null);
        setSelectedSessionDetail(null);
      }
    } catch (err) {
      console.error('Failed to load fitness dashboard:', err);
      setError('Unable to connect to fitness services. Please verify backend connection.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    fetchFitnessData();
  }, [fetchFitnessData]);

  useEffect(() => {
    if (!selectedSessionId) return;
    let active = true;
    apiClient
      .get(`/api/v1/fitness/sessions/${selectedSessionId}`)
      .then((res) => {
        if (active) setSelectedSessionDetail(res.data?.data || null);
      })
      .catch(() => {
        if (active) setSelectedSessionDetail(null);
      });
    return () => {
      active = false;
    };
  }, [selectedSessionId]);

  useEffect(() => {
    const handleCopilotUpdate = () => {
      fetchFitnessData();
    };
    window.addEventListener('fitness-updated', handleCopilotUpdate);
    return () => window.removeEventListener('fitness-updated', handleCopilotUpdate);
  }, [fetchFitnessData]);

  const rotation = overview?.rotation;
  const sessions = overview?.sessions || [];
  const latestWeight = overview?.latestWeightKg;
  const energySummary = overview?.energySummary;

  const handleViewTemplate = async (templateId) => {
    try {
      const res = await apiClient.get(`/api/v1/fitness/templates/${templateId}`);
      setSelectedTemplateDetail(res.data?.data || null);
    } catch (err) {
      console.error('Error fetching template details:', err);
    }
  };

  const handleStartWorkoutFromTemplate = async (template) => {
    try {
      setIsSubmitting(true);
      await apiClient.post('/api/v1/fitness/sessions', {
        template_id: template.id,
        rotation_code: template.routine_code || null,
        title: template.name,
        planned_date: selectedDate,
        status: 'planned',
        advances_rotation: template.routine_code ? 1 : 0,
      });
      await fetchFitnessData();
      alert(`Workout "${template.name}" activated for ${selectedDate}!`);
    } catch (err) {
      alert(`Error starting workout: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddExerciseToSession = async ({ exercise_id, sets, reps, weight_kg }) => {
    try {
      setIsSubmitting(true);
      const existingSets = (selectedSessionDetail?.sets || []).map((s) => ({
        exercise_id: s.exercise_id,
        set_type: s.set_type || 'normal',
        weight_kg: s.weight_kg,
        reps: s.reps,
        added_weight_kg: s.added_weight_kg || 0,
        is_confirmed_1rm: Boolean(s.is_confirmed_1rm),
      }));

      const newSets = Array.from({ length: sets }, () => ({
        exercise_id,
        set_type: 'normal',
        weight_kg,
        reps,
        added_weight_kg: 0,
        is_confirmed_1rm: false,
      }));

      const combinedSets = [...existingSets, ...newSets];
      const targetSession =
        sessions.find((s) => s.id === selectedSessionDetail?.id) || sessions[0] || null;

      let sessionId = targetSession?.id;

      if (sessionId) {
        await apiClient.put(`/api/v1/fitness/sessions/${sessionId}`, {
          sets: combinedSets,
        });
      } else {
        const created = await apiClient.post('/api/v1/fitness/sessions', {
          template_id: rotation?.template_id || null,
          rotation_code: rotation?.current_position || null,
          title: rotation?.template_name || `Workout ${selectedDate}`,
          planned_date: selectedDate,
          actual_date: selectedDate,
          status: 'planned',
          advances_rotation: rotation?.current_position ? 1 : 0,
          sets: newSets,
        });
        sessionId = created.data?.data?.id || created.data?.id;
      }

      await fetchFitnessData();

      if (sessionId) {
        setSelectedSessionId(sessionId);
        const detailRes = await apiClient.get(`/api/v1/fitness/sessions/${sessionId}`);
        setSelectedSessionDetail(detailRes.data?.data || null);
      }
    } catch (err) {
      alert(`Error adding exercise: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExecuteReschedule = async () => {
    if (!rescheduleSessionId || !newRescheduleDate) return;
    try {
      setIsSubmitting(true);
      await apiClient.post(`/api/v1/fitness/sessions/${rescheduleSessionId}/reschedule`, {
        newDate: newRescheduleDate,
      });
      setIsRescheduleModalOpen(false);
      await fetchFitnessData();
      alert(`Session rescheduled to ${newRescheduleDate}!`);
    } catch (err) {
      alert(`Reschedule error: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteSession = async (session, isPartial = false) => {
    try {
      setIsSubmitting(true);
      await apiClient.post(`/api/v1/fitness/sessions/${session.id}/complete`, {
        actual_date: selectedDate,
        duration_minutes: session.duration_minutes || 50,
        is_partial: isPartial ? 1 : 0,
      });
      await fetchFitnessData();
      alert('Workout completed! Rotation state evaluated.');
    } catch (err) {
      alert(`Error completing session: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    if (!window.confirm('Delete this workout session? Any associated PRs will be recalculated.')) return;
    try {
      await apiClient.delete(`/api/v1/fitness/sessions/${sessionId}`);
      await fetchFitnessData();
    } catch (err) {
      alert(`Error deleting session: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleSaveWeighIn = async (e) => {
    e.preventDefault();
    const w = parseFloat(weighInWeight);
    if (isNaN(w) || w <= 0) {
      alert('Please enter a valid weight measurement in kg.');
      return;
    }
    try {
      setIsSubmitting(true);
      await apiClient.post('/api/v1/fitness/body-metrics', {
        recorded_date: selectedDate,
        weight_kg: w,
        body_fat_pct: weighInFatPct ? parseFloat(weighInFatPct) : null,
        notes: weighInNotes || null,
      });
      setIsWeighInModalOpen(false);
      setWeighInWeight('');
      setWeighInFatPct('');
      setWeighInNotes('');
      await fetchFitnessData();
      alert('Body weight recorded successfully!');
    } catch (err) {
      alert(`Error saving weigh-in: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddSetToDraft = () => {
    setNewSessionSets((prev) => [
      ...prev,
      {
        exercise_id: exercisesList[0]?.id || 1,
        set_type: 'normal',
        weight_kg: 40,
        reps: 10,
        added_weight_kg: 0,
        is_confirmed_1rm: false,
      },
    ]);
  };

  const handleSaveWorkoutDraft = async () => {
    if (!newSessionTitle.trim()) {
      alert('Please provide a workout title.');
      return;
    }
    try {
      setIsSubmitting(true);
      await apiClient.post('/api/v1/fitness/sessions', {
        template_id: newSessionTemplateId ? parseInt(newSessionTemplateId, 10) : null,
        title: newSessionTitle.trim(),
        planned_date: selectedDate,
        actual_date: selectedDate,
        status: 'completed',
        duration_minutes: 50,
        advances_rotation: 0,
        sets: newSessionSets,
      });
      setIsLogWorkoutModalOpen(false);
      setNewSessionTitle('');
      setNewSessionSets([]);
      await fetchFitnessData();
      alert('Workout logged successfully!');
    } catch (err) {
      alert(`Error saving workout: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddTreadmillRoutine = async () => {
    try {
      setIsSubmitting(true);
      const treadmillTemplate = templates.find((t) => t.template_key === 'tmpl_cardio_treadmill_incline_20m');
      const treadmillEx = exercisesList.find((e) => e.seed_key === 'seed_ex_treadmill_incline_walk');

      await apiClient.post('/api/v1/fitness/sessions', {
        template_id: treadmillTemplate ? treadmillTemplate.id : null,
        title: '20-Min Post-Workout Incline Treadmill Walk',
        planned_date: selectedDate,
        actual_date: selectedDate,
        status: 'completed',
        duration_minutes: 20,
        advances_rotation: 0,
        sets: [
          { exercise_id: treadmillEx?.id || 41, duration_seconds: 180, incline_pct: 0.0, speed_kmh: 3.0 },
          { exercise_id: treadmillEx?.id || 41, duration_seconds: 240, incline_pct: 8.0, speed_kmh: 3.5 },
          { exercise_id: treadmillEx?.id || 41, duration_seconds: 360, incline_pct: 12.0, speed_kmh: 3.5 },
          { exercise_id: treadmillEx?.id || 41, duration_seconds: 240, incline_pct: 10.0, speed_kmh: 4.0 },
          { exercise_id: treadmillEx?.id || 41, duration_seconds: 180, incline_pct: 0.0, speed_kmh: 3.0 },
        ],
      });
      await fetchFitnessData();
      alert('20-Minute Incline Treadmill Protocol logged for today!');
    } catch (err) {
      alert(`Error logging cardio: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Banner & Date Picker */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 glass-card-gradient border border-white/15 rounded-2xl shadow-glass-md">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
              <Dumbbell size={13} /> Resistance Split & ACSM Cardio Engine
            </span>
            <GlassBadge variant="gradient" size="sm">2024 Compendium METs</GlassBadge>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Fitness & Strength</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            A/B/C/D split rotations, gym logging, ACSM cardio protocols, and 3D muscle targeting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-white/[.05] backdrop-blur-md px-3 py-1.5 rounded-2xl border border-white/15 shadow-sm">
            <Calendar size={14} className="text-rose-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs font-extrabold text-white focus:outline-none cursor-pointer"
            />
          </div>

          <GlassButton variant="ghost" size="sm" icon={Scale} onClick={() => setIsWeighInModalOpen(true)}>
            <span>Weigh-In</span>
          </GlassButton>

          <GlassButton
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setNewSessionTitle('');
              setNewSessionTemplateId('');
              setNewSessionSets([
                {
                  exercise_id: exercisesList[0]?.id || 1,
                  set_type: 'normal',
                  weight_kg: 40,
                  reps: 10,
                  is_confirmed_1rm: false,
                },
              ]);
              setIsLogWorkoutModalOpen(true);
            }}
          >
            <span>Log Workout</span>
          </GlassButton>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs">
          {error}
        </div>
      )}

      {/* Rotation Split Status Hero Card */}
      <GlassCard variant="gradient" className="relative overflow-hidden border border-rose-500/20">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <GlassBadge variant="aqua" size="md">
                Active Rotation: Routine {rotation?.current_position || 'A'}
              </GlassBadge>
              <GlassBadge variant="neutral" size="sm">
                Queue: A → B → C → D
              </GlassBadge>
            </div>
            <h3 className="text-xl font-extrabold text-white">
              {rotation?.template_name || 'Workout A: Chest + Shoulders + Abs'}
            </h3>
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              {rotation?.template_description ||
                'Flexible queue advances ONLY upon completing your scheduled split routine. Custom, ad-hoc workouts and rest days preserve your queue position.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {rotation && (
              <GlassButton
                variant="primary"
                size="sm"
                icon={Zap}
                disabled={isSubmitting}
                onClick={() => {
                  const tmpl = templates.find((t) => t.routine_code === rotation.current_position);
                  if (tmpl) handleStartWorkoutFromTemplate(tmpl);
                }}
              >
                <span>Start Routine {rotation.current_position}</span>
              </GlassButton>
            )}

            <GlassButton
              variant="secondary"
              size="sm"
              icon={Activity}
              onClick={handleAddTreadmillRoutine}
              disabled={isSubmitting}
            >
              <span>+ 20m Incline Cardio</span>
            </GlassButton>
          </div>
        </div>
      </GlassCard>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassCard variant="standard">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Body Weight</span>
            <div className="p-2 rounded-xl bg-sky-500/15 text-sky-400">
              <Scale size={18} />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-white">
            {latestWeight !== null && latestWeight !== undefined ? `${latestWeight} kg` : '—'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Latest recorded weigh-in</p>
        </GlassCard>

        <GlassCard variant="standard">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Session Active Burn</span>
            <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400">
              <Flame size={18} />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-white">
            {energySummary?.gymActiveKcal || energySummary?.walkingActiveKcal
              ? `${Math.round((energySummary.gymActiveKcal || 0) + (energySummary.walkingActiveKcal || 0))} kcal`
              : '0 kcal'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Session-level MET & ACSM Net Active</p>
        </GlassCard>

        <GlassCard variant="standard">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Estimated REE (Mifflin)</span>
            <div className="p-2 rounded-xl bg-violet-500/15 text-violet-400">
              <Heart size={18} />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-white">
            {energySummary?.reeKcal ? `${Math.round(energySummary.reeKcal)} kcal` : '—'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Resting expenditure baseline</p>
        </GlassCard>

        <GlassCard variant="standard">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase">Estimated TDEE</span>
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <Award size={18} />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-white">
            {energySummary?.totalEstimatedTdeeKcal
              ? `${Math.round(energySummary.totalEstimatedTdeeKcal)} kcal`
              : '—'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">REE + Gym + Cardio + NEAT + TEF</p>
        </GlassCard>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto">
        {[
          { id: 'dashboard', label: "Today's Workouts" },
          { id: 'templates', label: 'My Split Routines (A/B/C/D)' },
          { id: 'treadmill', label: '20-Min Incline Protocol' },
          { id: 'prs', label: 'Personal Records (PRs)' },
          { id: 'energy', label: 'Scientific Energy Engine' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SPLIT TODAY'S GYM LOG + 3D MUSCLE AVATAR */}
      {activeTab === 'dashboard' && (
        loading ? (
          <GlassCard variant="standard" className="py-10 text-center text-xs text-slate-400">
            Loading sessions...
          </GlassCard>
        ) : (
          <FitnessStudioView
            exercises={exercisesList}
            sessions={sessions}
            selectedSessionDetail={selectedSessionDetail}
            onSelectSession={(id) => setSelectedSessionId(id)}
            onAddExerciseToSession={handleAddExerciseToSession}
            onCompleteSession={(sess) => handleCompleteSession(sess, false)}
            onDeleteSession={handleDeleteSession}
            onOpenReschedule={(id) => {
              setRescheduleSessionId(id);
              setNewRescheduleDate('');
              setIsRescheduleModalOpen(true);
            }}
            isSubmitting={isSubmitting}
          />
        )
      )}

      {/* TAB 2: TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates
              .filter((t) => t.routine_code)
              .map((tmpl) => (
                <GlassCard key={tmpl.id} variant="standard" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white font-extrabold text-sm flex items-center justify-center">
                        {tmpl.routine_code}
                      </span>
                      <div>
                        <h4 className="font-bold text-white text-sm">{tmpl.name}</h4>
                        <span className="text-xs text-slate-400">{tmpl.target_duration_minutes} mins target</span>
                      </div>
                    </div>
                    {rotation?.current_position === tmpl.routine_code && (
                      <GlassBadge variant="aqua" size="sm">Current Target</GlassBadge>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{tmpl.description}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <button
                      onClick={() => handleViewTemplate(tmpl.id)}
                      className="text-xs font-semibold text-sky-400 hover:underline flex items-center gap-1"
                    >
                      <span>View Exercises ({tmpl.exercise_count})</span>
                      <ChevronRight size={14} />
                    </button>
                    <GlassButton variant="primary" size="sm" onClick={() => handleStartWorkoutFromTemplate(tmpl)}>
                      <span>Schedule Workout</span>
                    </GlassButton>
                  </div>
                </GlassCard>
              ))}
          </div>

          {selectedTemplateDetail && (
            <GlassCard variant="standard" className="border border-sky-500/30 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h4 className="font-bold text-white text-sm">
                  Exercises in {selectedTemplateDetail.name} ({selectedTemplateDetail.exercises?.length})
                </h4>
                <button onClick={() => setSelectedTemplateDetail(null)} className="text-xs text-slate-400 hover:text-white font-bold">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {selectedTemplateDetail.exercises?.map((ex, idx) => (
                  <div key={ex.id || idx} className="p-2.5 rounded-xl bg-white/[.04] border border-white/10 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-white">{ex.exercise_name}</span>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {ex.primary_muscle} • {ex.equipment}
                      </div>
                    </div>
                    <GlassBadge variant="neutral" size="sm">{ex.default_met} MET</GlassBadge>
                  </div>
                ))}
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {/* TAB 3: TREADMILL PROTOCOL */}
      {activeTab === 'treadmill' && (
        <GlassCard variant="gradient" className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div>
              <GlassBadge variant="aqua" size="sm">ACSM Metabolic Equation</GlassBadge>
              <h3 className="text-lg font-bold text-white mt-1">20-Min Post-Workout Incline Walking Protocol</h3>
              <p className="text-xs text-slate-400">
                Stage-by-stage Net Active calories without double-counting resting VO2.
              </p>
            </div>
            <GlassButton variant="primary" size="sm" icon={Plus} onClick={handleAddTreadmillRoutine}>
              <span>Add to Today&apos;s Log</span>
            </GlassButton>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {[
              { stage: 1, time: '0–3 min', incline: '0%', speed: '3.0 km/h', desc: 'Warmup walk' },
              { stage: 2, time: '3–7 min', incline: '8%', speed: '3.5 km/h', desc: 'Moderate climb' },
              { stage: 3, time: '7–13 min', incline: '12%', speed: '3.5 km/h', desc: 'Steep climb' },
              { stage: 4, time: '13–17 min', incline: '10%', speed: '4.0 km/h', desc: 'High-tempo climb' },
              { stage: 5, time: '17–20 min', incline: '0%', speed: '3.0 km/h', desc: 'Cool-down' },
            ].map((st) => (
              <div key={st.stage} className="p-3 rounded-2xl bg-white/[.05] border border-white/10 text-center">
                <div className="text-[10px] font-bold text-sky-400 uppercase">Stage {st.stage}</div>
                <div className="text-sm font-extrabold text-white mt-0.5">{st.time}</div>
                <div className="text-xs font-semibold text-emerald-400 mt-1">{st.incline} @ {st.speed}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{st.desc}</div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* TAB 4: PERSONAL RECORDS */}
      {activeTab === 'prs' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {personalRecords.map((pr) => (
            <GlassCard key={pr.id} variant="standard" className="p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">{pr.exercise_name}</span>
                <GlassBadge variant={pr.record_type === 'actual_1rm' ? 'rose' : 'lavender'} size="sm">
                  {pr.record_type.replace('_', ' ').toUpperCase()}
                </GlassBadge>
              </div>
              <div className="text-2xl font-extrabold text-white">{pr.numeric_value} kg</div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-white/10 pt-1.5">
                <span>{pr.reps_performed ? `${pr.reps_performed} reps` : 'Max effort'}</span>
                <span>{pr.achieved_date?.substring(0, 10)}</span>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* TAB 5: ENERGY ENGINE */}
      {activeTab === 'energy' && (
        <GlassCard variant="standard" className="space-y-4">
          <div>
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Flame size={18} className="text-rose-400" />
              <span>Daily Energy Expenditure Breakdown ({selectedDate})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Resting metabolism and activity components synthesized without double-counting resting VO2.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20">
              <span className="text-violet-300 block font-bold text-[10px] uppercase">1. REE</span>
              <span className="text-lg font-extrabold text-white">
                {energySummary?.reeKcal ? `${Math.round(energySummary.reeKcal)} kcal` : '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
              <span className="text-rose-300 block font-bold text-[10px] uppercase">2. Gym</span>
              <span className="text-lg font-extrabold text-white">
                {energySummary?.gymActiveKcal ? `${Math.round(energySummary.gymActiveKcal)} kcal` : '0 kcal'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/20">
              <span className="text-teal-300 block font-bold text-[10px] uppercase">3. Cardio</span>
              <span className="text-lg font-extrabold text-white">
                {energySummary?.walkingActiveKcal ? `${Math.round(energySummary.walkingActiveKcal)} kcal` : '0 kcal'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <span className="text-amber-300 block font-bold text-[10px] uppercase">4. TEF</span>
              <span className="text-lg font-extrabold text-white">
                {energySummary?.tefEstimatedKcal != null ? `${Math.round(energySummary.tefEstimatedKcal)} kcal` : 'Unrecorded'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
              <span className="text-emerald-300 block font-bold text-[10px] uppercase">Total TDEE</span>
              <span className="text-lg font-extrabold text-white">
                {energySummary?.totalEstimatedTdeeKcal ? `${Math.round(energySummary.totalEstimatedTdeeKcal)} kcal` : '—'}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white/[.04] border border-white/10 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white text-sm flex items-center gap-1.5">
                <TrendingUp size={16} className="text-sky-400" />
                <span>14–21 Day OLS Trend Calibration</span>
              </span>
              <GlassBadge variant={tdeeCalibration?.status === 'SUCCESS' ? 'mint' : 'amber'} size="sm">
                {tdeeCalibration?.status === 'SUCCESS' ? 'CALIBRATED' : 'INSUFFICIENT DATA'}
              </GlassBadge>
            </div>
            <p className="text-slate-300">
              {tdeeCalibration?.status === 'SUCCESS'
                ? `Observed Calibrated TDEE: ${tdeeCalibration.calibrated_tdee_kcal} kcal/day`
                : tdeeCalibration?.reason || 'Requires >= 14 elapsed days, >= 6 weigh-ins, and >= 80% meal logging completeness.'}
            </p>
          </div>
        </GlassCard>
      )}

      {/* Log Workout Modal */}
      <GlassModal isOpen={isLogWorkoutModalOpen} onClose={() => setIsLogWorkoutModalOpen(false)} title="Log Workout Session">
        <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <GlassInput
            label="Workout Title"
            placeholder="e.g. Chest & Shoulders Hypertrophy"
            value={newSessionTitle}
            onChange={(e) => setNewSessionTitle(e.target.value)}
            required
          />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">Working Sets</span>
              <button type="button" onClick={handleAddSetToDraft} className="text-xs font-semibold text-sky-400 hover:underline">
                + Add Set
              </button>
            </div>
            {newSessionSets.map((s, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-white/[.04] border border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Set #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => setNewSessionSets((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    Remove
                  </button>
                </div>
                <select
                  value={s.exercise_id}
                  onChange={(e) => {
                    const id = parseInt(e.target.value, 10);
                    setNewSessionSets((prev) => prev.map((item, i) => (i === idx ? { ...item, exercise_id: id } : item)));
                  }}
                  className="w-full bg-[#111725] border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white"
                >
                  {exercisesList.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.primary_muscle})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    step="0.5"
                    placeholder="kg"
                    value={s.weight_kg || ''}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setNewSessionSets((prev) => prev.map((item, i) => (i === idx ? { ...item, weight_kg: val } : item)));
                    }}
                    className="bg-[#111725] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="number"
                    placeholder="reps"
                    value={s.reps || ''}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 0;
                      setNewSessionSets((prev) => prev.map((item, i) => (i === idx ? { ...item, reps: val } : item)));
                    }}
                    className="bg-[#111725] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white"
                  />
                  <select
                    value={s.set_type}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewSessionSets((prev) => prev.map((item, i) => (i === idx ? { ...item, set_type: val } : item)));
                    }}
                    className="bg-[#111725] border border-white/15 rounded-xl px-2 py-1.5 text-xs text-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="warmup">Warmup</option>
                    <option value="dropset">Dropset</option>
                    <option value="failure">Failure</option>
                  </select>
                </div>
                {s.reps === 1 && (
                  <label className="flex items-center gap-2 text-[11px] font-bold text-amber-300 pt-1">
                    <input
                      type="checkbox"
                      checked={s.is_confirmed_1rm}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setPending1RMData({ setIndex: idx, weight: s.weight_kg });
                          setIs1RMConfirmModalOpen(true);
                        } else {
                          setNewSessionSets((prev) => prev.map((item, i) => (i === idx ? { ...item, is_confirmed_1rm: false } : item)));
                        }
                      }}
                    />
                    Confirmed Actual 1RM Lift
                  </label>
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <GlassButton variant="ghost" size="sm" onClick={() => setIsLogWorkoutModalOpen(false)}>Cancel</GlassButton>
            <GlassButton variant="primary" size="sm" disabled={isSubmitting} onClick={handleSaveWorkoutDraft}>
              Save Completed Workout
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* Weigh-In Modal */}
      <GlassModal isOpen={isWeighInModalOpen} onClose={() => setIsWeighInModalOpen(false)} title="Record Body Weight">
        <form onSubmit={handleSaveWeighIn} className="space-y-4">
          <GlassInput label="Weight (kg)" type="number" step="0.1" value={weighInWeight} onChange={(e) => setWeighInWeight(e.target.value)} required />
          <GlassInput label="Body Fat % (Optional)" type="number" step="0.1" value={weighInFatPct} onChange={(e) => setWeighInFatPct(e.target.value)} />
          <GlassInput label="Notes" value={weighInNotes} onChange={(e) => setWeighInNotes(e.target.value)} />
          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <GlassButton variant="ghost" size="sm" type="button" onClick={() => setIsWeighInModalOpen(false)}>Cancel</GlassButton>
            <GlassButton variant="primary" size="sm" type="submit" disabled={isSubmitting}>Save Measurement</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* Reschedule Modal */}
      <GlassModal isOpen={isRescheduleModalOpen} onClose={() => setIsRescheduleModalOpen(false)} title="Reschedule Workout">
        <div className="space-y-4">
          <input
            type="date"
            value={newRescheduleDate}
            onChange={(e) => setNewRescheduleDate(e.target.value)}
            className="w-full bg-[#111725] border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <GlassButton variant="ghost" size="sm" onClick={() => setIsRescheduleModalOpen(false)}>Cancel</GlassButton>
            <GlassButton variant="primary" size="sm" disabled={isSubmitting} onClick={handleExecuteReschedule}>Confirm Reschedule</GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* 1RM Confirmation Modal */}
      <GlassModal isOpen={is1RMConfirmModalOpen} onClose={() => setIs1RMConfirmModalOpen(false)} title="Confirm Actual 1RM">
        <div className="space-y-3 text-xs text-slate-200">
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 flex items-start gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <span>Confirming <strong>{pending1RMData?.weight} kg</strong> as a verified 1RM writes to your official PR ledger.</span>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <GlassButton variant="ghost" size="sm" onClick={() => { setIs1RMConfirmModalOpen(false); setPending1RMData(null); }}>Cancel</GlassButton>
            <GlassButton
              variant="primary"
              size="sm"
              onClick={() => {
                if (pending1RMData) {
                  setNewSessionSets((prev) =>
                    prev.map((item, i) => (i === pending1RMData.setIndex ? { ...item, is_confirmed_1rm: true } : item))
                  );
                }
                setIs1RMConfirmModalOpen(false);
                setPending1RMData(null);
              }}
            >
              Confirm Verified 1RM
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
