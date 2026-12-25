import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Send,
  X,
  Sparkles,
  Bot,
  User,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ShieldCheck,
  Volume2,
  VolumeX,
  Zap,
  Activity,
  Layers,
  ArrowRight,
  Edit2,
} from 'lucide-react';
import { useCopilot } from '../../context/CopilotContext';
import VoiceWaveform from './VoiceWaveform';
import GlassBadge from '../common/GlassBadge';

function formatNutrientValue(val, unit = 'g') {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return 'Not available';
  }
  const num = Number(val);
  return unit ? `${num} ${unit}` : `${num}`;
}

function getSourceBadgeClass(status) {
  switch (status) {
    case 'Verified':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
    case 'User_Approved':
    case 'OCR_Confirmed':
      return 'bg-sky-500/15 text-sky-300 border-sky-400/30';
    case 'Estimated':
    case 'Unverified':
      return 'bg-amber-500/15 text-amber-300 border-amber-400/30';
    default:
      return 'bg-rose-500/15 text-rose-300 border-rose-400/30';
  }
}

export default function CopilotChatPanel() {
  const {
    isOpen,
    setIsOpen,
    isListening,
    transcript,
    setTranscript,
    messages,
    isProcessing,
    copilotStatus,
    speechEnabled,
    setSpeechEnabled,
    toggleVoiceListening,
    stopVoiceListeningAndSend,
    processCommand,
    confirmPendingAction,
    cancelPendingAction,
    runWorkflow,
  } = useCopilot();

  const [input, setInput] = useState('');
  const [expandedDiagId, setExpandedDiagId] = useState(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, transcript]);

  const handleSend = (e) => {
    e.preventDefault();
    if (input.trim()) {
      processCommand(input);
      setInput('');
    }
  };

  const samplePrompts = [
    'I spent ₹250 on lunch',
    'I ate 3 boiled eggs',
    'Log 3 sets of bench press, 10 reps, 40 kg',
    'I drank 500 ml water',
    'How much did I save this week?',
    'Give me my daily progress report',
    'Where am I falling behind?',
  ];

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={() => setIsOpen(false)}
      />

      <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-[460px] md:w-[480px] flex flex-col border-l border-white/10 bg-[#0D1320]/95 shadow-2xl backdrop-blur-2xl text-white animate-fade-in">
        {/* Copilot Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10 bg-white/[.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-indigo-500 to-teal-400 flex items-center justify-center shadow-lg shadow-sky-500/20 flex-shrink-0">
              <Sparkles size={19} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-white tracking-tight font-display">TrackItOut Copilot</h3>
                <span
                  className={`flex h-2 w-2 rounded-full ${
                    copilotStatus?.isLiveAI ? 'bg-emerald-400 animate-pulse' : 'bg-sky-400'
                  }`}
                />
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] text-sky-300 font-medium">Personal Life Copilot</span>
                <span className="text-slate-600">•</span>
                <span className="text-[9px] text-slate-400 font-mono">
                  {copilotStatus?.isLiveAI ? `Live AI (${copilotStatus.provider})` : 'Offline (NLU Engine)'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Speech Toggle Button */}
            <button
              onClick={() => setSpeechEnabled(!speechEnabled)}
              className={`p-2 rounded-xl transition cursor-pointer ${
                speechEnabled ? 'text-sky-300 bg-sky-500/20' : 'text-slate-500 hover:text-slate-300 hover:bg-white/10'
              }`}
              title={speechEnabled ? 'Text-to-Speech active' : 'Enable voice responses'}
            >
              {speechEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            {/* Close Button */}
            <button
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Close Copilot Panel"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Agentic Workflow Quick Action Bar */}
        <div className="px-4 py-2 border-b border-white/10 bg-black/20 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1 flex-shrink-0">
            <Zap size={11} className="text-sky-400" /> Workflows:
          </span>
          <button
            onClick={() => runWorkflow('daily_review')}
            className="text-[10px] font-semibold whitespace-nowrap px-2.5 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-400/20 transition cursor-pointer flex items-center gap-1"
          >
            <span>Daily Review</span>
          </button>
          <button
            onClick={() => runWorkflow('weekly_review')}
            className="text-[10px] font-semibold whitespace-nowrap px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-400/20 transition cursor-pointer"
          >
            <span>7D Audit</span>
          </button>
          <button
            onClick={() => runWorkflow('spending_review')}
            className="text-[10px] font-semibold whitespace-nowrap px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-400/20 transition cursor-pointer"
          >
            <span>Spending Audit</span>
          </button>
          <button
            onClick={() => runWorkflow('nutrition_review')}
            className="text-[10px] font-semibold whitespace-nowrap px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-400/20 transition cursor-pointer"
          >
            <span>Nutrition Check</span>
          </button>
          <button
            onClick={() => runWorkflow('workout_review')}
            className="text-[10px] font-semibold whitespace-nowrap px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-400/20 transition cursor-pointer"
          >
            <span>Workout Audit</span>
          </button>
        </div>

        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-sky-300/15 bg-sky-300/[.07] p-4 text-xs text-slate-200 leading-relaxed shadow-sm">
            Welcome to **TrackItOut Copilot**. You can speak or type in English or Telugu-English mixed sentences. Every financial, nutritional, and resistance record requires your explicit confirmation before saving.
          </div>

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 mb-1 text-[10px] text-slate-500 font-medium">
                {msg.sender === 'user' ? (
                  <>
                    <span>You</span>
                    <User size={11} />
                  </>
                ) : (
                  <>
                    <Bot size={11} className="text-sky-300" />
                    <span>Copilot</span>
                  </>
                )}
                <span>•</span>
                <span>{msg.timestamp}</span>
                {msg.toolExecuted && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-slate-400 font-mono">
                    {msg.toolExecuted}
                  </span>
                )}
              </div>

              {/* Message Bubble */}
              <div
                className={`max-w-[90%] rounded-2xl p-3.5 text-xs whitespace-pre-line leading-relaxed shadow-sm ${
                  msg.sender === 'user'
                    ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-tr-sm'
                    : 'rounded-tl-sm border border-sky-300/15 bg-sky-300/[.07] text-slate-200'
                }`}
              >
                {msg.text}
              </div>

              {/* Consequential Action Confirmation Card */}
              {msg.action && (() => {
                const action = msg.action;
                const actionStatus = action.status || 'pending';
                const isActionValid = action.isValid !== false;
                const canConfirm = actionStatus === 'pending' && isActionValid && !isProcessing;

                return (
                  <div
                    className={`mt-2.5 w-full max-w-[95%] rounded-2xl border p-4 backdrop-blur-md shadow-lg shadow-black/40 ${
                      !isActionValid
                        ? 'border-rose-400/35 bg-rose-500/[.08]'
                        : actionStatus === 'confirmed'
                        ? 'border-emerald-400/30 bg-emerald-500/[.07]'
                        : actionStatus === 'cancelled' || actionStatus === 'superseded'
                        ? 'border-white/10 bg-white/[.03] opacity-75'
                        : 'border-amber-300/25 bg-amber-400/[.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                        {!isActionValid ? (
                          <>
                            <XCircle size={15} className="text-rose-400" />
                            <span className="text-rose-200">Action Blocked · Incomplete Details</span>
                          </>
                        ) : actionStatus === 'confirmed' ? (
                          <>
                            <CheckCircle2 size={15} className="text-emerald-400" />
                            <span className="text-emerald-200">Confirmed & Saved</span>
                          </>
                        ) : actionStatus === 'cancelled' || actionStatus === 'superseded' ? (
                          <>
                            <XCircle size={15} className="text-slate-400" />
                            <span className="text-slate-300">
                              {actionStatus === 'superseded' ? 'Replaced by New Entry' : 'Cancelled'}
                            </span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={15} className="text-amber-400" />
                            <span>Review Entry · Confirmation Required</span>
                          </>
                        )}
                      </span>
                      <GlassBadge variant={!isActionValid ? 'rose' : 'amber'} size="sm">
                        {action.module}
                      </GlassBadge>
                    </div>

                    {/* Finance Card */}
                    {action.module === 'Finance' && (
                      <div className="text-xs text-slate-200 space-y-1.5 mb-3 bg-white/[.04] p-3 rounded-xl border border-white/10">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400">Amount:</span>
                          <span className="font-bold text-emerald-300 text-base">
                            ₹{Number(action.amount).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Category:</span>
                          <span className="font-semibold text-white">{action.category}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Date:</span>
                          <span className="text-slate-300">{action.date}</span>
                        </div>
                        {action.description && (
                          <div className="flex justify-between">
                            <span className="text-slate-400">Description:</span>
                            <span className="text-slate-300 truncate max-w-[200px]">{action.description}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Nutrition Card */}
                    {action.module === 'Nutrition' && (
                      <div className="text-xs text-slate-200 space-y-2 mb-3 bg-white/[.04] p-3 rounded-xl border border-white/10">
                        {action.type === 'Water' ? (
                          <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-400">Hydration Entry:</span>
                              <span className="font-bold text-sky-300 text-base">{action.water_ml} ml</span>
                            </div>
                            {action.assumedNote && (
                              <div className="text-[10px] text-amber-300">Note: {action.assumedNote}</div>
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-white text-sm">Meal: {action.meal_type}</span>
                              <span className="text-[11px] text-slate-400">{action.date}</span>
                            </div>

                            {action.items && (
                              <div className="space-y-1.5 pt-1.5 border-t border-white/10">
                                {action.items.map((it, idx) => (
                                  <div key={idx} className="space-y-0.5 border-b border-white/5 pb-1 last:border-none last:pb-0">
                                    <div className="flex justify-between items-center text-[11px] gap-2">
                                      <span className="text-slate-200 font-medium">
                                        {it.logged_quantity ?? it.quantity ?? '—'} {it.logged_unit || it.unit || ''} {it.product_name}
                                      </span>
                                      <span
                                        className={`text-[9px] px-1.5 py-0.5 rounded border whitespace-nowrap ${getSourceBadgeClass(
                                          it.verification_status
                                        )}`}
                                      >
                                        {it.source_label || it.verification_status}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                                      <span>
                                        Cal: {formatNutrientValue(it.calories, 'kcal')} · P: {formatNutrientValue(it.protein, 'g')} · C:{' '}
                                        {formatNutrientValue(it.carbohydrates, 'g')} · F: {formatNutrientValue(it.fats, 'g')}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="grid grid-cols-4 gap-1.5 text-center mt-2 text-[10px]">
                              <div className="bg-white/[.05] p-2 rounded-xl border border-white/10">
                                <div className="text-sky-300 font-bold text-xs">
                                  {formatNutrientValue(action.total_calories, '')}
                                </div>
                                <div className="text-slate-400">kcal</div>
                              </div>
                              <div className="bg-white/[.05] p-2 rounded-xl border border-white/10">
                                <div className="text-emerald-300 font-bold text-xs">
                                  {formatNutrientValue(action.total_protein, 'g')}
                                </div>
                                <div className="text-slate-400">Protein</div>
                              </div>
                              <div className="bg-white/[.05] p-2 rounded-xl border border-white/10">
                                <div className="text-amber-300 font-bold text-xs">
                                  {formatNutrientValue(action.total_carbs, 'g')}
                                </div>
                                <div className="text-slate-400">Carbs</div>
                              </div>
                              <div className="bg-white/[.05] p-2 rounded-xl border border-white/10">
                                <div className="text-rose-300 font-bold text-xs">
                                  {formatNutrientValue(action.total_fats, 'g')}
                                </div>
                                <div className="text-slate-400">Fats</div>
                              </div>
                            </div>

                            {action.macroConsistencyWarning && (
                              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-[10px]">
                                ⚠️ {action.macroConsistencyWarning}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {/* Fitness Card */}
                    {action.module === 'Fitness' && (
                      <div className="text-xs text-slate-200 mb-3 space-y-1.5 bg-white/[.04] p-3 rounded-xl border border-white/10">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-white text-sm">{action.title}</span>
                          <span className="text-[11px] text-slate-400">{action.planned_date}</span>
                        </div>
                        {action.is_confirmed_1rm === 1 && (
                          <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-2 mt-1.5">
                            <ShieldCheck size={16} className="text-amber-300 flex-shrink-0" />
                            <span>Official 1RM Personal Record Milestone</span>
                          </div>
                        )}
                        {action.sets && action.sets.length > 0 && (
                          <div className="pt-1.5 space-y-1 border-t border-white/10">
                            {action.sets.map((s, idx) => (
                              <div key={idx} className="flex justify-between text-[11px] text-slate-300">
                                <span>
                                  Set {idx + 1}: {s.exercise_name ? `${s.exercise_name} · ` : ''}{s.reps} reps
                                </span>
                                <span className="font-bold text-rose-300">{s.weight_kg} kg</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {action.newDate && (
                          <div className="text-slate-300">
                            Reschedule to: <span className="font-bold text-sky-300">{action.newDate}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Habits Card */}
                    {action.module === 'Habits' && (
                      <div className="text-xs text-slate-200 mb-3 bg-white/[.04] p-3 rounded-xl border border-white/10">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-white">{action.habitName}</span>
                          <span className="text-slate-400">{action.date}</span>
                        </div>
                        <div className="text-violet-300 text-xs font-semibold mt-1">
                          ✓ Will update daily habit log & consistency score
                        </div>
                      </div>
                    )}

                    {/* Explicit Validation Errors */}
                    {!isActionValid && Array.isArray(action.validationErrors) && action.validationErrors.length > 0 && (
                      <div className="mb-3 p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-[11px] text-rose-200 space-y-1">
                        {action.validationErrors.map((err, eIdx) => (
                          <div key={eIdx}>• {err}</div>
                        ))}
                      </div>
                    )}

                    {/* Honest Verification Footer */}
                    <p className="text-[10px] text-slate-400 mb-3">
                      {!isActionValid
                        ? 'Confirmation disabled: unresolved or missing values must be clarified before saving.'
                        : action.hasEstimated || action.hasUnverified
                        ? 'Contains AI estimated or unverified packaging label data. Review carefully before saving.'
                        : 'Validated against verified catalog & business logic. No records saved until confirmed.'}
                    </p>

                    {/* Confirm & Cancel Buttons (only active on valid pending cards) */}
                    {actionStatus === 'pending' && (
                      <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                        <button
                          onClick={() => confirmPendingAction(action)}
                          disabled={!canConfirm}
                          className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition ${
                            canConfirm
                              ? 'bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-md shadow-sky-500/20 cursor-pointer'
                              : 'bg-white/10 text-slate-500 border border-white/10 cursor-not-allowed'
                          }`}
                        >
                          <CheckCircle2 size={14} />
                          <span>{isActionValid ? 'Confirm & Save' : 'Resolve Missing Info'}</span>
                        </button>
                        <button
                          onClick={() => cancelPendingAction(action)}
                          disabled={isProcessing}
                          className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Development Diagnostics Toggle */}
              {msg.diagnostics && process.env.NODE_ENV !== 'production' && (
                <div className="mt-1">
                  <button
                    type="button"
                    onClick={() => setExpandedDiagId(expandedDiagId === msg.id ? null : msg.id)}
                    className="text-[9px] font-mono text-slate-500 hover:text-sky-300 transition cursor-pointer"
                  >
                    {expandedDiagId === msg.id ? '▾ Hide Diagnostics' : `▸ Dev Diagnostics (${msg.diagnostics.latencyMs}ms · ${msg.diagnostics.provider})`}
                  </button>
                  {expandedDiagId === msg.id && (
                    <pre className="mt-1 max-w-[95%] overflow-x-auto rounded-xl bg-black/50 border border-white/10 p-2 text-[9px] font-mono text-slate-300">
                      {JSON.stringify(msg.diagnostics, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          ))}

          {isListening && <VoiceWaveform isListening={isListening} />}

          {/* Live Editable Transcript Banner */}
          {transcript && (
            <div className="p-3 bg-sky-500/10 border border-sky-400/40 rounded-2xl text-xs text-sky-200 animate-fade-in space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <Mic size={13} className="text-sky-400 animate-pulse" />
                  <span>Speech Detected:</span>
                </span>
                <span className="text-[10px] text-slate-400">You can edit before submitting</span>
              </div>
              <input
                type="text"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
              />
              <div className="flex items-center gap-2 justify-end pt-1">
                <button
                  onClick={() => setTranscript('')}
                  className="px-2.5 py-1 rounded-lg text-[10px] text-slate-400 hover:text-white"
                >
                  Clear
                </button>
                <button
                  onClick={() => stopVoiceListeningAndSend(transcript)}
                  className="px-3 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <span>Submit Voice Command</span>
                  <ArrowRight size={11} />
                </button>
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="flex items-center gap-2.5 text-xs text-slate-400 p-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-ping" />
              <span>Analyzing intent against database context...</span>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Suggested Quick Prompts */}
        <div className="px-4 py-2 border-t border-white/10 bg-white/[.02]">
          <div className="flex items-center gap-1.5 mb-1.5 text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
            <HelpCircle size={12} />
            <span>Try asking or logging:</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1.5 scrollbar-none">
            {samplePrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={() => processCommand(p)}
                className="text-[10px] font-medium whitespace-nowrap px-2.5 py-1.5 rounded-xl bg-white/[.04] hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Input Bar with Voice Button */}
        <form onSubmit={handleSend} className="p-3.5 border-t border-white/10 bg-[#0D1320]">
          <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[.05] p-1.5">
            <button
              type="button"
              onClick={toggleVoiceListening}
              className={`p-2 rounded-xl transition cursor-pointer ${
                isListening
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/10'
              }`}
              title={isListening ? 'Stop listening' : 'Start speech recognition'}
            >
              <Mic size={17} className={isListening ? 'animate-pulse' : ''} />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isListening ? 'Listening...' : 'Type or speak (English or Telugu-English)...'}
              className="min-w-0 flex-1 bg-transparent px-2 text-xs sm:text-sm text-white outline-none placeholder:text-slate-600"
            />

            <button
              type="submit"
              disabled={!input.trim()}
              className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer shadow-sm shadow-sky-500/20"
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </div>
          <p className="mt-2 text-[9px] text-slate-600 text-center">
            All write actions require explicit user confirmation. No data is saved without review.
          </p>
        </form>
      </aside>
    </>
  );
}
