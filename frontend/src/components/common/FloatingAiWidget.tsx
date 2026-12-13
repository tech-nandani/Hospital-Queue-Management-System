import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Bot, Send, Sparkles, X } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { buildLocalAiResponse } from '../../services/symptomAssistantService';
import {
  AiFormattedResponse,
  formatTriageSourceBadge,
  renderFormattedInline,
} from './AiFormattedResponse';

interface FloatingAiMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  department?: string | null;
  doctor?: string | null;
  urgency?: string | null;
  explanation?: string | null;
  isEmergency?: boolean;
  bulletPoints?: string[];
  suggestedFollowUps?: string[];
  triageSource?: string | null;
  confidence?: number;
}

interface FloatingAiWidgetProps {
  role: 'Patient' | 'Doctor' | 'Receptionist';
  open: boolean;
  onClose: () => void;
  contextSummary?: string;
  variant?: 'light' | 'obsidian';
  onExpand?: () => void;
}

const ROLE_PROMPTS: Record<'Patient' | 'Doctor' | 'Receptionist', string[]> = {
  Patient: [
    'Which doctor should I see for leg pain?',
    'I have fever and weakness',
    'How early should I arrive?',
  ],
  Doctor: [
    'Summarize next priority patients',
    'Which consultation needs urgent review?',
    'Suggest break timing today',
  ],
  Receptionist: [
    'Queue wait time summary',
    'Check doctor availability',
    'Walk-in triage priority guide',
  ],
};

export const FloatingAiWidget: React.FC<FloatingAiWidgetProps> = ({
  role,
  open,
  onClose,
  contextSummary,
  variant = 'light',
  onExpand,
}) => {
  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [open, onClose]);
  const [messages, setMessages] = useState<FloatingAiMessage[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: `Hi! I'm CareFlow AI Assistant (${role} Workspace). Ask me about symptoms, queue updates, doctor specialties, or clinic navigation.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  if (!open) return null;

  const handleSend = async (rawText?: string) => {
    const query = (rawText ?? input).trim();
    if (!query || sending) return;
    setInput('');
    const userMsg: FloatingAiMessage = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const prompt =
        role === 'Patient'
          ? query
          : `Role: ${role}. ${contextSummary ? `Context: ${contextSummary}. ` : ''}Request: ${query}`;
      const res = await apiClient.chatWithAI({ message: prompt });
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          sender: 'ai',
          text: res.text || res.reply,
          department: res.department,
          doctor: res.doctor,
          urgency: res.urgency,
          explanation: res.explanation,
          isEmergency: Boolean(res.is_emergency),
          bulletPoints: res.bullet_points || [],
          suggestedFollowUps: res.suggested_follow_ups || [],
          triageSource: res.triage_source,
          confidence: res.confidence,
        },
      ]);
    } catch {
      const local = buildLocalAiResponse(query, []);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          sender: 'ai',
          text: local.text,
          department: local.recommendation?.department,
          doctor: local.recommendation?.doctor,
          urgency: local.recommendation?.urgency,
          explanation: local.recommendation?.explanation,
          isEmergency: Boolean(local.isEmergency),
          bulletPoints: local.bulletPoints || [],
          suggestedFollowUps: local.suggestedFollowUps || [],
          triageSource: local.triageSource,
          confidence: local.confidence,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (variant === 'obsidian') {
    return (
      <div
        className="fixed inset-y-0 right-0 z-[105] flex w-full max-w-[360px] flex-col p-3"
        role="dialog"
        aria-label="CareFlow Floating AI"
      >
        <div className="glass-modal modal-pop flex h-full flex-col overflow-hidden rounded-3xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
                style={{ background: 'linear-gradient(135deg, #a855f7, #3b82f6)' }}
              >
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold text-white">AI Care Co-Pilot</div>
                <div className="text-[10px] font-semibold text-emerald-300">
                  Online &bull; {role} Quick Triage
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {onExpand && (
                <button
                  type="button"
                  onClick={onExpand}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-cyan-200 transition hover:bg-slate-700"
                >
                  <span>Expand</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
                aria-label="Close AI assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.sender === 'user' ? (
                  <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-gradient-to-r from-indigo-500 to-blue-600 px-3.5 py-2 font-medium leading-relaxed text-white">
                    <p className="whitespace-pre-line break-words">{m.text}</p>
                  </div>
                ) : (
                  <div className="w-full max-w-[94%] space-y-2.5">
                    <div
                      className={`rounded-2xl rounded-bl-sm border px-3.5 py-3 leading-relaxed ${
                        m.isEmergency
                          ? 'border-rose-500/45 bg-rose-950/35 text-rose-100'
                          : 'border-slate-800 bg-[#071124] text-slate-200'
                      }`}
                    >
                      {(m.triageSource || m.urgency || (typeof m.confidence === 'number' && m.confidence > 0) || m.isEmergency) && (
                        <div className="mb-2 flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 pb-2">
                          <span
                            className={`text-[10px] font-extrabold tracking-wide uppercase ${
                              m.isEmergency ? 'text-rose-300' : 'text-cyan-300'
                            }`}
                          >
                            {m.isEmergency ? 'Urgent Triage' : 'CareFlow AI'}
                          </span>
                          {formatTriageSourceBadge(m.triageSource) && (
                            <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-[9.5px] font-bold text-cyan-200">
                              {formatTriageSourceBadge(m.triageSource)}
                            </span>
                          )}
                          {m.urgency && (
                            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[9.5px] font-bold text-emerald-300">
                              {m.urgency}
                            </span>
                          )}
                          {typeof m.confidence === 'number' && m.confidence > 0 && (
                            <span className="rounded-full border border-violet-400/35 bg-violet-500/20 px-2 py-0.5 text-[9.5px] font-bold text-violet-200">
                              ML {Math.round(m.confidence * 100)}%
                            </span>
                          )}
                        </div>
                      )}

                      <AiFormattedResponse
                        text={m.text}
                        bulletPoints={m.bulletPoints}
                        isEmergency={m.isEmergency}
                        variant="obsidian"
                        compact
                      />

                      {m.department && (
                        <div className="mt-2.5 rounded-xl border border-cyan-400/30 bg-cyan-500/12 px-3 py-2">
                          <div className="text-[11px] font-extrabold text-cyan-200">
                            {m.department} {m.doctor ? `• ${m.doctor}` : ''}
                          </div>
                          {m.explanation && (
                            <div className="mt-0.5 text-[10.5px] leading-relaxed text-slate-300">
                              {renderFormattedInline(m.explanation, 'obsidian')}
                            </div>
                          )}
                        </div>
                      )}

                      {m.isEmergency && (
                        <div className="mt-2.5 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-[10.5px] font-bold text-rose-200">
                          Urgent Red Flag: Call Emergency Ambulance (108) or National SOS (112) immediately.
                        </div>
                      )}
                    </div>

                    {m.suggestedFollowUps && m.suggestedFollowUps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pl-1">
                        {m.suggestedFollowUps.slice(0, 3).map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleSend(chip)}
                            className="rounded-full border border-slate-700/75 bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 transition hover:border-cyan-400/50 hover:bg-slate-800"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="text-xs font-semibold text-cyan-300">CareFlow AI is thinking...</div>
            )}
          </div>

          {/* Bottom Chips + Input */}
          <div className="border-t border-slate-800 p-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {ROLE_PROMPTS[role].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSend(chip)}
                  className="rounded-full border border-slate-700/70 bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
                >
                  {chip}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="dark-input flex items-center gap-2 rounded-xl px-3 py-1.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a quick question..."
                className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500 font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-45"
                aria-label="Send message"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed bottom-6 right-6 z-[105] flex h-[540px] w-[390px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[24px] border border-[#DDD6FE] bg-white shadow-2xl"
      role="dialog"
      aria-label="CareFlow Floating AI"
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 text-white"
        style={{ background: 'linear-gradient(135deg, #7C5CFC, #1D72FE, #06B6D4)' }}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-sm font-extrabold">
              <span>CareFlow AI</span>
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <div className="text-[11px] text-white/85">{role} Smart Assistant</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-white/85 hover:bg-white/20"
          aria-label="Close AI assistant"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.sender === 'user'
                  ? 'text-white'
                  : 'border border-slate-200 bg-white text-[#0F172A] shadow-2xs'
              }`}
              style={
                m.sender === 'user'
                  ? { background: 'linear-gradient(135deg, #7C5CFC, #1D72FE)' }
                  : undefined
              }
            >
              {m.sender === 'user' ? (
                <p className="whitespace-pre-line">{m.text}</p>
              ) : (
                <AiFormattedResponse
                  text={m.text}
                  bulletPoints={m.bulletPoints}
                  isEmergency={m.isEmergency}
                  variant="light"
                  compact
                />
              )}
              {m.department && (
                <div className="mt-2 rounded-lg bg-[#F3F0FF] px-2.5 py-1.5 text-[11px] font-bold text-[#5B21B6]">
                  {m.department} {m.doctor ? `• ${m.doctor}` : ''}
                </div>
              )}
            </div>
          </div>
        ))}
        {sending && (
          <div className="text-xs font-semibold text-[#7C5CFC]">CareFlow AI is thinking...</div>
        )}
      </div>

      {/* Suggestion Chips */}
      <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-white px-3 py-2">
        {ROLE_PROMPTS[role].map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => handleSend(chip)}
            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7C5CFC] hover:text-[#7C5CFC]"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask CareFlow AI..."
          className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#7C5CFC]"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-white disabled:opacity-50"
          style={{ background: 'linear-gradient(135deg, #7C5CFC, #1D72FE)' }}
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
