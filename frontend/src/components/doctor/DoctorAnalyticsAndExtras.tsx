import { useCallback, useEffect, useMemo, useState } from 'react';
import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  Download,
  FileText,
  Pill,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import {
  Appointment,
  DoctorAnalyticsData,
  PrescriptionItemInput,
} from '../../types/careflow';
import { getClinicalChartTokens } from '../common/ObsidianPortalPrimitives';
import { ObsidianSelect } from '../common/ObsidianInputs';

const RANGE_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'year', label: 'This Year' },
];

export const DoctorAnalyticsTab: React.FC<{ doctorId?: number }> = ({ doctorId }) => {
  const { showToast } = useToast();
  const { isDark } = useTheme();
  const chart = useMemo(() => getClinicalChartTokens(isDark), [isDark]);
  const [range, setRange] = useState('30d');
  const [data, setData] = useState<DoctorAnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getDoctorAnalytics({ doctor_id: doctorId, range });
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [doctorId, range]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleDownloadCsv = () => {
    if (!data?.detailed_reports?.length) {
      showToast('No daily rows to export.', 'info');
      return;
    }
    const headers = [
      'Date',
      'Total Patients',
      'Appointments',
      'Completed',
      'Cancelled',
      'No Show',
      'Avg Wait',
      'Avg Consult',
    ];
    const rows = data.detailed_reports.map((r) => [
      r.date_formatted,
      r.total_patients,
      r.appointments,
      r.completed,
      r.cancelled,
      r.no_show,
      r.avg_wait_time,
      r.avg_consultation_time,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `careflow_doctor_analytics_${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported analytics CSV.', 'success');
  };

  const cards = data
    ? [
        { title: 'Total Patients', item: data.summary_cards.total_patients },
        { title: 'Appointments', item: data.summary_cards.total_appointments },
        { title: 'Completed', item: data.summary_cards.completed_consultations },
        { title: 'Avg Wait Time', item: data.summary_cards.average_waiting_time },
        { title: 'No-Show / Cancelled', item: data.summary_cards.no_show_cancelled },
      ]
    : [];

  return (
    <div className="space-y-5">
      {/* Header & Range Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#0F2438] dark:text-white">
            Reports &amp; Clinical Analytics
          </h2>
          <p className="text-xs text-[#4E6478] dark:text-slate-400">
            {data?.range_label || 'Performance metrics'} &bull; {data?.start_date || ''} to{' '}
            {data?.end_date || ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                range === opt.id
                  ? 'border border-[#0F766E] bg-[#0F766E] text-white dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-100'
                  : 'border border-[#CBD8E1] bg-white text-[#4E6478] hover:text-[#0F2438] dark:border-slate-800 dark:bg-[#0D1621]/80 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#CBD8E1] bg-white px-3 py-1.5 text-xs font-bold text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0D1621]/80 dark:text-slate-200 dark:hover:border-teal-400/45 dark:hover:text-white"
          >
            <Download className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-300" /> Export
          </button>
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            className="cta-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold text-white"
          >
            <Sparkles className="h-3.5 w-3.5" /> AI Summary
          </button>
          <button
            type="button"
            onClick={loadAnalytics}
            className="rounded-xl border border-[#CBD8E1] bg-white p-2 text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0D1621]/80 dark:text-slate-300 dark:hover:border-teal-400/45 dark:hover:text-white"
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 5 KPI Growth Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((c) => {
          const fav = c.item.is_favorable;
          return (
            <div key={c.title} className="glass-card rounded-3xl p-4">
              <p className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                {c.title}
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-[#0F2438] dark:text-white">
                {c.item.value}
              </p>
              <div className="mt-1.5 flex items-center gap-1 text-[11px] font-bold">
                {c.item.growth_direction === 'down' ? (
                  <ArrowDownRight
                    className={`h-3.5 w-3.5 ${fav ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}
                  />
                ) : (
                  <ArrowUpRight
                    className={`h-3.5 w-3.5 ${fav ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}
                  />
                )}
                <span className={fav ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}>
                  {c.item.growth_formatted}
                </span>
                <span className="font-normal text-[#4E6478] dark:text-slate-400">
                  {c.item.comparison}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Patients Over Time */}
        <div className="glass-card rounded-3xl p-5">
          <h3 className="mb-3 text-sm font-extrabold text-[#0F2438] dark:text-white">
            Patients Over Time
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.charts.patients_over_time || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis dataKey="label" tick={chart.axisTick} />
                <YAxis tick={chart.axisTick} />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total"
                  stroke={chart.primary}
                  fill={chart.primary}
                  fillOpacity={0.22}
                />
                <Area
                  type="monotone"
                  dataKey="new_patients"
                  name="New"
                  stroke={chart.emerald}
                  fill={chart.emerald}
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Waiting Time Trend */}
        <div className="glass-card rounded-3xl p-5">
          <h3 className="mb-3 text-sm font-extrabold text-[#0F2438] dark:text-white">
            Average Wait Time Trend (min)
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.charts.waiting_time_trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis dataKey="label" tick={chart.axisTick} />
                <YAxis tick={chart.axisTick} />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="wait_minutes"
                  name="Wait (min)"
                  stroke={chart.amber}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: chart.amber }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Peak Hours */}
        <div className="glass-card rounded-3xl p-5">
          <h3 className="mb-3 text-sm font-extrabold text-[#0F2438] dark:text-white">
            Peak Clinic Hours
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.charts.peak_hours || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.gridStroke} />
                <XAxis dataKey="label" tick={chart.axisTick} />
                <YAxis tick={chart.axisTick} />
                <Tooltip contentStyle={chart.tooltipStyle} />
                <Bar dataKey="count" name="Visits" fill={chart.primary} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Appointment Overview Pie */}
        <div className="glass-card rounded-3xl p-5">
          <h3 className="mb-3 text-sm font-extrabold text-[#0F2438] dark:text-white">
            Appointment Distribution ({data?.charts.appointment_overview_total ?? 0})
          </h3>
          <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.charts.appointment_overview || []}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={44}
                    outerRadius={70}
                    stroke={chart.pieStroke}
                  >
                    {(data?.charts.appointment_overview || []).map((entry, idx) => (
                      <Cell key={idx} fill={entry.color || chart.primary} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={chart.tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 text-xs">
              {(data?.charts.appointment_overview || []).map((o) => (
                <div
                  key={o.label}
                  className="flex items-center justify-between rounded-xl border border-[#D8E2E9] bg-[#F7FAFC] px-3 py-1.5 dark:border-slate-800 dark:bg-[#0D1621]/80"
                >
                  <span className="flex items-center gap-2 font-semibold text-[#334E68] dark:text-slate-300">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: o.color || chart.primary }}
                    />
                    {o.label}
                  </span>
                  <span className="font-mono font-bold text-[#0F2438] dark:text-white">
                    {o.count} ({o.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Insights & Detailed Daily Table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="glass-card rounded-3xl p-5">
          <h3 className="mb-3 text-sm font-extrabold text-[#0F2438] dark:text-white">
            Recent Insights
          </h3>
          <div className="space-y-2 text-xs">
            {(data?.recent_insights || []).length === 0 ? (
              <p className="text-[#4E6478] dark:text-slate-400">
                Insights appear as clinic volume grows.
              </p>
            ) : (
              data!.recent_insights.map((ins, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3 dark:border-slate-800 dark:bg-[#0D1621]/80"
                >
                  <p className="font-bold text-[#0F2438] dark:text-white">{ins.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#4E6478] dark:text-slate-400">
                    {ins.time_ago}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card overflow-x-auto rounded-3xl p-5 lg:col-span-2">
          <h3 className="mb-3 text-sm font-extrabold text-[#0F2438] dark:text-white">
            Detailed Daily Report
          </h3>
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#D8E2E9] text-[11px] font-extrabold tracking-wider text-[#4E6478] uppercase dark:border-slate-800 dark:text-slate-400">
                <th className="py-2">Date</th>
                <th className="py-2">Patients</th>
                <th className="py-2">Appts</th>
                <th className="py-2">Completed</th>
                <th className="py-2">No Show</th>
                <th className="py-2">Avg Wait</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8E2E9] text-[#334E68] dark:divide-slate-800/80 dark:text-slate-300">
              {(data?.detailed_reports || []).slice(0, 10).map((row) => (
                <tr key={row.date} className="hover:bg-[#F7FAFC] dark:hover:bg-slate-900/45">
                  <td className="py-2.5 font-bold text-[#0F2438] dark:text-white">
                    {row.date_formatted}
                  </td>
                  <td className="py-2.5">{row.total_patients}</td>
                  <td className="py-2.5">{row.appointments}</td>
                  <td className="py-2.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    {row.completed}
                  </td>
                  <td className="py-2.5 text-rose-600 dark:text-rose-300">{row.no_show}</td>
                  <td className="py-2.5">{row.avg_wait_time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Export Modal */}
      {exportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75">
          <div className="glass-modal modal-pop w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                Export Report
              </h3>
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                className="text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-[#334E68] dark:text-slate-300">
              Download the structured clinical performance table as CSV or print directly.
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="cta-primary flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold text-white"
              >
                <Download className="h-3.5 w-3.5" /> Download CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] py-2.5 text-xs font-bold text-[#0F2438] hover:border-[#0F766E]/45 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:border-teal-400/45 dark:hover:text-white"
              >
                <Printer className="h-3.5 w-3.5" /> Print Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Analytics AI Modal */}
      {aiOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75">
          <div className="glass-modal modal-pop w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-[#0F766E] dark:text-teal-300" />
                <h3 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                  AI Practice Insights
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAiOpen(false)}
                className="text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs text-[#334E68] dark:text-slate-300">
              <p className="rounded-2xl border border-[#0F766E]/25 bg-[#0F766E]/10 p-3 text-[#0F2438] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-100">
                Completed Consultations:{' '}
                <strong>{data?.summary_cards.completed_consultations.value || '0'}</strong> (
                {data?.summary_cards.completed_consultations.growth_formatted || '0%'})
              </p>
              <p className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3 dark:border-slate-800 dark:bg-[#0D1621]/85">
                Average Patient Wait Time:{' '}
                <strong className="text-[#0F2438] dark:text-white">
                  {data?.summary_cards.average_waiting_time.value || '—'}
                </strong>
                . Peak throughput generally occurs between 10 AM and 12 PM; pre-triaging
                Emergency/High priority patients first helps stabilize queue wait predictions.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const DoctorPrescriptionsTab: React.FC<{
  queue: Appointment[];
  onRefresh: () => Promise<void>;
}> = ({ queue, onRefresh }) => {
  const { showToast } = useToast();
  const [selectedId, setSelectedId] = useState<number>(queue[0]?.id || 0);
  const [diagnosis, setDiagnosis] = useState('');
  const [advice, setAdvice] = useState('Hydration, rest, and complete full course.');
  const [items, setItems] = useState<PrescriptionItemInput[]>([
    {
      name: 'Paracetamol 650mg',
      dosage: '1 tablet',
      frequency: 'TDS after food',
      duration: '3 days',
      instructions: 'For fever',
    },
  ]);
  const [issuedList, setIssuedList] = useState<Array<{ patient: string; summary: string; date: string }>>([]);
  const [sending, setSending] = useState(false);

  const selectedAppt = queue.find((q) => q.id === selectedId) || queue[0];

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppt) {
      showToast('Select a patient visit from the queue first.', 'error');
      return;
    }
    const validItems = items.filter((i) => i.name.trim());
    if (validItems.length === 0) {
      showToast('Add at least one medicine.', 'error');
      return;
    }
    setSending(true);
    try {
      const rxText = validItems
        .map((m) => `${m.name} • ${m.dosage} • ${m.frequency} • ${m.duration}`)
        .join('; ');
      await apiClient.completeConsultation(selectedAppt.id, {
        diagnosis: diagnosis || selectedAppt.diagnosis || 'Outpatient Prescription',
        prescription: rxText,
        prescription_items: validItems,
        treatment_advice: advice,
      });
      setIssuedList((prev) => [
        {
          patient: selectedAppt.patient_name,
          summary: rxText,
          date: new Date().toLocaleTimeString(),
        },
        ...prev,
      ]);
      showToast(`Prescription issued for ${selectedAppt.patient_name}.`, 'success');
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to issue prescription', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-[#0F2438] dark:text-white">
          e-Prescription Studio
        </h2>
        <p className="text-xs text-[#4E6478] dark:text-slate-400">
          Issue structured digital prescriptions linked directly to patient visits.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <form
          onSubmit={handleIssue}
          className="glass-card space-y-4 rounded-3xl p-5 lg:col-span-2"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                Patient Visit
              </label>
              <ObsidianSelect
                className="mt-1"
                ariaLabel="Select Patient Visit"
                value={selectedAppt ? String(selectedAppt.id) : ''}
                placeholder="No active queue patients"
                options={
                  queue.length === 0
                    ? [{ value: '', label: 'No active queue patients' }]
                    : queue.map((q) => ({
                        value: String(q.id),
                        label: `#${q.queue_token} • ${q.patient_name}`,
                        sublabel: q.status.replace('_', ' '),
                      }))
                }
                onChange={(val) => setSelectedId(Number(val))}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                Diagnosis
              </label>
              <input
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Primary clinical diagnosis"
                className="dark-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F2438] dark:text-white">
                <Pill className="h-4 w-4 text-emerald-700 dark:text-emerald-300" /> Medications
              </span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { name: '', dosage: '1 tab', frequency: 'OD', duration: '5 days', instructions: '' },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/25 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
              >
                <Plus className="h-3 w-3" /> Add Row
              </button>
            </div>
            {items.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3 sm:grid-cols-12 dark:border-slate-800 dark:bg-[#0D1621]/80"
              >
                <input
                  value={row.name}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = { ...copy[idx], name: e.target.value };
                    setItems(copy);
                  }}
                  placeholder="Medicine name"
                  className="dark-input rounded-lg px-2.5 py-1.5 text-xs sm:col-span-4"
                />
                <input
                  value={row.dosage}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = { ...copy[idx], dosage: e.target.value };
                    setItems(copy);
                  }}
                  placeholder="Dosage"
                  className="dark-input rounded-lg px-2.5 py-1.5 text-xs sm:col-span-2"
                />
                <input
                  value={row.frequency}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = { ...copy[idx], frequency: e.target.value };
                    setItems(copy);
                  }}
                  placeholder="Frequency"
                  className="dark-input rounded-lg px-2.5 py-1.5 text-xs sm:col-span-3"
                />
                <input
                  value={row.duration}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = { ...copy[idx], duration: e.target.value };
                    setItems(copy);
                  }}
                  placeholder="Duration"
                  className="dark-input rounded-lg px-2.5 py-1.5 text-xs sm:col-span-2"
                />
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="flex items-center justify-center rounded-lg border border-rose-300 bg-rose-50 py-1.5 text-rose-700 hover:bg-rose-100 sm:col-span-1 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div>
            <label className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
              Patient Instructions
            </label>
            <textarea
              rows={2}
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              className="dark-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={sending}
              className="cta-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white transition disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" /> {sending ? 'Issuing…' : 'Issue e-Prescription'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD8E1] bg-white px-4 py-2.5 text-xs font-bold text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0D1621]/80 dark:text-slate-200 dark:hover:border-teal-400/45 dark:hover:text-white"
            >
              <Printer className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-300" /> Print Rx Preview
            </button>
          </div>
        </form>

        <div className="glass-card rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#0F766E] dark:text-teal-300" />
            <h3 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
              Session Issued History
            </h3>
          </div>
          {issuedList.length === 0 ? (
            <p className="text-xs text-[#4E6478] dark:text-slate-400">
              No prescriptions issued in this session yet.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {issuedList.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3 dark:border-slate-800 dark:bg-[#0D1621]/80"
                >
                  <div className="flex items-center justify-between font-bold text-[#0F2438] dark:text-white">
                    <span>{item.patient}</span>
                    <span className="text-[10px] text-[#4E6478] dark:text-slate-400">
                      {item.date}
                    </span>
                  </div>
                  <p className="mt-1 text-[#334E68] dark:text-slate-300">{item.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
