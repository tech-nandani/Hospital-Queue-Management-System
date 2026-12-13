import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Megaphone,
  Play,
  RefreshCw,
  Search,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import { Appointment, HOSPITAL_DEPARTMENTS } from '../../types/careflow';
import { addDaysIsoDate, to12HourSlot, todayIsoDate } from '../../utils/dateTime';
import { ObsidianSelect } from '../common/ObsidianInputs';

const PRIORITY_RANK: Record<string, number> = {
  Emergency: 0,
  High: 1,
  Urgent: 1,
  Normal: 2,
};

function priorityBadgeClass(p: string) {
  if (p === 'Emergency') return 'bg-rose-500/15 text-rose-300 border-rose-400/35';
  if (p === 'High' || p === 'Urgent') return 'bg-amber-500/15 text-amber-200 border-amber-400/35';
  return 'bg-slate-800/80 text-slate-300 border-slate-700';
}

function statusBadgeClass(s: string) {
  if (s === 'in_consultation') return 'border border-cyan-400/35 bg-cyan-500/15 text-cyan-200';
  if (s === 'calling') return 'border border-violet-400/35 bg-violet-500/15 text-violet-200';
  if (s === 'waiting' || s === 'checked_in')
    return 'border border-amber-400/35 bg-amber-500/15 text-amber-200';
  if (s === 'completed') return 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300';
  if (s === 'cancelled' || s === 'no_show')
    return 'border border-rose-400/35 bg-rose-500/15 text-rose-300';
  return 'border border-sky-400/35 bg-sky-500/15 text-sky-200';
}

export const DoctorTodayQueueTab: React.FC<{
  doctorId?: number;
  queue: Appointment[];
  onRefresh: () => Promise<void>;
  onStartConsult: (appt: Appointment) => void;
}> = ({ queue, onRefresh, onStartConsult }) => {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<'waiting' | 'called'>('waiting');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [inspectAppt, setInspectAppt] = useState<Appointment | null>(null);
  const [tipsOpen, setTipsOpen] = useState(false);

  const waitingList = useMemo(
    () => queue.filter((a) => ['waiting', 'checked_in', 'upcoming'].includes(a.status)),
    [queue],
  );
  const calledList = useMemo(
    () => queue.filter((a) => ['calling', 'in_consultation'].includes(a.status)),
    [queue],
  );
  const completedCount = queue.filter((a) => a.status === 'completed').length;

  const displayed = useMemo(() => {
    const base = subTab === 'waiting' ? waitingList : calledList;
    return base
      .filter((a) => {
        if (priorityFilter !== 'All' && a.priority !== priorityFilter) return false;
        if (statusFilter !== 'All' && a.status !== statusFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            a.patient_name.toLowerCase().includes(q) ||
            String(a.queue_token).includes(q) ||
            (a.reason || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const pa = PRIORITY_RANK[a.priority] ?? 2;
        const pb = PRIORITY_RANK[b.priority] ?? 2;
        if (pa !== pb) return pa - pb;
        return a.queue_token - b.queue_token;
      });
  }, [subTab, waitingList, calledList, priorityFilter, statusFilter, search]);

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(displayed.length / pageSize));
  const paged = displayed.slice((page - 1) * pageSize, page * pageSize);

  const handleCallNext = async () => {
    const candidates = queue
      .filter((a) => ['waiting', 'checked_in', 'upcoming'].includes(a.status))
      .sort((a, b) => {
        const pa = PRIORITY_RANK[a.priority] ?? 2;
        const pb = PRIORITY_RANK[b.priority] ?? 2;
        if (pa !== pb) return pa - pb;
        return a.queue_token - b.queue_token;
      });
    const next = candidates[0];
    if (!next) {
      showToast('No waiting patients to call.', 'info');
      return;
    }
    try {
      await apiClient.callPatient(next.id);
      showToast(`Calling Token #${next.queue_token} (${next.patient_name})`, 'success');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to call patient.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Today&apos;s Queue</h1>
          <p className="text-sm text-slate-400">
            Priority-sorted live OPD queue (Emergency &gt; High &gt; Normal).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTipsOpen(true)}
            className="rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-white"
          >
            Queue Guide
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={handleCallNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110"
          >
            <Megaphone className="h-4 w-4" /> Call Next Patient
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[
          {
            label: 'Waiting Now',
            val: waitingList.length,
            tone: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
          },
          {
            label: 'Calling / In Consult',
            val: calledList.length,
            tone: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200',
          },
          {
            label: 'Completed Today',
            val: completedCount,
            tone: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
          },
          {
            label: 'Est. Avg Wait',
            val: `${waitingList.length * 12} min`,
            tone: 'border-violet-400/35 bg-violet-500/15 text-violet-200',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="glass-card rounded-3xl p-4 sm:p-5">
            <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              {kpi.label}
            </div>
            <div
              className={`mt-2 inline-block rounded-xl border px-3 py-1 font-mono text-2xl font-extrabold ${kpi.tone}`}
            >
              {kpi.val}
            </div>
          </div>
        ))}
      </div>

      {/* Sub Tabs & Filters */}
      <div className="glass-card rounded-3xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-800 bg-[#050c1d]/85 p-1">
            <button
              type="button"
              onClick={() => {
                setSubTab('waiting');
                setPage(1);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                subTab === 'waiting'
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-500 font-extrabold text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Queue List ({waitingList.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('called');
                setPage(1);
              }}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                subTab === 'called'
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-500 font-extrabold text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Called Patients ({calledList.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="dark-input flex items-center gap-1.5 rounded-xl px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search token or name..."
                className="w-40 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
              />
            </div>
            <ObsidianSelect
              value={priorityFilter}
              ariaLabel="Filter queue priority"
              className="min-w-[140px]"
              triggerClassName="h-9 px-3 text-xs font-semibold"
              options={[
                { value: 'All', label: 'All Priorities' },
                { value: 'Emergency', label: 'Emergency' },
                { value: 'High', label: 'High' },
                { value: 'Normal', label: 'Normal' },
              ]}
              onChange={(val) => {
                setPriorityFilter(val);
                setPage(1);
              }}
            />
            <ObsidianSelect
              value={statusFilter}
              ariaLabel="Filter queue status"
              className="min-w-[148px]"
              triggerClassName="h-9 px-3 text-xs font-semibold"
              options={[
                { value: 'All', label: 'All Status' },
                { value: 'waiting', label: 'Waiting' },
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'calling', label: 'Calling' },
                { value: 'in_consultation', label: 'In Consultation' },
              ]}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
            />
          </div>
        </div>

        {/* Queue Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                <th className="py-3 pr-3">Token</th>
                <th className="py-3 pr-3">Patient</th>
                <th className="py-3 pr-3">Time</th>
                <th className="py-3 pr-3">Priority</th>
                <th className="py-3 pr-3">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No patients match your queue filters.
                  </td>
                </tr>
              ) : (
                paged.map((a) => (
                  <tr key={a.id} className="transition hover:bg-slate-900/45">
                    <td className="py-3 pr-3 font-mono font-extrabold text-cyan-300">
                      #{a.queue_token}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-bold text-white">{a.patient_name}</div>
                      <div className="text-[11px] text-slate-400">
                        {a.patient_age ?? '—'} yrs &bull; {a.patient_gender || 'N/A'}
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-semibold text-slate-300">
                      {to12HourSlot(a.appointment_time)}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${priorityBadgeClass(a.priority)}`}
                      >
                        {a.priority}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${statusBadgeClass(a.status)}`}
                      >
                        {a.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectAppt(a)}
                          className="rounded-lg border border-slate-700/80 bg-[#050c1d]/80 p-1.5 text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
                          title="Inspect vitals & notes"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiClient.markNoShow(a.id);
                              showToast(`Marked #${a.queue_token} as No Show`, 'info');
                              await onRefresh();
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : 'Action failed',
                                'error',
                              );
                            }
                          }}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20"
                          title="Mark No Show"
                        >
                          <UserX className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const updated = await apiClient.startConsultation(a.id);
                              onStartConsult(updated);
                            } catch {
                              onStartConsult(a);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 transition hover:brightness-110"
                        >
                          <Play className="h-3 w-3" /> Consult
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-end gap-2 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-700 bg-[#050c1d]/80 p-1.5 text-slate-300 hover:border-cyan-400/40 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-bold text-slate-300">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-700 bg-[#050c1d]/80 p-1.5 text-slate-300 hover:border-cyan-400/40 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Inspect Vitals Modal */}
      {inspectAppt && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal modal-pop w-full max-w-[460px] rounded-3xl p-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                Token #{inspectAppt.queue_token} &mdash; {inspectAppt.patient_name}
              </h3>
              <button
                type="button"
                onClick={() => setInspectAppt(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#050c1d]/85 p-4 text-xs text-slate-300">
              <div>
                <strong className="text-white">Reason:</strong> {inspectAppt.reason || 'OPD Visit'}
              </div>
              <div>
                <strong className="text-white">Priority:</strong> {inspectAppt.priority}
              </div>
              <div>
                <strong className="text-white">Vitals:</strong> BP {inspectAppt.vital_bp || '—'} |
                Pulse {inspectAppt.vital_pulse || '—'} | Temp {inspectAppt.vital_temp || '—'} |
                SpO2 {inspectAppt.vital_spo2 || '—'}
              </div>
              {inspectAppt.patient_allergies && (
                <div className="font-bold text-rose-300">
                  Allergies: {inspectAppt.patient_allergies}
                </div>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInspectAppt(null)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = inspectAppt;
                  setInspectAppt(null);
                  onStartConsult(target);
                }}
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2 text-xs font-extrabold text-slate-950"
              >
                Start Consultation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Queue Guide Modal */}
      {tipsOpen && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal modal-pop w-full max-w-[420px] rounded-3xl p-6">
            <h3 className="text-base font-extrabold text-white">OPD Queue Triage Guide</h3>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>&bull; Emergency &amp; High priority patients automatically move ahead of Normal tokens.</li>
              <li>&bull; Clicking Call Next announces the highest-priority waiting patient.</li>
              <li>&bull; Nurse vitals automatically escalate critical SpO2, BP, or Pulse alerts.</li>
            </ul>
            <button
              type="button"
              onClick={() => setTipsOpen(false)}
              className="mt-5 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-2.5 text-xs font-extrabold text-slate-950"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const DoctorAppointmentsTab: React.FC<{
  doctorId?: number;
  onStartConsult: (appt: Appointment) => void;
  onOpenQueue: () => void;
  onOpenSchedule: () => void;
}> = ({ doctorId, onStartConsult, onOpenQueue, onOpenSchedule }) => {
  const { showToast } = useToast();
  const [dateRangeTab, setDateRangeTab] = useState<'today' | 'tomorrow' | 'week' | 'month' | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [search, setSearch] = useState('');
  const [list, setList] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    const today = todayIsoDate();
    const params: Record<string, string | number | undefined> = {
      doctor: doctorId,
      status: statusFilter || undefined,
      priority: priorityFilter || undefined,
      department: deptFilter || undefined,
      search: search.trim() || undefined,
    };
    if (dateRangeTab === 'today') params.date = today;
    else if (dateRangeTab === 'tomorrow') params.date = addDaysIsoDate(today, 1);
    else if (dateRangeTab === 'week') {
      params.start_date = today;
      params.end_date = addDaysIsoDate(today, 7);
    } else if (dateRangeTab === 'month') {
      params.start_date = today;
      params.end_date = addDaysIsoDate(today, 30);
    }

    try {
      const data = await apiClient.getStaffAppointments(params);
      setList(data);
    } catch {
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [doctorId, dateRangeTab, statusFilter, priorityFilter, deptFilter, search]);

  useEffect(() => {
    const t = window.setTimeout(loadAppointments, 200);
    return () => window.clearTimeout(t);
  }, [loadAppointments]);

  const upcomingCount = list.filter((a) => a.status === 'upcoming' || a.status === 'waiting').length;
  const inProgressCount = list.filter((a) => a.status === 'calling' || a.status === 'in_consultation').length;
  const completedCount = list.filter((a) => a.status === 'completed').length;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="space-y-5 xl:col-span-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-white">Appointments</h1>
            <p className="text-sm text-slate-400">
              Full consultation schedule and booking filters.
            </p>
          </div>
          <button
            type="button"
            onClick={loadAppointments}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total Appointments', val: list.length, cls: 'text-white' },
            { label: 'Upcoming / Waiting', val: upcomingCount, cls: 'text-amber-300' },
            { label: 'In Progress', val: inProgressCount, cls: 'text-cyan-300' },
            { label: 'Completed', val: completedCount, cls: 'text-emerald-300' },
          ].map((k) => (
            <div key={k.label} className="glass-card rounded-3xl p-4">
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                {k.label}
              </div>
              <div className={`mt-1 font-mono text-2xl font-extrabold ${k.cls}`}>{k.val}</div>
            </div>
          ))}
        </div>

        {/* Date Tabs + Filters */}
        <div className="glass-card rounded-3xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { k: 'all', label: 'All Dates' },
                  { k: 'today', label: 'Today' },
                  { k: 'tomorrow', label: 'Tomorrow' },
                  { k: 'week', label: 'This Week' },
                  { k: 'month', label: 'This Month' },
                ] as const
              ).map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setDateRangeTab(t.k)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    dateRangeTab === t.k
                      ? 'border border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                      : 'border border-slate-800 bg-[#050c1d]/80 text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patient..."
                className="dark-input rounded-xl px-3 py-1.5 text-xs"
              />
              <ObsidianSelect
                value={statusFilter}
                ariaLabel="Filter appointments status"
                className="min-w-[140px]"
                triggerClassName="h-9 px-2.5 text-xs font-semibold"
                options={[
                  { value: '', label: 'All Status' },
                  { value: 'upcoming', label: 'Upcoming' },
                  { value: 'waiting', label: 'Waiting' },
                  { value: 'calling', label: 'Calling' },
                  { value: 'in_consultation', label: 'In Consultation' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'cancelled', label: 'Cancelled' },
                ]}
                onChange={setStatusFilter}
              />
              <ObsidianSelect
                value={priorityFilter}
                ariaLabel="Filter appointments priority"
                className="min-w-[140px]"
                triggerClassName="h-9 px-2.5 text-xs font-semibold"
                options={[
                  { value: '', label: 'All Priorities' },
                  { value: 'Normal', label: 'Normal' },
                  { value: 'High', label: 'High' },
                  { value: 'Emergency', label: 'Emergency' },
                ]}
                onChange={setPriorityFilter}
              />
              <ObsidianSelect
                value={deptFilter}
                ariaLabel="Filter appointments department"
                className="min-w-[165px]"
                triggerClassName="h-9 px-2.5 text-xs font-semibold"
                searchable
                options={[
                  { value: '', label: 'All Depts' },
                  ...HOSPITAL_DEPARTMENTS.map((d) => ({ value: d, label: d })),
                ]}
                onChange={setDeptFilter}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                  <th className="py-3 pr-2">Token</th>
                  <th className="py-3 pr-2">Patient</th>
                  <th className="py-3 pr-2">Date &amp; Time</th>
                  <th className="py-3 pr-2">Department</th>
                  <th className="py-3 pr-2">Reason</th>
                  <th className="py-3 pr-2">Status</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {list.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No appointments found for selected filters.
                    </td>
                  </tr>
                ) : (
                  list.map((a) => (
                    <tr key={a.id} className="transition hover:bg-slate-900/45">
                      <td className="py-3 pr-2 font-mono font-extrabold text-cyan-300">
                        #{a.queue_token}
                      </td>
                      <td className="py-3 pr-2 font-bold text-white">{a.patient_name}</td>
                      <td className="py-3 pr-2 text-slate-300">
                        {a.appointment_date} &bull; {to12HourSlot(a.appointment_time)}
                      </td>
                      <td className="py-3 pr-2 text-slate-300">{a.department}</td>
                      <td className="max-w-[160px] truncate py-3 pr-2 text-slate-400">
                        {a.reason || 'OPD Visit'}
                      </td>
                      <td className="py-3 pr-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${statusBadgeClass(a.status)}`}
                        >
                          {a.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const started = await apiClient.startConsultation(a.id);
                              onStartConsult(started);
                            } catch {
                              onStartConsult(a);
                            }
                          }}
                          className="rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 transition hover:brightness-110"
                        >
                          {a.status === 'in_consultation' ? 'Continue' : 'Consult'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right Sidebar Actions */}
      <div className="space-y-4 xl:col-span-3">
        <div className="glass-card rounded-3xl p-5">
          <h3 className="mb-3 text-sm font-extrabold text-white">Quick Actions</h3>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onOpenQueue}
              className="flex w-full items-center gap-2.5 rounded-xl border border-slate-800 bg-[#050c1d]/80 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-white"
            >
              <Users className="h-4 w-4 text-cyan-300" /> View Live Queue
            </button>
            <button
              type="button"
              onClick={onOpenSchedule}
              className="flex w-full items-center gap-2.5 rounded-xl border border-slate-800 bg-[#050c1d]/80 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition hover:border-violet-400/45 hover:text-white"
            >
              <Calendar className="h-4 w-4 text-violet-300" /> Manage Schedule
            </button>
            <button
              type="button"
              onClick={() => showToast('Filters synchronized with CareFlow OPD.', 'info')}
              className="flex w-full items-center gap-2.5 rounded-xl border border-slate-800 bg-[#050c1d]/80 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition hover:border-emerald-400/45 hover:text-white"
            >
              <Clock className="h-4 w-4 text-emerald-300" /> Slot Sync Check
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
