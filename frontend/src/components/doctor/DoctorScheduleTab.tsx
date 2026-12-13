import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Play,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import { DoctorScheduleData } from '../../types/careflow';
import { addDaysIsoDate, todayIsoDate } from '../../utils/dateTime';
import { DARK_TOOLTIP_STYLE } from '../common/ObsidianPortalPrimitives';
import { ObsidianDatePicker, ObsidianSelect } from '../common/ObsidianInputs';

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_FULL_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function getMonthCells(anchorDate: string) {
  const [y, m] = anchorDate.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1);
  // JS Sunday=0 -> Monday=0..Sunday=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells: Array<{ iso: string | null; day: number | null }> = [];
  for (let i = 0; i < startOffset; i += 1) {
    cells.push({ iso: null, day: null });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ iso, day: d });
  }
  return {
    label: firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    cells,
  };
}

function slotColors(type: string) {
  if (type === 'Appointment')
    return 'border-l-4 border-l-cyan-400 border-slate-800 bg-cyan-500/10';
  if (type === 'Break') return 'border-l-4 border-l-amber-400 border-slate-800 bg-amber-500/10';
  if (type === 'Unavailable')
    return 'border-l-4 border-l-rose-400 border-slate-800 bg-rose-500/10';
  if (type === 'Past Slot')
    return 'border-l-4 border-l-slate-700 border-slate-800/70 bg-slate-900/40 opacity-65';
  return 'border-l-4 border-l-emerald-400 border-slate-800 bg-emerald-500/10';
}

export const DoctorScheduleTab: React.FC<{
  doctorId?: number;
  onStartConsultById: (apptId: number) => void;
}> = ({ doctorId, onStartConsultById }) => {
  const { showToast } = useToast();
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [data, setData] = useState<DoctorScheduleData | null>(null);
  const [loading, setLoading] = useState(false);

  const [hoursModal, setHoursModal] = useState(false);
  const [breakModal, setBreakModal] = useState(false);
  const [unavailModal, setUnavailModal] = useState(false);
  const [availModal, setAvailModal] = useState(false);
  const [aiModal, setAiModal] = useState(false);

  // Working Hours form
  const [workingHoursDraft, setWorkingHoursDraft] = useState<
    Array<{
      day_of_week: number;
      day_name: string;
      is_available: boolean;
      start_time: string;
      end_time: string;
      slot_duration: number;
      buffer_time: number;
    }>
  >([]);

  // Break form
  const [breakTitle, setBreakTitle] = useState('Lunch Break');
  const [breakStart, setBreakStart] = useState('13:00');
  const [breakEnd, setBreakEnd] = useState('14:00');

  // Unavail form
  const [unavailDate, setUnavailDate] = useState(todayIsoDate());
  const [unavailStart, setUnavailStart] = useState('09:00');
  const [unavailEnd, setUnavailEnd] = useState('12:00');
  const [unavailReason, setUnavailReason] = useState('Conference / Rounds');
  const [fullDayUnavail, setFullDayUnavail] = useState(false);

  // Add Availability form
  const [availStart, setAvailStart] = useState('17:00');
  const [availEnd, setAvailEnd] = useState('19:00');
  const [availDuration, setAvailDuration] = useState('20');

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getDoctorSchedule({
        doctor_id: doctorId,
        date: selectedDate,
      });
      setData(res);
      if (res.working_hours?.length) {
        setWorkingHoursDraft(
          res.working_hours.map((wh) => ({
            day_of_week: wh.day_of_week,
            day_name: wh.day_name || DAY_FULL_NAMES[wh.day_of_week] || `Day ${wh.day_of_week}`,
            is_available: wh.is_available,
            start_time: wh.start_time.slice(0, 5),
            end_time: wh.end_time.slice(0, 5),
            slot_duration: wh.slot_duration || 20,
            buffer_time: wh.buffer_time || 5,
          })),
        );
      }
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [doctorId, selectedDate]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const monthData = useMemo(() => getMonthCells(selectedDate), [selectedDate]);

  const pieData = useMemo(() => {
    if (!data?.quick_stats) return [];
    const s = data.quick_stats;
    return [
      { name: 'Booked', value: s.booked_count, color: '#2563EB' },
      { name: 'Available', value: s.available_count, color: '#10B981' },
      { name: 'Break', value: s.break_count, color: '#F59E0B' },
      { name: 'Unavailable', value: s.unavailable_count, color: '#EF4444' },
    ].filter((d) => d.value > 0);
  }, [data]);

  const shiftMonth = (deltaMonths: number) => {
    const [y, m] = selectedDate.split('-').map(Number);
    const next = new Date(y, m - 1 + deltaMonths, 1);
    const iso = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`;
    setSelectedDate(iso);
  };

  const handleSaveWorkingHours = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.updateDoctorSchedule({
        doctor_id: doctorId,
        action: 'set_working_hours',
        working_hours: workingHoursDraft,
      });
      showToast('Working hours updated successfully.', 'success');
      setHoursModal(false);
      await loadSchedule();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update hours', 'error');
    }
  };

  const handleSaveBreak = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.updateDoctorSchedule({
        doctor_id: doctorId,
        action: 'add_break',
        date: selectedDate,
        title: breakTitle,
        start_time: breakStart,
        end_time: breakEnd,
      });
      showToast('Break added to schedule.', 'success');
      setBreakModal(false);
      await loadSchedule();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add break', 'error');
    }
  };

  const handleSaveUnavailable = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.updateDoctorSchedule({
        doctor_id: doctorId,
        action: 'mark_unavailable',
        date: unavailDate,
        start_time: fullDayUnavail ? '08:00' : unavailStart,
        end_time: fullDayUnavail ? '20:00' : unavailEnd,
        reason: unavailReason,
        full_day: fullDayUnavail,
      });
      showToast('Unavailability block recorded.', 'info');
      setUnavailModal(false);
      await loadSchedule();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to mark unavailable', 'error');
    }
  };

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.updateDoctorSchedule({
        doctor_id: doctorId,
        action: 'add_availability',
        date: selectedDate,
        start_time: availStart,
        end_time: availEnd,
        slot_duration: Number(availDuration) || 20,
      });
      showToast('Extra availability added.', 'success');
      setAvailModal(false);
      await loadSchedule();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add availability', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">Doctor Schedule &amp; Availability</h2>
          <p className="text-xs text-slate-400">
            {data?.selected_date_formatted || selectedDate} &bull;{' '}
            {data?.doctor?.name || 'Clinical Schedule'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setHoursModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-white"
          >
            <Settings className="h-3.5 w-3.5 text-cyan-300" /> Working Hours
          </button>
          <button
            type="button"
            onClick={() => setBreakModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
          >
            <Coffee className="h-3.5 w-3.5" /> Add Break
          </button>
          <button
            type="button"
            onClick={() => {
              setUnavailDate(selectedDate);
              setUnavailModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Mark Unavailable
          </button>
          <button
            type="button"
            onClick={() => setAvailModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" /> Add Availability
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Appointments on Date
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-cyan-300">
            {data?.summary.today_appointments ?? 0}
          </p>
        </div>
        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Available Hours
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-white">
            {data?.summary.available_hours || '0h'}
          </p>
          <p className="text-[11px] text-slate-400">{data?.summary.available_hours_subtitle}</p>
        </div>
        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Booked Slots
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-amber-300">
            {data?.summary.booked_slots ?? 0}
          </p>
        </div>
        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">Open Slots</p>
          <p className="token-glow mt-1 font-mono text-2xl font-extrabold">
            {data?.summary.available_slots ?? 0}
          </p>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Left: Interactive Calendar + Quick Stats Donut */}
        <div className="space-y-5">
          <div className="glass-card rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="rounded-lg border border-slate-700/80 bg-[#050c1d]/80 p-1.5 text-slate-300 hover:border-cyan-400/45 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <CalendarIcon className="h-4 w-4 text-cyan-300" />
                {monthData.label}
              </div>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="rounded-lg border border-slate-700/80 bg-[#050c1d]/80 p-1.5 text-slate-300 hover:border-cyan-400/45 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
              {DAYS_OF_WEEK.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
              {monthData.cells.map((c, idx) => {
                if (!c.iso || !c.day) return <div key={`empty-${idx}`} />;
                const ev = data?.calendar_events?.[c.iso];
                const isSelected = c.iso === selectedDate;
                return (
                  <button
                    key={c.iso}
                    type="button"
                    onClick={() => setSelectedDate(c.iso!)}
                    className={`flex flex-col items-center rounded-xl py-1.5 text-xs font-bold transition ${
                      isSelected
                        ? 'bg-gradient-to-b from-cyan-400 to-blue-500 font-extrabold text-slate-950 shadow-sm'
                        : 'text-slate-200 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span>{c.day}</span>
                    <span className="mt-0.5 flex gap-0.5">
                      {ev?.has_booked && <span className="h-1 w-1 rounded-full bg-amber-400" />}
                      {ev?.has_available && <span className="h-1 w-1 rounded-full bg-emerald-400" />}
                      {ev?.has_break && <span className="h-1 w-1 rounded-full bg-sky-300" />}
                      {ev?.has_unavailable && <span className="h-1 w-1 rounded-full bg-rose-400" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800 pt-3 text-[10px] font-semibold text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Open
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Booked
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-400" /> Unavailable
              </span>
              <button
                type="button"
                onClick={() => setSelectedDate(todayIsoDate())}
                className="ml-auto font-bold text-cyan-300 hover:underline"
              >
                Today
              </button>
            </div>
          </div>

          {/* Slot Utilization Donut */}
          <div className="glass-card rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">Slot Utilization</h3>
              <button
                type="button"
                onClick={() => setAiModal(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Sparkles className="h-3 w-3" /> AI Insights
              </button>
            </div>
            <div className="mt-2 h-44 w-full">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={42}
                      outerRadius={66}
                      paddingAngle={3}
                      stroke="rgba(5,10,22,0.8)"
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No slot distribution data for this date.
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold text-slate-300">
              <div className="rounded-xl border border-slate-800 bg-[#050c1d]/80 px-2.5 py-1.5">
                Booked:{' '}
                <span className="font-bold text-cyan-300">
                  {data?.quick_stats?.booked_pct ?? 0}%
                </span>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#050c1d]/80 px-2.5 py-1.5">
                Open:{' '}
                <span className="font-bold text-emerald-300">
                  {data?.quick_stats?.available_pct ?? 0}%
                </span>
              </div>
            </div>
          </div>

          {/* Weekly Recurring Hours */}
          <div className="glass-card rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">Weekly Working Hours</h3>
              <button
                type="button"
                onClick={() => setHoursModal(true)}
                className="text-xs font-bold text-cyan-300 hover:underline"
              >
                Edit
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              {(data?.working_hours || []).map((wh) => (
                <div
                  key={wh.day_of_week}
                  className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#050c1d]/80 px-3 py-1.5"
                >
                  <span className="font-bold text-white">{wh.day_name}</span>
                  <span
                    className={
                      wh.is_available ? 'font-semibold text-emerald-300' : 'text-slate-500'
                    }
                  >
                    {wh.is_available ? wh.formatted_time : 'Off Duty'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Timeline + Recent Changes */}
        <div className="space-y-5 xl:col-span-2">
          <div className="glass-card rounded-3xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-cyan-300" />
                <h3 className="text-sm font-extrabold text-white">
                  Daily Slot Timeline ({selectedDate})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDaysIsoDate(selectedDate, -1))}
                  className="rounded-lg border border-slate-700/80 bg-[#050c1d]/80 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-cyan-400/45 hover:text-white"
                >
                  Prev Day
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDaysIsoDate(selectedDate, 1))}
                  className="rounded-lg border border-slate-700/80 bg-[#050c1d]/80 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-cyan-400/45 hover:text-white"
                >
                  Next Day
                </button>
                <button
                  type="button"
                  onClick={loadSchedule}
                  className="rounded-lg border border-slate-700/80 bg-[#050c1d]/80 p-1.5 text-slate-300 hover:border-cyan-400/45 hover:text-white"
                  title="Refresh"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {(data?.timeline_slots || []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 bg-[#050c1d]/70 py-10 text-center text-xs text-slate-400">
                  No timeline slots configured for this day.
                </div>
              ) : (
                data!.timeline_slots.map((slot, idx) => (
                  <div
                    key={`${slot.start_time}-${idx}`}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 ${slotColors(slot.slot_type)}`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-white">
                          {slot.time_range}
                        </span>
                        <span className="rounded-full border border-slate-700 bg-[#050c1d]/85 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                          {slot.slot_type}
                        </span>
                        {slot.token_no && (
                          <span className="rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 px-2 py-0.5 font-mono text-[10px] font-extrabold text-slate-950">
                            {slot.token_no}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-300">
                        {slot.patient_name
                          ? `${slot.patient_name} (${slot.status?.replace('_', ' ') || 'scheduled'})`
                          : slot.reason ||
                            (slot.is_past ? 'Past slot window' : 'Open for patient booking')}
                      </p>
                    </div>
                    {slot.slot_type === 'Appointment' && slot.appointment_id && (
                      <button
                        type="button"
                        onClick={() => onStartConsultById(slot.appointment_id!)}
                        className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 transition hover:brightness-110"
                      >
                        <Play className="h-3 w-3" /> Consult
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Schedule Changes */}
          <div className="glass-card rounded-3xl p-5">
            <h3 className="mb-3 text-sm font-extrabold text-white">Recent Schedule Updates</h3>
            {(data?.recent_changes || []).length === 0 ? (
              <p className="text-xs text-slate-400">No schedule modifications recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {data!.recent_changes.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#050c1d]/80 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-white">{c.type}</span>
                      <span className="ml-2 text-slate-300">{c.details}</span>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">{c.date_time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Working Hours Modal */}
      {hoursModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveWorkingHours}
            className="glass-modal modal-pop max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Edit 7-Day Working Hours</h3>
              <button
                type="button"
                onClick={() => setHoursModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              {workingHoursDraft.map((row, idx) => (
                <div
                  key={row.day_of_week}
                  className="grid grid-cols-1 items-center gap-2 rounded-2xl border border-slate-800 bg-[#050c1d]/85 p-3 sm:grid-cols-5"
                >
                  <label className="flex items-center gap-2 font-bold text-white">
                    <input
                      type="checkbox"
                      checked={row.is_available}
                      onChange={(e) => {
                        const copy = [...workingHoursDraft];
                        copy[idx] = { ...copy[idx], is_available: e.target.checked };
                        setWorkingHoursDraft(copy);
                      }}
                      className="h-4 w-4 accent-cyan-400"
                    />
                    {row.day_name}
                  </label>
                  <input
                    type="time"
                    value={row.start_time}
                    disabled={!row.is_available}
                    onChange={(e) => {
                      const copy = [...workingHoursDraft];
                      copy[idx] = { ...copy[idx], start_time: e.target.value };
                      setWorkingHoursDraft(copy);
                    }}
                    className="dark-input rounded-lg px-2 py-1.5"
                  />
                  <input
                    type="time"
                    value={row.end_time}
                    disabled={!row.is_available}
                    onChange={(e) => {
                      const copy = [...workingHoursDraft];
                      copy[idx] = { ...copy[idx], end_time: e.target.value };
                      setWorkingHoursDraft(copy);
                    }}
                    className="dark-input rounded-lg px-2 py-1.5"
                  />
                  <ObsidianSelect
                    value={String(row.slot_duration)}
                    disabled={!row.is_available}
                    ariaLabel={`Slot duration for ${row.day_name || `day ${idx + 1}`}`}
                    className="min-w-[116px]"
                    triggerClassName="h-8 px-2.5 text-xs font-semibold"
                    options={[
                      { value: '15', label: '15 min slot' },
                      { value: '20', label: '20 min slot' },
                      { value: '30', label: '30 min slot' },
                    ]}
                    onChange={(val) => {
                      const copy = [...workingHoursDraft];
                      copy[idx] = { ...copy[idx], slot_duration: Number(val) };
                      setWorkingHoursDraft(copy);
                    }}
                  />
                  <ObsidianSelect
                    value={String(row.buffer_time)}
                    disabled={!row.is_available}
                    ariaLabel={`Buffer time for ${row.day_name || `day ${idx + 1}`}`}
                    className="min-w-[110px]"
                    triggerClassName="h-8 px-2.5 text-xs font-semibold"
                    options={[
                      { value: '0', label: '0m buffer' },
                      { value: '5', label: '5m buffer' },
                      { value: '10', label: '10m buffer' },
                    ]}
                    onChange={(val) => {
                      const copy = [...workingHoursDraft];
                      copy[idx] = { ...copy[idx], buffer_time: Number(val) };
                      setWorkingHoursDraft(copy);
                    }}
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-2.5 text-xs font-extrabold text-slate-950"
            >
              Save Weekly Working Hours
            </button>
          </form>
        </div>
      )}

      {/* Add Break Modal */}
      {breakModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveBreak}
            className="glass-modal modal-pop w-full max-w-md space-y-3 rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                Schedule Break ({selectedDate})
              </h3>
              <button
                type="button"
                onClick={() => setBreakModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              value={breakTitle}
              onChange={(e) => setBreakTitle(e.target.value)}
              placeholder="Break title (e.g., Lunch Break)"
              className="dark-input w-full rounded-xl px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={breakStart}
                onChange={(e) => setBreakStart(e.target.value)}
                className="dark-input rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="time"
                value={breakEnd}
                onChange={(e) => setBreakEnd(e.target.value)}
                className="dark-input rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              Add Break Block
            </button>
          </form>
        </div>
      )}

      {/* Mark Unavailable Modal */}
      {unavailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveUnavailable}
            className="glass-modal modal-pop w-full max-w-md space-y-3 rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Mark Unavailable</h3>
              <button
                type="button"
                onClick={() => setUnavailModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ObsidianDatePicker
              value={unavailDate}
              onChange={setUnavailDate}
              ariaLabel="Unavailable Leave Date"
              placeholder="Select leave date"
              triggerClassName="h-9 px-3 text-xs font-semibold"
            />
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={fullDayUnavail}
                onChange={(e) => setFullDayUnavail(e.target.checked)}
                className="h-4 w-4 accent-rose-400"
              />
              Full day leave / unavailable
            </label>
            {!fullDayUnavail && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="time"
                  value={unavailStart}
                  onChange={(e) => setUnavailStart(e.target.value)}
                  className="dark-input rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="time"
                  value={unavailEnd}
                  onChange={(e) => setUnavailEnd(e.target.value)}
                  className="dark-input rounded-xl px-3 py-2 text-xs"
                />
              </div>
            )}
            <input
              value={unavailReason}
              onChange={(e) => setUnavailReason(e.target.value)}
              placeholder="Reason"
              className="dark-input w-full rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-rose-500 py-2.5 text-xs font-extrabold text-white hover:bg-rose-400"
            >
              Confirm Unavailability
            </button>
          </form>
        </div>
      )}

      {/* Add Extra Availability Modal */}
      {availModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveAvailability}
            className="glass-modal modal-pop w-full max-w-md space-y-3 rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                Add Extra Availability ({selectedDate})
              </h3>
              <button
                type="button"
                onClick={() => setAvailModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={availStart}
                onChange={(e) => setAvailStart(e.target.value)}
                className="dark-input rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="time"
                value={availEnd}
                onChange={(e) => setAvailEnd(e.target.value)}
                className="dark-input rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <ObsidianSelect
              value={availDuration}
              ariaLabel="Slot duration per visit"
              triggerClassName="h-9 px-3 text-xs font-semibold"
              options={[
                { value: '15', label: '15 minute slots' },
                { value: '20', label: '20 minute slots' },
                { value: '30', label: '30 minute slots' },
              ]}
              onChange={setAvailDuration}
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-2.5 text-xs font-extrabold text-slate-950"
            >
              Add Extended Clinic Window
            </button>
          </form>
        </div>
      )}

      {/* AI Schedule Insights Modal */}
      {aiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-modal modal-pop w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-cyan-300" />
                <h3 className="text-base font-extrabold text-white">
                  Schedule Optimization Assistant
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAiModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs text-slate-300">
              <p className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-3 text-cyan-100">
                Current utilization for {selectedDate}:{' '}
                <strong>{data?.quick_stats?.booked_pct ?? 0}%</strong> booked across{' '}
                <strong>{data?.quick_stats?.total_slots ?? 0}</strong> generated slots.
              </p>
              <p>
                Recommendation: Keep a 5-minute buffer between consecutive consultations during peak
                morning hours (10:00 AM – 12:30 PM) to avoid cascading queue delays.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAiModal(false)}
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-2.5 text-xs font-extrabold text-slate-950"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
