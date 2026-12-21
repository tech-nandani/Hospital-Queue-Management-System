import React, { useEffect, useRef, useState } from 'react';
import { Bot, MoreVertical, Trash2, X } from 'lucide-react';
import { AIChatSession } from '../../types/careflow';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { KineticRightArrow } from '../../utils/patientVisuals';
import { ConfirmModal } from '../common/CareFlowModals';
import {
  AiFormattedResponse,
  formatTriageSourceBadge,
  renderFormattedInline,
} from '../common/AiFormattedResponse';

interface PatientAiCareTabProps {
  activeSession: AIChatSession;
  sending: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onRetryLast: () => Promise<void>;
  onFeedback: (messageId: string, helpful: boolean) => Promise<void>;
  onNewChat: () => void;
  onClearChat: () => void;
  onBookAppointment: (department: string, doctorName?: string) => void;
  onOpenQueueBoard: () => void;
  onOpenRecords: () => void;
}

const EMPTY_SUGGESTIONS = [
  { emoji: '🤒', prompt: 'I have a fever', sub: 'Body heat, chills or fatigue', badge: 'General Medicine' },
  { emoji: '🤕', prompt: 'I have a headache', sub: 'Migraine, tension or dizziness', badge: 'Neurology' },
  { emoji: '🤢', prompt: 'I have stomach pain', sub: 'Cramps, acidity or nausea', badge: 'Gastroenterology' },
  { emoji: '🫁', prompt: "I'm having breathing problems", sub: 'Shortness of breath or chest tightness', badge: 'Urgent Triage' },
];

const QUICK_FAQ_CHIPS = [
  'I have skin rash and itching',
  'What should I bring with me?',
  'How do I book an appointment?',
  'What is my active queue status?',
];

export const PatientAiCareTab: React.FC<PatientAiCareTabProps> = ({
  activeSession,
  sending,
  onSendMessage,
  onRetryLast,
  onFeedback,
  onNewChat,
  onClearChat,
  onBookAppointment,
  onOpenQueueBoard,
  onOpenRecords,
}) => {
  const { showToast } = useToast();
  const { isDark } = useTheme();
  const aiMode = isDark ? 'obsidian' : 'light';
  const [input, setInput] = useState('');
  const [guideOpenDesktop, setGuideOpenDesktop] = useState(true);
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo?.({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [activeSession.messages, sending]);

  const handleSubmit = async (override?: string) => {
    const query = (override ?? input).trim();
    if (!query || sending) return;
    if (!override) setInput('');
    await onSendMessage(query);
  };

  const copyText = (text: string, msg: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    showToast(msg, 'success');
  };

  const handleFollowUp = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes('book appointment')) {
      const rec = [...activeSession.messages]
        .reverse()
        .find((m) => m.recommendation?.department)?.recommendation;
      onBookAppointment(rec?.department || 'General Medicine', rec?.doctor);
      return;
    }
    if (lower.includes('live queue') || lower.includes('queue board')) {
      onOpenQueueBoard();
      return;
    }
    handleSubmit(text);
  };

  const renderCareGuide = (compact = false) => (
    <div className={`space-y-4 ${compact ? '' : 'p-4'}`}>
      <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50/75 p-4 dark:border-rose-500/35 dark:bg-rose-950/30">
        <div className="text-[11px] font-extrabold tracking-wider text-rose-700 uppercase dark:text-rose-300">
          Emergency Hotlines
        </div>
        {[
          { label: 'Ambulance', num: '108' },
          { label: 'National SOS', num: '112' },
          { label: 'Hospital Desk', num: '1800-419-7890' },
        ].map((h) => (
          <button
            key={h.num}
            type="button"
            onClick={() => copyText(h.num, `${h.label} (${h.num}) copied!`)}
            className="flex w-full items-center justify-between rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-[#0F2438] transition hover:border-rose-400 dark:border-rose-500/25 dark:bg-[#0D1621]/85 dark:text-white dark:hover:border-rose-400/50"
          >
            <span className="text-[#334E68] dark:text-slate-300">{h.label}</span>
            <span className="font-mono text-rose-700 dark:text-rose-300">{h.num}</span>
          </button>
        ))}
      </div>

      <div className="space-y-2 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-4 dark:border-slate-800 dark:bg-[#0E1722]/80">
        <div className="text-[10.5px] font-extrabold tracking-wider text-[#647B8F] uppercase dark:text-slate-400">
          Quick Actions
        </div>
        <button
          type="button"
          onClick={() => {
            setMobileGuideOpen(false);
            onBookAppointment('General Medicine');
          }}
          className="group flex w-full items-center justify-between rounded-xl border border-[#CBD8E1] bg-white px-3 py-2 text-xs font-bold text-[#0F2438] transition hover:border-[#0F766E]/45 hover:text-[#0F766E] dark:border-slate-700/70 dark:bg-transparent dark:text-slate-200 dark:hover:border-teal-400/45 dark:hover:text-white"
        >
          <span>Schedule a Visit</span>
          <KineticRightArrow className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-300" />
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileGuideOpen(false);
            onOpenQueueBoard();
          }}
          className="group flex w-full items-center justify-between rounded-xl border border-[#CBD8E1] bg-white px-3 py-2 text-xs font-bold text-[#0F2438] transition hover:border-emerald-600/45 hover:text-emerald-700 dark:border-slate-700/70 dark:bg-transparent dark:text-slate-200 dark:hover:border-teal-400/45 dark:hover:text-white"
        >
          <span>Live OPD Queue</span>
          <KineticRightArrow className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileGuideOpen(false);
            onOpenRecords();
          }}
          className="group flex w-full items-center justify-between rounded-xl border border-[#CBD8E1] bg-white px-3 py-2 text-xs font-bold text-[#0F2438] transition hover:border-[#0F2942]/45 hover:text-[#0F2942] dark:border-slate-700/70 dark:bg-transparent dark:text-slate-200 dark:hover:border-sky-400/45 dark:hover:text-white"
        >
          <span>Medical Records</span>
          <KineticRightArrow className="h-3.5 w-3.5 text-[#0F2942] dark:text-sky-300" />
        </button>
      </div>

      <div className="space-y-2 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-4 dark:border-slate-800 dark:bg-[#0E1722]/80">
        <div className="text-[10.5px] font-extrabold tracking-wider text-[#647B8F] uppercase dark:text-slate-400">
          Before Your Visit
        </div>
        <ul className="space-y-1.5 text-xs leading-relaxed text-[#4E6478] dark:text-slate-400">
          <li>&bull; Note exact symptom onset and duration</li>
          <li>&bull; Carry current medications &amp; allergy list</li>
          <li>&bull; Arrive 10 minutes before your slot</li>
        </ul>
      </div>
    </div>
  );

  return (
    <div className="glass-card flex h-[calc(100vh-116px)] min-h-[540px] overflow-hidden rounded-3xl">
      {/* Main Chat Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8E2E9] px-4 py-3 sm:px-6 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-sm dark:bg-[#0D9488]">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-extrabold text-[#0F2438] sm:text-base dark:text-white">
                  AI Care Assistant
                </h2>
                <span className="hidden items-center gap-1 rounded-full border border-emerald-600/25 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 sm:inline-flex dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                  Online
                </span>
                <span className="hidden rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#0F766E] md:inline-flex dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200">
                  CareFlow ML Triage
                </span>
              </div>
              <p className="truncate text-xs text-[#4E6478] dark:text-slate-400">
                Describe symptoms to match the right department &amp; specialist
              </p>
            </div>
          </div>

          <div className="relative flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1140) setGuideOpenDesktop((p) => !p);
                else setMobileGuideOpen(true);
              }}
              className="rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] px-3 py-1.5 text-xs font-bold text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/70 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:border-teal-400/40"
            >
              Guide
            </button>
            <button
              type="button"
              onClick={onNewChat}
              className="rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-bold text-[#0F766E] transition hover:bg-[#0F766E]/18 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-100 dark:hover:bg-teal-500/25"
            >
              + New Chat
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen((p) => !p)}
              aria-label="Chat options"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/70 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-teal-400/45 dark:hover:text-white"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {moreOpen && (
              <div className="glass-popover modal-pop absolute right-0 top-10 z-30 w-48 rounded-2xl p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onNewChat();
                  }}
                  className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#334E68] hover:bg-[#EEF3F6] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Start new chat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setClearConfirmOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear conversation</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenQueueBoard();
                  }}
                  className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E]/10 dark:text-teal-300 dark:hover:bg-teal-500/15"
                >
                  Live OPD Queue
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Message Stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          {activeSession.messages.length === 0 ? (
            <div className="mx-auto max-w-[740px] space-y-6">
              <div className="ai-promo rounded-3xl p-6 sm:p-7">
                <h3 className="text-xl font-extrabold text-[#0F2438] dark:text-white">
                  Hi! I&apos;m CareFlow AI.
                </h3>
                <p className="mt-1 text-sm text-[#4E6478] dark:text-slate-300">
                  Tell me what symptoms you feel, or ask about appointments, live queues, and visit
                  prep.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full border border-[#0F2942]/20 bg-[#0F2942]/8 px-3 py-1 text-xs font-bold text-[#0F2942] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200">
                    NLP Triage
                  </span>
                  <span className="rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-1 text-xs font-bold text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200">
                    15 Specialties
                  </span>
                  <span className="rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200">
                    Emergency Check
                  </span>
                </div>
              </div>

              <div>
                <div className="mb-3 text-[10.5px] font-extrabold tracking-wider text-[#647B8F] uppercase dark:text-slate-400">
                  Quick Suggestions
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {EMPTY_SUGGESTIONS.map((s) => (
                    <button
                      key={s.prompt}
                      type="button"
                      onClick={() => handleSubmit(s.prompt)}
                      className="glass-card glass-hover flex items-start gap-3.5 rounded-2xl p-4 text-left"
                    >
                      <span className="text-2xl leading-none">{s.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-[#0F2438] dark:text-white">
                          {s.prompt}
                        </div>
                        <div className="mt-0.5 text-xs text-[#4E6478] dark:text-slate-400">
                          {s.sub}
                        </div>
                        <span className="mt-2 inline-block rounded-full border border-[#CBD8E1] bg-[#EEF3F6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#0F766E] dark:border-slate-700 dark:bg-slate-800 dark:text-teal-200">
                          {s.badge}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_FAQ_CHIPS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleSubmit(c)}
                    className="rounded-full border border-[#CBD8E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#334E68] transition hover:border-[#0F766E]/50 hover:text-[#0F766E] dark:border-slate-700/75 dark:bg-[#0D1621]/85 dark:text-slate-300 dark:hover:border-teal-400/50 dark:hover:text-teal-200"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[800px] space-y-4">
              {activeSession.messages.map((m) =>
                m.sender === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-[#0F766E] px-4 py-3 text-sm font-medium text-white shadow-sm dark:bg-[#0D9488]">
                      <p className="break-words whitespace-pre-line">{m.text}</p>
                      <div className="mt-1 text-right text-[10px] text-white/75">{m.timestamp}</div>
                    </div>
                  </div>
                ) : (
                  <div key={m.id} className="flex justify-start">
                    <div
                      className={`w-full max-w-[92%] rounded-3xl border p-5 shadow-xs ${
                        m.isEmergency
                          ? 'border-rose-300 bg-rose-50/80 dark:border-rose-500/45 dark:bg-rose-950/30'
                          : 'border-[#D8E2E9] bg-[#F7FAFC] dark:border-slate-700/75 dark:bg-[#0E1824]/92'
                      }`}
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#D8E2E9] pb-2.5 dark:border-slate-800/80">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-lg ${
                              m.isEmergency
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                : 'bg-[#0F766E]/12 text-[#0F766E] dark:bg-teal-500/20 dark:text-teal-300'
                            }`}
                          >
                            <Bot className="h-3.5 w-3.5" />
                          </span>
                          <span
                            className={`text-xs font-extrabold tracking-wide ${
                              m.isEmergency
                                ? 'text-rose-700 dark:text-rose-300'
                                : 'text-[#0F766E] dark:text-teal-300'
                            }`}
                          >
                            {m.isEmergency ? 'URGENT MEDICAL ATTENTION' : 'CareFlow AI'}
                          </span>
                          {formatTriageSourceBadge(m.triageSource) && (
                            <span className="rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2 py-0.5 text-[10px] font-bold text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-200">
                              {formatTriageSourceBadge(m.triageSource)}
                            </span>
                          )}
                          {typeof m.confidence === 'number' && m.confidence > 0 && (
                            <span className="rounded-full border border-[#0F2942]/20 bg-[#0F2942]/8 px-2 py-0.5 text-[10px] font-bold text-[#0F2942] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200">
                              ML {Math.round(m.confidence * 100)}%
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10.5px] text-[#647B8F] dark:text-slate-500">
                            {m.timestamp}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(m.text, 'Guidance copied to clipboard.')}
                            className="rounded-lg border border-[#CBD8E1] bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F766E] dark:border-slate-700/70 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-teal-400/40 dark:hover:bg-slate-700 dark:hover:text-white"
                          >
                            Copy
                          </button>
                        </div>
                      </div>

                      <AiFormattedResponse
                        text={m.text}
                        bulletPoints={m.bulletPoints}
                        isEmergency={m.isEmergency}
                        guidanceTitle={
                          m.isEmergency ? 'Immediate Emergency Protocol' : 'Clinical Guidance & Next Steps'
                        }
                        variant={aiMode}
                      />

                      {m.isEmergency && (
                        <div className="mt-4 rounded-2xl border border-rose-300 bg-rose-100/75 p-4 dark:border-rose-500/35 dark:bg-rose-950/50">
                          <div className="text-xs font-extrabold text-rose-800 uppercase dark:text-rose-300">
                            Urgent Care Alert
                          </div>
                          <p className="mt-1 text-xs text-rose-900 dark:text-slate-300">
                            Do not delay critical care. Contact emergency services immediately.
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2.5">
                            <button
                              type="button"
                              onClick={() => copyText('108', 'Emergency Ambulance (108) copied!')}
                              className="flex-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-700"
                            >
                              Call Emergency &mdash; 108
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText('112', 'National SOS (112) copied!')}
                              className="flex-1 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-extrabold text-rose-800 hover:bg-rose-50 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                            >
                              National SOS &mdash; 112
                            </button>
                          </div>
                        </div>
                      )}

                      {!m.isEmergency && m.recommendation && (
                        <div className="mt-4 overflow-hidden rounded-2xl border border-[#0F766E]/25 bg-white dark:border-teal-400/30 dark:bg-[#0B131C]/90">
                          <div className="flex items-center justify-between border-b border-[#D8E2E9] bg-[#0F766E]/[0.06] px-4 py-2.5 dark:border-slate-800 dark:bg-teal-500/[0.08]">
                            <span className="text-xs font-extrabold text-[#0F766E] dark:text-teal-300">
                              Suggested Department
                            </span>
                            {m.recommendation.urgency && (
                              <span className="rounded-full border border-emerald-600/25 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                                {m.recommendation.urgency}
                              </span>
                            )}
                          </div>
                          <div className="p-4">
                            <div className="text-lg font-extrabold text-[#0F2438] dark:text-white">
                              {m.recommendation.department}
                            </div>
                            <div className="mt-0.5 text-xs font-semibold text-[#0F766E] dark:text-teal-200">
                              Physician: {m.recommendation.doctor}
                            </div>
                            {m.recommendation.explanation && (
                              <p className="mt-1.5 text-xs leading-relaxed text-[#4E6478] dark:text-slate-400">
                                {renderFormattedInline(m.recommendation.explanation, aiMode)}
                              </p>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onBookAppointment(
                                  m.recommendation!.department,
                                  m.recommendation!.doctor,
                                )
                              }
                              className="cta-primary group mt-3.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold text-white transition"
                            >
                              <span>Book Appointment</span>
                              <KineticRightArrow className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {m.isError && m.sourceQuery && (
                        <button
                          type="button"
                          onClick={onRetryLast}
                          className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-200"
                        >
                          Retry
                        </button>
                      )}

                      {!m.isError && (
                        <div className="mt-3.5 flex items-center gap-2 text-xs text-[#4E6478] dark:text-slate-400">
                          <span>Was this helpful?</span>
                          <button
                            type="button"
                            onClick={() => onFeedback(m.id, true)}
                            className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                              m.feedbackHelpful === true
                                ? 'border-emerald-600/35 bg-emerald-50 text-emerald-800 dark:border-emerald-400/45 dark:bg-emerald-500/15 dark:text-emerald-200'
                                : 'border-[#CBD8E1] text-[#334E68] hover:bg-[#EEF3F6] dark:border-slate-700/70 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => onFeedback(m.id, false)}
                            className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                              m.feedbackHelpful === false
                                ? 'border-rose-400 bg-rose-50 text-rose-700 dark:border-rose-400/45 dark:bg-rose-500/15 dark:text-rose-200'
                                : 'border-[#CBD8E1] text-[#334E68] hover:bg-[#EEF3F6] dark:border-slate-700/70 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                          >
                            No
                          </button>
                        </div>
                      )}

                      {m.suggestedFollowUps && m.suggestedFollowUps.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {m.suggestedFollowUps.map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => handleFollowUp(f)}
                              className="rounded-full border border-[#CBD8E1] bg-white px-3 py-1 text-xs font-semibold text-[#334E68] transition hover:border-[#0F766E]/50 hover:text-[#0F766E] dark:border-slate-700/75 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:border-teal-400/50 dark:hover:text-teal-200"
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ),
              )}

              {sending && (
                <div className="inline-flex items-center gap-2 rounded-2xl border border-[#0F766E]/25 bg-[#F7FAFC] px-4 py-3 text-xs font-bold text-[#0F766E] dark:border-teal-400/35 dark:bg-[#0E1824]/90 dark:text-teal-200">
                  <span>CareFlow AI is analyzing</span>
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0F766E] dark:bg-teal-400" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-600 [animation-delay:150ms] dark:bg-emerald-400" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0F2942] [animation-delay:300ms] dark:bg-sky-400" />
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Composer */}
        <div className="border-t border-[#D8E2E9] bg-[#F3F6F8]/90 px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-[#0B131C]/90">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
            className="mx-auto max-w-[800px]"
          >
            <div className="dark-input flex items-center gap-2 rounded-2xl p-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe your symptoms (e.g. 'I have a headache' or 'stomach pain')..."
                className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-sm text-[#0F2438] placeholder:text-[#647B8F] outline-none dark:text-white dark:placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white transition hover:bg-[#115E59] disabled:opacity-45 dark:bg-[#0D9488]"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                >
                  <path d="m5 12 7-7 7 7" />
                  <path d="M12 19V5" />
                </svg>
              </button>
            </div>
            <p className="mt-1.5 text-center text-[11px] text-[#647B8F] dark:text-slate-500">
              AI guidance only &mdash; not a substitute for clinical diagnosis &bull; Emergencies:
              call 108 or 112.
            </p>
          </form>
        </div>
      </div>

      {/* Inline Care Guide Sidebar */}
      {guideOpenDesktop && (
        <aside className="hidden w-[290px] shrink-0 overflow-y-auto border-l border-[#D8E2E9] bg-[#F3F6F8]/65 min-[1140px]:block dark:border-slate-800 dark:bg-[#0B131C]/70">
          {renderCareGuide(false)}
        </aside>
      )}

      {/* Mobile Care Guide Drawer */}
      {mobileGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/55 backdrop-blur-sm min-[1140px]:hidden dark:bg-black/75"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileGuideOpen(false);
          }}
        >
          <div className="glass-modal modal-pop flex h-full w-full max-w-[330px] flex-col">
            <div className="flex items-center justify-between border-b border-[#D8E2E9] px-4 py-3 dark:border-slate-800">
              <span className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                Care Guide
              </span>
              <button
                type="button"
                onClick={() => setMobileGuideOpen(false)}
                className="text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{renderCareGuide(true)}</div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={clearConfirmOpen}
        variant="obsidian"
        title="Clear conversation?"
        message="All messages in this session will be cleared."
        confirmLabel="Clear"
        destructive
        onConfirm={() => {
          setClearConfirmOpen(false);
          onClearChat();
        }}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </div>
  );
};
