import React, { useCallback, useEffect, useState } from 'react';
import { CloudOff, RefreshCw, Tv, Users, X } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { PublicQueueBoardResponse } from '../../types/careflow';

interface PublicQueueBoardModalProps {
  open: boolean;
  onClose: () => void;
  variant?: 'light' | 'obsidian';
  highlightTokens?: number[];
}

const FILTER_DEPARTMENTS = [
  'All',
  'Cardiology',
  'Dermatology',
  'General Medicine',
  'Orthopedics',
  'Neurology',
  'ENT',
  'Pediatrics',
];

export const PublicQueueBoardModal: React.FC<PublicQueueBoardModalProps> = ({
  open,
  onClose,
  variant = 'light',
  highlightTokens = [],
}) => {
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [board, setBoard] = useState<PublicQueueBoardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [offlineError, setOfflineError] = useState<boolean>(false);

  const loadBoard = useCallback(async (dept: string) => {
    setLoading(true);
    setOfflineError(false);
    try {
      const data = await apiClient.getPublicQueueBoard({
        department: dept === 'All' ? undefined : dept,
      });
      setBoard(data);
    } catch {
      setOfflineError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    loadBoard(selectedDept);
  }, [open, selectedDept, loadBoard]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open) return null;

  const isObsidian = variant === 'obsidian';
  const highlightedSet = new Set(highlightTokens);

  if (isObsidian) {
    return (
      <div
        className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-md dark:bg-black/80"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Live OPD Queue Display"
      >
        <div className="glass-modal modal-pop flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="dot-live h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                <h2 className="text-lg font-extrabold text-[#0F2438] dark:text-white">
                  Live OPD Queue Display
                </h2>
              </div>
              <p className="mt-0.5 text-[11px] text-[#4E6478] dark:text-slate-400">
                Real-time outpatient token display &bull; {board?.total_active ?? 0} active token(s)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadBoard(selectedDept)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] px-3 py-1.5 text-xs font-bold text-[#0F2438] transition hover:border-[#0F766E]/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400/50"
                aria-label="Refresh queue display"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4E6478] transition hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="Close queue display"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Department Filter Chips */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            {FILTER_DEPARTMENTS.map((dept) => {
              const active = selectedDept === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDept(dept)}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                    active
                      ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-teal-400 dark:bg-teal-500/20 dark:text-teal-200'
                      : 'border-[#CBD8E1] bg-[#EEF3F6] text-[#334E68] hover:text-[#0F2438] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {dept}
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {loading && !board ? (
              <div className="flex flex-col items-center justify-center py-14 text-[#334E68] dark:text-slate-300">
                <RefreshCw className="mb-3 h-7 w-7 animate-spin text-[#0F766E] dark:text-teal-400" />
                <p className="text-sm font-medium">Loading live OPD queue...</p>
              </div>
            ) : offlineError ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <CloudOff className="mb-3 h-10 w-10 text-[#647B8F] dark:text-slate-400" />
                <p className="text-sm font-semibold text-[#0F2438] dark:text-slate-200">
                  Live queue board is currently unavailable offline.
                </p>
                <button
                  type="button"
                  onClick={() => loadBoard(selectedDept)}
                  className="cta-primary mt-4 rounded-xl px-4 py-2 text-xs font-bold text-white"
                >
                  Retry Connection
                </button>
              </div>
            ) : !board || (board.now_serving.length === 0 && board.waiting_queue.length === 0) ? (
              <div className="flex flex-col items-center justify-center py-14 text-center text-[#4E6478] dark:text-slate-400">
                <Users className="mb-3 h-10 w-10 text-[#647B8F] dark:text-slate-500" />
                <p className="text-sm font-semibold text-[#0F2438] dark:text-slate-200">
                  No active tokens in queue right now.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* NOW SERVING */}
                <div>
                  <h3 className="mb-3 text-xs font-extrabold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                    NOW SERVING
                  </h3>
                  {board.now_serving.length === 0 ? (
                    <p className="text-xs text-[#4E6478] dark:text-slate-400">
                      No consultation currently calling.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {board.now_serving.map((item, idx) => {
                        const isMine = highlightedSet.has(item.queue_token);
                        return (
                          <div
                            key={`${item.queue_token}-${idx}`}
                            className={`flex items-center justify-between rounded-2xl border p-3.5 ${
                              isMine
                                ? 'border-[#0F766E]/45 bg-[#0F766E]/10 dark:border-teal-400/50 dark:bg-teal-500/15'
                                : 'border-emerald-200 bg-emerald-50/75 dark:border-emerald-400/35 dark:bg-emerald-950/35'
                            }`}
                          >
                            <div>
                              <div className="text-[10px] font-bold text-emerald-700 uppercase dark:text-emerald-300">
                                {item.department}
                              </div>
                              <div className="font-mono text-2xl font-extrabold token-glow">
                                #{item.queue_token}
                              </div>
                              <div className="text-xs font-bold text-[#0F2438] dark:text-white">
                                {item.doctor_name}
                              </div>
                            </div>
                            <span className="rounded-full border border-emerald-600/30 bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800 uppercase dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-200">
                              {isMine ? 'YOU • In Room' : 'In Room'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* WAITING QUEUE */}
                <div>
                  <h3 className="mb-3 text-xs font-extrabold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                    WAITING QUEUE (ML WAIT ESTIMATES)
                  </h3>
                  {board.waiting_queue.length === 0 ? (
                    <p className="text-xs text-[#4E6478] dark:text-slate-400">
                      No patients currently waiting.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {board.waiting_queue.map((item, idx) => {
                        const isMine = highlightedSet.has(item.queue_token);
                        const badgeBg =
                          item.priority === 'Emergency'
                            ? 'bg-rose-600 dark:bg-rose-600'
                            : item.priority === 'High'
                              ? 'bg-amber-600 dark:bg-amber-600'
                              : 'bg-[#0F766E] dark:bg-[#0D9488]';
                        return (
                          <div
                            key={`${item.queue_token}-${idx}`}
                            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                              isMine
                                ? 'border-[#0F766E]/45 bg-[#0F766E]/10 dark:border-teal-400/50 dark:bg-teal-500/12'
                                : 'border-[#D8E2E9] bg-[#F7FAFC] dark:border-slate-700/60 dark:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-9 min-w-[52px] items-center justify-center rounded-xl px-2 text-xs font-extrabold text-white ${badgeBg}`}
                              >
                                #{item.queue_token}
                              </span>
                              <div>
                                <div className="flex items-center gap-2 text-sm font-bold text-[#0F2438] dark:text-white">
                                  <span>
                                    {item.department} • {item.doctor_name}
                                  </span>
                                  {isMine && (
                                    <span className="rounded-full bg-[#0F766E] px-2 py-0.5 text-[10px] font-black text-white uppercase dark:bg-teal-400 dark:text-slate-950">
                                      YOU
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-medium text-[#4E6478] dark:text-slate-400">
                                  Priority: {item.priority}
                                </div>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-1 text-xs font-bold text-[#0F766E] dark:border-teal-400/25 dark:bg-teal-500/12 dark:text-teal-200">
                              ~{item.estimated_wait_minutes} min
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Live OPD Queue Display"
    >
      <div className="flex max-h-[85vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
              <Tv className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">Live OPD Queue Display</h2>
              <p className="text-xs font-medium text-[#64748B]">
                Anonymized token monitor • {board?.total_active ?? 0} active token(s)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadBoard(selectedDept)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Refresh queue display"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Close queue display"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Department Filter Chips */}
        <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50/70 px-6 py-3">
          {FILTER_DEPARTMENTS.map((dept) => {
            const active = selectedDept === dept;
            return (
              <button
                key={dept}
                type="button"
                onClick={() => setSelectedDept(dept)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0F766E]/40'
                }`}
              >
                {dept}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && !board ? (
            <div className="flex flex-col items-center justify-center py-14 text-slate-500">
              <RefreshCw className="mb-3 h-7 w-7 animate-spin text-[#0F766E]" />
              <p className="text-sm font-medium">Loading live OPD queue...</p>
            </div>
          ) : offlineError ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <CloudOff className="mb-3 h-10 w-10 text-[#94A3B8]" />
              <p className="text-sm font-semibold text-slate-700">
                Live queue board is currently unavailable offline.
              </p>
              <button
                type="button"
                onClick={() => loadBoard(selectedDept)}
                className="mt-4 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white hover:bg-[#115E59]"
              >
                Retry Connection
              </button>
            </div>
          ) : !board || (board.now_serving.length === 0 && board.waiting_queue.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-14 text-center text-slate-500">
              <Users className="mb-3 h-10 w-10 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">
                No active tokens in queue right now.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* NOW SERVING */}
              <div>
                <h3 className="mb-3 text-xs font-extrabold tracking-wider text-[#059669] uppercase">
                  NOW SERVING
                </h3>
                {board.now_serving.length === 0 ? (
                  <p className="text-xs text-slate-500">No consultation currently calling.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {board.now_serving.map((item, idx) => (
                      <div
                        key={`${item.queue_token}-${idx}`}
                        className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[17px] font-extrabold text-[#065F46]">
                            Token #{item.queue_token}
                          </span>
                          <span className="rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-[#065F46] uppercase">
                            {item.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-emerald-900/80">
                          {item.department} • {item.doctor_name}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* WAITING QUEUE */}
              <div>
                <h3 className="mb-3 text-xs font-extrabold tracking-wider text-[#64748B] uppercase">
                  WAITING QUEUE (ML WAIT ESTIMATES)
                </h3>
                {board.waiting_queue.length === 0 ? (
                  <p className="text-xs text-slate-500">No patients currently waiting.</p>
                ) : (
                  <div className="space-y-2.5">
                    {board.waiting_queue.map((item, idx) => {
                      const badgeBg =
                        item.priority === 'Emergency'
                          ? 'bg-[#DC2626]'
                          : item.priority === 'High'
                            ? 'bg-[#D97706]'
                            : 'bg-[#0F766E]';
                      return (
                        <div
                          key={`${item.queue_token}-${idx}`}
                          className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-9 min-w-[44px] items-center justify-center rounded-xl px-2 text-xs font-extrabold text-white ${badgeBg}`}
                            >
                              #{item.queue_token}
                            </span>
                            <div>
                              <div className="text-sm font-bold text-[#0F172A]">
                                {item.department} • {item.doctor_name}
                              </div>
                              <div className="text-xs font-medium text-[#64748B]">
                                Priority: {item.priority}
                              </div>
                            </div>
                          </div>
                          <span className="rounded-full bg-[#0F766E]/10 px-3 py-1 text-xs font-bold text-[#0F766E]">
                            ~{item.estimated_wait_minutes} min
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
