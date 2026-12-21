import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient } from '../../services/apiClient';
import {
  Appointment,
  DoctorAvailabilityItem,
  RecordVitalsResponse,
} from '../../types/careflow';
import { to12HourSlot, todayIsoDate } from '../../utils/dateTime';
import { KineticDiagArrow } from '../../utils/patientVisuals';
import {
  ObsidianAmbientBg,
  ObsidianStaffSidebar,
} from '../../components/common/ObsidianPortalPrimitives';
import { ObsidianSelect } from '../../components/common/ObsidianInputs';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';

const NURSE_TABS = [
  { id: 0, label: 'Dashboard', icon: LayoutDashboard },
  { id: 1, label: 'Patients', icon: Users },
  { id: 2, label: 'Triage & Vitals', icon: HeartPulse },
  { id: 3, label: 'Shift & Availability', icon: Stethoscope },
] as const;

export const NurseDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { staff, logoutStaff } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [queue, setQueue] = useState<Appointment[]>([]);
  const [doctorAvail, setDoctorAvail] = useState<DoctorAvailabilityItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Vitals capture state
  const [selectedApptId, setSelectedApptId] = useState<number>(0);
  const [bp, setBp] = useState('120/80');
  const [pulse, setPulse] = useState('78');
  const [temp, setTemp] = useState('98.6');
  const [spo2, setSpo2] = useState('98');
  const [weight, setWeight] = useState('68');
  const [height, setHeight] = useState('170');
  const [autoEscalate, setAutoEscalate] = useState(true);
  const [savingVitals, setSavingVitals] = useState(false);
  const [lastVitalsResult, setLastVitalsResult] = useState<RecordVitalsResponse | null>(null);

  const loadNurseData = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, dRes] = await Promise.all([
        apiClient.getStaffQueue({ date: todayIsoDate() }).catch(() => []),
        apiClient.getDoctorAvailability().catch(() => []),
      ]);
      setQueue(qRes);
      setDoctorAvail(dRes);
      if (qRes.length && !selectedApptId) {
        setSelectedApptId(qRes[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedApptId]);

  useEffect(() => {
    if (staff) loadNurseData();
  }, [staff, loadNurseData]);

  const metrics = useMemo(() => {
    const vitalsDone = queue.filter((q) => Boolean(q.vital_bp || q.vital_pulse || q.vital_temp));
    const pendingTriage = queue.filter(
      (q) =>
        !['completed', 'cancelled', 'no_show'].includes(q.status) &&
        !q.vital_bp &&
        !q.vital_pulse,
    );
    const critical = queue.filter((q) => q.priority === 'Emergency' || q.priority === 'High');
    return {
      total: queue.length,
      vitalsDone: vitalsDone.length,
      pendingTriage: pendingTriage.length,
      critical: critical.length,
    };
  }, [queue]);

  if (!staff) {
    return <Navigate to="/staff/login" replace />;
  }

  const activeAppt = queue.find((q) => q.id === selectedApptId) || queue[0];

  const handleOpenPrepare = (appt: Appointment) => {
    setSelectedApptId(appt.id);
    setBp(appt.vital_bp || '120/80');
    setPulse(appt.vital_pulse || '78');
    setTemp(appt.vital_temp || '98.6');
    setSpo2(appt.vital_spo2 || '98');
    setWeight(appt.vital_weight || '');
    setHeight(appt.vital_height || '');
    setLastVitalsResult(null);
    setTab(2);
  };

  const handleSaveVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAppt) {
      showToast('Select a patient appointment first.', 'error');
      return;
    }
    setSavingVitals(true);
    try {
      const res = await apiClient.recordAppointmentVitals(activeAppt.id, {
        vital_bp: bp.trim(),
        vital_pulse: pulse.trim(),
        vital_temp: temp.trim(),
        vital_spo2: spo2.trim(),
        vital_weight: weight.trim(),
        vital_height: height.trim(),
        auto_escalate: autoEscalate,
      });
      setLastVitalsResult(res);
      showToast(
        res.priority_escalated
          ? `Vitals saved! Escalated priority: ${res.previous_priority} → ${res.appointment.priority}`
          : 'Patient vitals recorded cleanly.',
        res.triage_analysis.has_critical ? 'error' : 'success',
      );
      await loadNurseData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save vitals', 'error');
    } finally {
      setSavingVitals(false);
    }
  };

  return (
    <div className="careflow-staff-root careflow-obsidian-shell relative flex min-h-screen w-full overflow-x-clip text-[#0F2438] dark:text-slate-100">
      <ObsidianAmbientBg idPrefix="nur" />

      <ObsidianStaffSidebar
        uid="nur"
        brandTitle="CareFlow Nurse"
        brandSubtitle="Triage & Vitals"
        workspaceLabel="Nursing Station"
        accent="teal"
        navItems={NURSE_TABS.map((t) =>
          t.id === 2 && metrics.pendingTriage > 0 ? { ...t, badge: metrics.pendingTriage } : t,
        )}
        activeTab={tab}
        onSelectTab={setTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        staffName={staff.name}
        staffDepartment={staff.department}
        onLogout={() => {
          logoutStaff();
          navigate('/staff/login');
        }}
      />

      {/* Main Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="glass-header sticky top-0 z-30 flex h-16 items-center justify-between gap-2 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1024) setSidebarCollapsed((c) => !c);
                else setSidebarOpen(true);
              }}
              aria-label="Toggle navigation menu"
              className="rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] p-2 text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0D1621]/80 dark:text-slate-200 dark:hover:border-teal-400/50 dark:hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-sm font-extrabold text-[#0F2438] sm:text-base dark:text-white">
              Nurse Triage &amp; Vitals Care Center
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggleButton compact />

            <button
              type="button"
              onClick={loadNurseData}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0D1621]/80 dark:text-slate-300 dark:hover:border-teal-400/45 dark:hover:text-white"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                logoutStaff();
                navigate('/staff/login');
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-100 lg:hidden dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </header>

        {/* Mobile Tab Pills */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-[#D8E2E9] bg-white/90 px-4 py-2 backdrop-blur-md lg:hidden dark:border-slate-800/80 dark:bg-[#0B131C]/85">
          {NURSE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
                tab === t.id
                  ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200'
                  : 'border-[#CBD8E1] bg-[#EEF3F6] text-[#4E6478] dark:border-slate-800 dark:bg-[#0D1621]/80 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-4 pb-16 lg:p-6">
          <div key={tab} className="tab-enter">
            {tab === 0 && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                      Active Queue
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-[#0F766E] dark:text-teal-300">
                      {metrics.total}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                      Pending Triage
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-amber-700 dark:text-amber-300">
                      {metrics.pendingTriage}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                      Vitals Recorded
                    </p>
                    <p className="token-glow mt-1 font-mono text-2xl font-extrabold">
                      {metrics.vitalsDone}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                      Critical / High
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-rose-700 dark:text-rose-300">
                      {metrics.critical}
                    </p>
                  </div>
                </div>

                <div className="glass-card rounded-3xl p-5">
                  <div className="mb-3.5 flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                      Patients Awaiting Pre-Consult Triage
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab(2)}
                      className="group inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline dark:text-teal-300"
                    >
                      <span>Open Vitals Capture</span>
                      <KineticDiagArrow className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {queue.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#4E6478] dark:text-slate-400">
                      No active appointments in queue today.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#D8E2E9] dark:divide-slate-800/80">
                      {queue.slice(0, 8).map((a) => (
                        <div
                          key={a.id}
                          className="flex flex-wrap items-center justify-between gap-2.5 py-3"
                        >
                          <div>
                            <div className="text-xs font-extrabold text-[#0F2438] dark:text-white">
                              <span className="font-mono text-[#0F766E] dark:text-teal-300">
                                #{a.queue_token}
                              </span>{' '}
                              &bull; {a.patient_name}{' '}
                              <span className="ml-1.5 rounded-full border border-[#CBD8E1] bg-[#EEF3F6] px-2 py-0.5 text-[10px] font-semibold text-[#334E68] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                                {a.priority}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#4E6478] dark:text-slate-400">
                              {a.doctor_details?.name || 'Assigned Doctor'} &bull; {a.department}{' '}
                              &bull; {to12HourSlot(a.appointment_time)}
                              {a.vital_bp ? ` • BP ${a.vital_bp}` : ' • Vitals not recorded'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenPrepare(a)}
                            className="cta-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold text-white transition"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" /> Prepare / Vitals
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 1 && (
              <div className="glass-card rounded-3xl p-5">
                <h2 className="mb-4 text-base font-extrabold text-[#0F2438] dark:text-white">
                  All Today&apos;s OPD Patients
                </h2>
                <div className="space-y-2.5">
                  {queue.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0D1621]/80"
                    >
                      <div>
                        <div className="text-xs font-extrabold text-[#0F2438] dark:text-white">
                          <span className="font-mono text-[#0F766E] dark:text-teal-300">
                            #{a.queue_token}
                          </span>{' '}
                          &bull; {a.patient_name} ({a.patient_age ?? '—'}y /{' '}
                          {a.patient_gender || 'N/A'})
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#4E6478] dark:text-slate-400">
                          {a.department} &bull; {a.doctor_details?.name || 'Doctor'} &bull;{' '}
                          {a.reason || 'Routine consultation'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                            a.vital_bp
                              ? 'border-emerald-600/25 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200'
                          }`}
                        >
                          {a.vital_bp ? `Vitals OK (${a.vital_bp})` : 'Needs Vitals'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenPrepare(a)}
                          className="cta-primary rounded-lg px-3 py-1.5 text-xs font-extrabold text-white"
                        >
                          Record Vitals
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 2 && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <form
                  onSubmit={handleSaveVitals}
                  className="glass-card space-y-4 rounded-3xl p-5 lg:col-span-2"
                >
                  <div>
                    <h2 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                      Record Patient Vitals &amp; AI Triage Check
                    </h2>
                    <p className="text-xs text-[#4E6478] dark:text-slate-400">
                      Abnormal readings (e.g., low SpO₂, hypertensive crisis, high fever)
                      automatically flag alerts and can escalate priority.
                    </p>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold tracking-wider text-[#4E6478] uppercase dark:text-slate-400">
                      Select Queue Patient
                    </label>
                    <ObsidianSelect
                      className="mt-1"
                      ariaLabel="Select Queue Patient"
                      value={activeAppt ? String(activeAppt.id) : ''}
                      placeholder="No patients in today's queue"
                      options={
                        queue.length === 0
                          ? [{ value: '', label: "No patients in today's queue" }]
                          : queue.map((q) => ({
                              value: String(q.id),
                              label: `#${q.queue_token} • ${q.patient_name} (${q.priority})`,
                              sublabel: q.doctor_details?.name || q.department,
                            }))
                      }
                      onChange={(val) => {
                        const next = queue.find((q) => q.id === Number(val));
                        if (next) handleOpenPrepare(next);
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-[11px] font-bold text-[#4E6478] dark:text-slate-400">
                        Blood Pressure (mmHg)
                      </label>
                      <input
                        value={bp}
                        onChange={(e) => setBp(e.target.value)}
                        placeholder="120/80"
                        className="dark-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#4E6478] dark:text-slate-400">
                        Pulse (bpm)
                      </label>
                      <input
                        value={pulse}
                        onChange={(e) => setPulse(e.target.value)}
                        placeholder="78"
                        className="dark-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#4E6478] dark:text-slate-400">
                        Temp (°F)
                      </label>
                      <input
                        value={temp}
                        onChange={(e) => setTemp(e.target.value)}
                        placeholder="98.6"
                        className="dark-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#4E6478] dark:text-slate-400">
                        SpO₂ (%)
                      </label>
                      <input
                        value={spo2}
                        onChange={(e) => setSpo2(e.target.value)}
                        placeholder="98"
                        className="dark-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#4E6478] dark:text-slate-400">
                        Weight (kg)
                      </label>
                      <input
                        value={weight}
                        onChange={(e) => setWeight(e.target.value)}
                        placeholder="68"
                        className="dark-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#4E6478] dark:text-slate-400">
                        Height (cm)
                      </label>
                      <input
                        value={height}
                        onChange={(e) => setHeight(e.target.value)}
                        placeholder="170"
                        className="dark-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-bold text-[#334E68] dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={autoEscalate}
                      onChange={(e) => setAutoEscalate(e.target.checked)}
                      className="h-4 w-4 accent-[#0F766E] dark:accent-teal-400"
                    />
                    Auto-escalate appointment priority if critical vitals are detected
                  </label>

                  <button
                    type="submit"
                    disabled={savingVitals || !activeAppt}
                    className="cta-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold text-white transition disabled:opacity-60"
                  >
                    <Activity className="h-4 w-4" />
                    {savingVitals ? 'Recording & Analyzing…' : 'Save Vitals & Run Triage Check'}
                  </button>
                </form>

                <div className="space-y-4">
                  <div className="glass-card rounded-3xl p-5">
                    <h3 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                      Live Triage Evaluation
                    </h3>
                    {!lastVitalsResult ? (
                      <p className="mt-2 text-xs text-[#4E6478] dark:text-slate-400">
                        Submit vitals to view clinical threshold flags and automated queue
                        escalation.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2.5 text-xs">
                        <div
                          className={`flex items-center gap-2 rounded-xl border p-3 font-bold ${
                            lastVitalsResult.triage_analysis.has_critical
                              ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200'
                              : 'border-emerald-600/25 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200'
                          }`}
                        >
                          {lastVitalsResult.triage_analysis.has_critical ? (
                            <ShieldAlert className="h-4 w-4 shrink-0" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                          )}
                          Recommended Priority:{' '}
                          {lastVitalsResult.triage_analysis.recommended_priority}
                        </div>
                        {lastVitalsResult.priority_escalated && (
                          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 font-bold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            Escalated from {lastVitalsResult.previous_priority} to{' '}
                            {lastVitalsResult.appointment.priority}
                          </div>
                        )}
                        {(lastVitalsResult.triage_analysis.alerts || []).map((al, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-rose-800 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200"
                          >
                            {al}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === 3 && (
              <div className="glass-card rounded-3xl p-5">
                <h2 className="mb-3.5 text-base font-extrabold text-[#0F2438] dark:text-white">
                  Doctor Roster &amp; Shift Duty Status
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {doctorAvail.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0D1621]/80"
                    >
                      <div>
                        <div className="text-xs font-extrabold text-[#0F2438] dark:text-white">
                          {doc.name}
                        </div>
                        <div className="text-[11px] text-[#4E6478] dark:text-slate-400">
                          {doc.department_name} &bull; {doc.role}
                        </div>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          doc.is_available
                            ? 'border-emerald-600/25 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300'
                        }`}
                      >
                        {doc.is_available ? 'On Duty' : 'Unavailable'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
