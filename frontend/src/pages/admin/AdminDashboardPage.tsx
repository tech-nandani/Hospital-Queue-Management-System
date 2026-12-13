import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Eye,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { ObsidianAmbientBg } from '../../components/common/ObsidianPortalPrimitives';
import { KineticDiagArrow } from '../../utils/patientVisuals';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient, tokenStore } from '../../services/apiClient';
import { verificationService } from '../../services/verificationService';
import {
  AIMetricsResponse,
  Appointment,
  LocalStaffApplication,
  PublicQueueBoardResponse,
  StaffApplicationRecord,
} from '../../types/careflow';

const ADMIN_TABS = [
  { id: 0, label: 'Overview', icon: LayoutDashboard },
  { id: 1, label: 'Staff Approvals', icon: UserCheck },
  { id: 2, label: 'Queue Monitor', icon: Activity },
  { id: 3, label: 'Appointments', icon: Calendar },
  { id: 4, label: 'Reports & AI ML', icon: Cpu },
] as const;

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAdmin, logoutAdmin } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState(0);
  const [localApps, setLocalApps] = useState<LocalStaffApplication[]>([]);
  const [backendApps, setBackendApps] = useState<StaffApplicationRecord[]>([]);
  const [publicBoard, setPublicBoard] = useState<PublicQueueBoardResponse | null>(null);
  const [staffQueue, setStaffQueue] = useState<Appointment[]>([]);
  const [aiMetrics, setAiMetrics] = useState<AIMetricsResponse | null>(null);

  const [appFilter, setAppFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [queueFilter, setQueueFilter] = useState('All');
  const [inspectApp, setInspectApp] = useState<LocalStaffApplication | null>(null);
  const [loading, setLoading] = useState(false);
  const [retraining, setRetraining] = useState(false);

  const hasStaffToken = Boolean(tokenStore.getStaffAccess());

  const loadAdminConsole = useCallback(async () => {
    setLoading(true);
    try {
      setLocalApps(verificationService.getAllApplications());
      const [boardRes, metricsRes] = await Promise.all([
        apiClient.getPublicQueueBoard().catch(() => null),
        apiClient.getAiMetrics().catch(() => null),
      ]);
      setPublicBoard(boardRes);
      setAiMetrics(metricsRes);

      if (tokenStore.getStaffAccess()) {
        const [bApps, sq] = await Promise.all([
          apiClient.getStaffApplications('all').catch(() => []),
          apiClient.getStaffQueue().catch(() => []),
        ]);
        setBackendApps(bApps);
        setStaffQueue(sq);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadAdminConsole();
  }, [isAdmin, loadAdminConsole]);

  const filteredApps = useMemo(() => {
    if (appFilter === 'all') return localApps;
    return localApps.filter((a) => a.status === appFilter);
  }, [localApps, appFilter]);

  const pendingCount = useMemo(
    () => localApps.filter((a) => a.status === 'pending').length,
    [localApps],
  );

  const combinedQueue = useMemo(() => {
    const items = [
      ...(publicBoard?.now_serving || []),
      ...(publicBoard?.waiting_queue || []),
    ];
    if (queueFilter === 'All') return items;
    if (queueFilter === 'Emergency') return items.filter((i) => i.priority === 'Emergency');
    if (queueFilter === 'In Consultation')
      return items.filter((i) => i.status === 'in_consultation');
    if (queueFilter === 'Waiting')
      return items.filter((i) => i.status === 'waiting' || i.status === 'checked_in');
    return items;
  }, [publicBoard, queueFilter]);

  if (!isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleDecision = async (app: LocalStaffApplication, status: 'approved' | 'rejected') => {
    const updated = verificationService.updateStatus(app.id, status);
    setLocalApps(updated);

    const matchingBackend = backendApps.find(
      (b) => b.email.toLowerCase() === app.email.toLowerCase(),
    );
    if (matchingBackend && hasStaffToken) {
      await apiClient
        .decideStaffApplication(matchingBackend.id, status === 'approved' ? 'approve' : 'reject')
        .catch(() => {});
    }

    showToast(
      status === 'approved'
        ? `${app.name} approved — staff credentials are now active.`
        : `${app.name} application marked Rejected.`,
      status === 'approved' ? 'success' : 'info',
    );
    setInspectApp(null);
  };

  const handleRetrain = async () => {
    if (!hasStaffToken) {
      showToast(
        'Retraining writes updated model artifacts and requires an active Staff JWT session.',
        'info',
      );
      return;
    }
    setRetraining(true);
    try {
      const res = await apiClient.retrainAiModels();
      setAiMetrics(res.metrics);
      showToast(res.detail || 'ML models retrained successfully!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retrain failed', 'error');
    } finally {
      setRetraining(false);
    }
  };

  return (
    <div className="careflow-admin-root careflow-obsidian-shell relative min-h-screen text-slate-100">
      <ObsidianAmbientBg idPrefix="adm" />

      {/* Obsidian Command Header */}
      <header className="glass-header sticky top-0 z-30 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 lg:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.28)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold tracking-tight text-white">
                  CareFlow Admin Command Console
                </h1>
                <span className="hidden items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wider text-emerald-300 uppercase sm:inline-flex">
                  <span className="dot-live h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Live
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Verification, Hospital Queue Governance &amp; ML Telemetry
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAdminConsole}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-[#050c1d]/80 text-slate-300 transition hover:border-cyan-400/45 hover:text-white"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                logoutAdmin();
                navigate('/');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
            >
              <LogOut className="h-3.5 w-3.5" /> Exit Admin
            </button>
          </div>
        </div>

        {/* Navigation Pills */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-3 lg:px-6">
          {ADMIN_TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'nav-active text-white'
                    : 'border border-slate-800/80 bg-[#050c1d]/75 text-slate-300 hover:border-cyan-400/40 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
                {item.id === 1 && pendingCount > 0 && (
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-200 tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl p-4 lg:p-6">
        <div key={tab} className="tab-enter">
          {tab === 0 && (
            <div className="space-y-5">
              {/* 4 Admin KPIs */}
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                <div className="command-card rounded-3xl p-5">
                  <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Active Hospital Queue
                  </p>
                  <p className="glow-cyan mt-1.5 font-mono text-2xl font-extrabold text-cyan-300">
                    {publicBoard?.total_active ?? 0}
                  </p>
                </div>
                <div className="command-card rounded-3xl p-5">
                  <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Pending Verifications
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold text-amber-300">
                    {pendingCount}
                  </p>
                </div>
                <div className="command-card rounded-3xl p-5">
                  <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Verified Staff Accounts
                  </p>
                  <p className="glow-emerald mt-1.5 font-mono text-2xl font-extrabold text-emerald-300">
                    {localApps.filter((a) => a.status === 'approved').length}
                  </p>
                </div>
                <div className="command-card rounded-3xl p-5">
                  <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    AI Model Accuracy
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold text-indigo-300">
                    {aiMetrics
                      ? `${Math.round(aiMetrics.triage_classifier.validation_accuracy * 100)}%`
                      : '—'}
                  </p>
                </div>
              </div>

              {/* Recent Applications + Live Board */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="glass-card rounded-3xl p-5">
                  <div className="mb-3.5 flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-white">Staff Verification Queue</h2>
                    <button
                      type="button"
                      onClick={() => setTab(1)}
                      className="group inline-flex items-center gap-1 text-xs font-bold text-cyan-300 hover:underline"
                    >
                      <span>Review All</span>
                      <KineticDiagArrow className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    {localApps.slice(0, 5).map((app) => (
                      <div
                        key={app.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-[#050c1d]/80 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-extrabold text-white">{app.name}</div>
                          <div className="truncate text-[11px] text-slate-400">
                            {app.role} &bull; {app.department} &bull; {app.email}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                            app.status === 'approved'
                              ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                              : app.status === 'rejected'
                                ? 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                                : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {app.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-card rounded-3xl p-5">
                  <div className="mb-3.5 flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-white">Live OPD Token Snapshot</h2>
                    <button
                      type="button"
                      onClick={() => setTab(2)}
                      className="group inline-flex items-center gap-1 text-xs font-bold text-cyan-300 hover:underline"
                    >
                      <span>Open Monitor</span>
                      <KineticDiagArrow className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {combinedQueue.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      No active tokens in hospital queue right now.
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {combinedQueue.slice(0, 5).map((item, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-[#050c1d]/80 px-3.5 py-2.5"
                        >
                          <span className="truncate text-slate-200">
                            <strong className="font-mono text-cyan-300">
                              #{item.queue_token}
                            </strong>{' '}
                            &bull; {item.department} ({item.doctor_name})
                          </span>
                          <span className="shrink-0 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200 capitalize">
                            {item.status.replace('_', ' ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-white">
                    Staff Registration Approvals
                  </h2>
                  <p className="text-xs text-slate-400">
                    Inspect submitted credentials, medical licenses, and approve or reject accounts.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setAppFilter(f)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition ${
                        appFilter === f
                          ? 'border border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                          : 'border border-slate-800 bg-[#050c1d]/80 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {filteredApps.map((app) => (
                  <div key={app.id} className="glass-card glass-hover rounded-3xl p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold text-white">{app.name}</div>
                        <div className="text-xs font-semibold text-cyan-300">
                          {app.role} &bull; {app.department}
                        </div>
                        <div className="mt-1 truncate text-[11px] text-slate-400">
                          {app.email} &bull; {app.mobile}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          License:{' '}
                          <strong className="font-mono text-slate-200">
                            {app.medicalLicenseNumber || 'N/A'}
                          </strong>{' '}
                          &bull; {app.city}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                          app.status === 'approved'
                            ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                            : app.status === 'rejected'
                              ? 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                              : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectApp(app)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#050c1d]/85 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
                      >
                        <Eye className="h-3.5 w-3.5 text-cyan-300" /> Inspect Docs
                      </button>
                      {app.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleDecision(app, 'approved')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      {app.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleDecision(app, 'rejected')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/30"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 2 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-extrabold text-white">Hospital Queue Monitor</h2>
                <div className="flex flex-wrap gap-1.5">
                  {['All', 'Waiting', 'In Consultation', 'Emergency'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setQueueFilter(f)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        queueFilter === f
                          ? 'border border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                          : 'border border-slate-800 bg-[#050c1d]/80 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="glass-card rounded-3xl p-5">
                {combinedQueue.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-400">
                    No tokens match the selected queue filter.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-800/80">
                    {combinedQueue.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 py-3 text-xs">
                        <div className="min-w-0 text-slate-300">
                          <span className="mr-2 font-mono font-extrabold text-cyan-300">
                            #{item.queue_token}
                          </span>
                          <span className="font-bold text-white">{item.department}</span> &mdash;{' '}
                          {item.doctor_name}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="rounded-full border border-slate-700 bg-slate-900/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-200">
                            {item.priority}
                          </span>
                          <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200 capitalize">
                            {item.status.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 3 && (
            <div className="glass-card rounded-3xl p-5">
              <h2 className="mb-3.5 text-base font-extrabold text-white">
                Staff Queue &amp; Appointments Feed
              </h2>
              {staffQueue.length === 0 && combinedQueue.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No active hospital appointments today.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {(staffQueue.length > 0 ? staffQueue : []).map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#050c1d]/80 px-4 py-3"
                    >
                      <div className="text-slate-200">
                        <strong className="font-mono text-cyan-300">#{a.queue_token}</strong> &bull;{' '}
                        {a.patient_name} &mdash; {a.department}
                      </div>
                      <span className="font-bold text-cyan-300 capitalize">
                        {a.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                  {staffQueue.length === 0 &&
                    combinedQueue.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#050c1d]/80 px-4 py-3"
                      >
                        <div className="text-slate-200">
                          <strong className="font-mono text-cyan-300">#{item.queue_token}</strong>{' '}
                          &bull; {item.doctor_name} &mdash; {item.department}
                        </div>
                        <span className="font-bold text-cyan-300 capitalize">
                          {item.status.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {tab === 4 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-white">
                    AI ML Triage &amp; Wait-Time Telemetry
                  </h2>
                  <p className="text-xs text-slate-400">
                    Live scikit-learn model diagnostics from `/api/patient/ai/metrics/`.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRetrain}
                  disabled={retraining}
                  className="cta-primary cta-primary--indigo inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {retraining ? 'Retraining Models…' : 'Retrain ML Models'}
                </button>
              </div>

              {!aiMetrics ? (
                <div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-400">
                  AI ML metrics are currently unavailable.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <div className="glass-card rounded-3xl p-5">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                      <Cpu className="h-4 w-4 text-indigo-300" /> Triage Intent Classifier
                    </div>
                    <p className="mt-2 font-mono text-2xl font-extrabold text-indigo-300">
                      {(aiMetrics.triage_classifier.validation_accuracy * 100).toFixed(1)}% Accuracy
                    </p>
                    <div className="mt-3 space-y-1 text-xs text-slate-300">
                      <div>Algorithm: {aiMetrics.triage_classifier.algorithm}</div>
                      <div>Weighted F1: {aiMetrics.triage_classifier.validation_weighted_f1.toFixed(3)}</div>
                      <div>Training Samples: {aiMetrics.triage_classifier.total_samples}</div>
                      <div>Classes: {aiMetrics.triage_classifier.classes_count} departments</div>
                    </div>
                  </div>

                  <div className="glass-card rounded-3xl p-5">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                      <BarChart3 className="h-4 w-4 text-emerald-300" /> Wait-Time Regressor
                    </div>
                    <p className="glow-emerald mt-2 font-mono text-2xl font-extrabold text-emerald-300">
                      ±{aiMetrics.wait_time_regressor.validation_mae_minutes.toFixed(2)} min MAE
                    </p>
                    <div className="mt-3 space-y-1 text-xs text-slate-300">
                      <div>Algorithm: {aiMetrics.wait_time_regressor.algorithm}</div>
                      <div>R² Score: {aiMetrics.wait_time_regressor.validation_r2_score.toFixed(3)}</div>
                      <div>Samples: {aiMetrics.wait_time_regressor.training_samples}</div>
                    </div>
                  </div>

                  <div className="glass-card rounded-3xl p-5">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                      <ClipboardList className="h-4 w-4 text-amber-300" /> Patient Feedback Loop
                    </div>
                    <p className="mt-2 font-mono text-2xl font-extrabold text-amber-300">
                      {aiMetrics.live_feedback?.helpful_count ?? 0} Helpful Ratings
                    </p>
                    <div className="mt-3 space-y-1 text-xs text-slate-300">
                      <div>Total Logged: {aiMetrics.live_feedback?.total_feedback ?? 0}</div>
                      <div>Needs Improvement: {aiMetrics.live_feedback?.needs_improvement_count ?? 0}</div>
                      <div>Model Version: {aiMetrics.model_version}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Document Inspection Modal */}
      {inspectApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectApp(null);
          }}
        >
          <div className="glass-modal modal-pop w-full max-w-lg rounded-3xl p-6">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-5 w-5 text-cyan-300" />
                <h3 className="text-base font-extrabold text-white">
                  Credentials &mdash; {inspectApp.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectApp(null)}
                className="text-slate-400 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#050c1d]/85 p-4 text-xs text-slate-300">
              <div>
                <strong className="text-white">License Number:</strong>{' '}
                {inspectApp.medicalLicenseNumber || 'Not Provided'}
              </div>
              <div>
                <strong className="text-white">Degree Certificate:</strong>{' '}
                {inspectApp.degreeCertificate || 'Not Provided'}
              </div>
              <div>
                <strong className="text-white">Government Identity Proof:</strong>{' '}
                {inspectApp.identityProof || 'Not Provided'}
              </div>
              <div>
                <strong className="text-white">Medical Council / Staff Reg:</strong>{' '}
                {inspectApp.registrationCertificate || 'Not Provided'}
              </div>
              <div>
                <strong className="text-white">Hospital &amp; City:</strong>{' '}
                {inspectApp.hospitalName || 'CareFlow'} ({inspectApp.city || 'N/A'})
              </div>
            </div>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => handleDecision(inspectApp, 'approved')}
                className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
              >
                Approve Staff Account
              </button>
              <button
                type="button"
                onClick={() => handleDecision(inspectApp, 'rejected')}
                className="flex-1 rounded-xl border border-rose-500/40 bg-rose-500/20 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/30"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
