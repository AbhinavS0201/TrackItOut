import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import apiClient from '../api/client';

const CopilotContext = createContext();

export function CopilotProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const [copilotStatus, setCopilotStatus] = useState({
    status: 'checking',
    isLiveAI: false,
    provider: 'loading...',
    model: '...',
  });

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'copilot',
      text: "Hello! I'm your TrackItOut Life Copilot. I analyze your live finances, nutrition, fitness, and daily habits. Ask me anything or tell me what to log:\n• 'I spent 250 rupees on lunch'\n• 'I ate 3 boiled eggs'\n• 'Log 3 sets of bench press, 10 reps, 40 kg'\n• 'Give me my daily progress report'",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [pendingAction, setPendingAction] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const recognitionRef = useRef(null);

  // Check Copilot backend connection status on mount
  const checkStatus = async () => {
    try {
      const res = await apiClient.get('/api/v1/copilot/status');
      if (res.data?.success) {
        setCopilotStatus(res.data.data);
      }
    } catch (err) {
      console.warn('Copilot status check error:', err.message);
      setCopilotStatus({
        status: 'offline_deterministic',
        isLiveAI: false,
        provider: 'offline_deterministic_engine',
        model: 'nlu-pattern-engine-v2',
      });
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  // Setup Web Speech API for voice-first interactions
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-IN'; // Indian English + mixed phrases

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setTranscript(currentTranscript);
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition error:', event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleVoiceListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. Please use Chrome, Edge, or text chat.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setTranscript('');
      setIsOpen(true);
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.error('Error starting speech recognition:', err);
      }
    }
  };

  const stopVoiceListeningAndSend = (textToSend) => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
    const finalMsg = typeof textToSend === 'string' ? textToSend : transcript;
    if (finalMsg && finalMsg.trim()) {
      processCommand(finalMsg.trim());
      setTranscript('');
    }
  };

  // Optional Text-To-Speech response
  const speakText = (text) => {
    if (!speechEnabled || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      // Remove markdown symbols for speech clarity
      const clean = text.replace(/[*#_`>•]/g, '').slice(0, 200);
      const utter = new SpeechSynthesisUtterance(clean);
      utter.rate = 1.05;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
    } catch (e) {
      console.warn('Speech synthesis error:', e);
    }
  };

  // Process user text or voice command via Backend Copilot API
  const processCommand = async (input) => {
    const text = input.trim();
    if (!text) return;

    // Add user message to chat UI
    const userMsg = {
      id: String(Date.now()),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsProcessing(true);

    try {
      const historyPayload = messages.slice(-6).map((m) => ({
        sender: m.sender,
        text: m.text,
      }));

      const activePending = pendingAction && pendingAction.status === 'pending' ? pendingAction : null;

      const res = await apiClient.post('/api/v1/copilot/chat', {
        message: text,
        history: historyPayload,
        pendingAction: activePending,
      });

      if (res.data?.success) {
        const {
          reply,
          toolExecuted,
          stagedAction,
          pendingActionCleared,
          provider,
          model,
          mode,
          diagnostics,
        } = res.data.data;

        const botMsg = {
          id: String(Date.now() + 1),
          sender: 'copilot',
          text: reply,
          action: stagedAction || null,
          toolExecuted,
          provider,
          model,
          mode,
          diagnostics: diagnostics || null,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setMessages((prev) => {
          const updated = prev.map((m) => {
            if (!m.action || m.action.status !== 'pending') return m;
            if (pendingActionCleared) {
              return { ...m, action: { ...m.action, status: 'cancelled' } };
            }
            if (stagedAction) {
              return { ...m, action: { ...m.action, status: 'superseded' } };
            }
            return m;
          });
          return [...updated, botMsg];
        });

        if (pendingActionCleared) {
          setPendingAction(null);
        } else if (stagedAction) {
          setPendingAction(stagedAction);
        }
        speakText(reply);
      } else {
        throw new Error(res.data?.message || 'Failed to process copilot query');
      }
    } catch (err) {
      console.error('Copilot processing error:', err);
      const errMsg = {
        id: String(Date.now() + 1),
        sender: 'copilot',
        text: err.response?.data?.message || "I couldn't process that command right now. Please check your connection and try again.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  // Confirm pending action via Backend Confirmation API
  const confirmPendingAction = async (actionToConfirm) => {
    const targetAction = actionToConfirm || pendingAction;
    if (!targetAction || isProcessing) return;
    if (targetAction.isValid === false || (targetAction.status && targetAction.status !== 'pending')) {
      return;
    }

    setIsProcessing(true);
    try {
      const res = await apiClient.post('/api/v1/copilot/confirm', {
        action: targetAction,
      });

      if (res.data?.success) {
        setPendingAction(null);

        setMessages((prev) => {
          const updated = prev.map((m) =>
            m.action && m.action.actionId === targetAction.actionId
              ? { ...m, action: { ...m.action, status: 'confirmed' } }
              : m
          );
          const successNotice = {
            id: String(Date.now() + 1),
            sender: 'copilot',
            text: `✅ ${res.data.data.message || 'Action confirmed and securely recorded in your live database.'}`,
            diagnostics: res.data.data.diagnostics || null,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          return [...updated, successNotice];
        });

        // Broadcast domain events so open tabs refresh dynamically
        window.dispatchEvent(new Event('finance-updated'));
        window.dispatchEvent(new Event('nutrition-updated'));
        window.dispatchEvent(new Event('fitness-updated'));
        window.dispatchEvent(new Event('habits-updated'));
      } else {
        throw new Error(res.data?.message || 'Confirmation failed');
      }
    } catch (err) {
      console.error('Copilot confirmation execution error:', err);
      const failNotice = {
        id: String(Date.now() + 1),
        sender: 'copilot',
        text: `❌ Error saving entry: ${err.response?.data?.message || err.message}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, failNotice]);
    } finally {
      setIsProcessing(false);
    }
  };

  const cancelPendingAction = (actionToCancel) => {
    const target = actionToCancel || pendingAction;
    setPendingAction(null);
    setMessages((prev) => [
      ...prev.map((m) =>
        m.action && (!target?.actionId || m.action.actionId === target.actionId) && m.action.status === 'pending'
          ? { ...m, action: { ...m.action, status: 'cancelled' } }
          : m
      ),
      {
        id: String(Date.now()),
        sender: 'copilot',
        text: 'Action cancelled. No changes were made to your data.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const runWorkflow = async (workflowType) => {
    setIsProcessing(true);
    setIsOpen(true);
    try {
      const res = await apiClient.post(`/api/v1/copilot/workflows/${workflowType}`);
      if (res.data?.success) {
        const wf = res.data.data;
        let formatted = `📋 **${wf.title}**\n${wf.summary}\n\n`;
        if (wf.sections) {
          formatted += wf.sections.map((s) => `• **${s.pillar}**: ${s.metric}\n  ${s.detail}`).join('\n\n');
        }
        if (wf.recommendations) {
          formatted += `\n\n💡 **Recommendations**:\n` + wf.recommendations.map((r) => `• ${r}`).join('\n');
        }

        setMessages((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            sender: 'copilot',
            text: formatted,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        speakText(wf.summary);
      }
    } catch (err) {
      console.error('Workflow trigger error:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <CopilotContext.Provider
      value={{
        isOpen,
        setIsOpen,
        isListening,
        transcript,
        setTranscript,
        messages,
        isProcessing,
        pendingAction,
        copilotStatus,
        speechEnabled,
        setSpeechEnabled,
        toggleVoiceListening,
        stopVoiceListeningAndSend,
        processCommand,
        confirmPendingAction,
        cancelPendingAction,
        runWorkflow,
      }}
    >
      {children}
    </CopilotContext.Provider>
  );
}

export function useCopilot() {
  const context = useContext(CopilotContext);
  if (!context) {
    throw new Error('useCopilot must be used within a CopilotProvider');
  }
  return context;
}
