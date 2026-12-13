import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Calendar,
  ClipboardList,
  Clock,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Megaphone,
  Pill,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Stethoscope,
  Users,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient } from '../../services/apiClient';
import { Appointment, Doctor, NotificationItem } from '../../types/careflow';
import { to12HourSlot, todayIsoDate } from '../../utils/dateTime';
import { KineticDiagArrow } from '../../utils/patientVisuals';
import {
  DARK_TOOLTIP_STYLE,
  ObsidianAmbientBg,
  ObsidianStaffSidebar,
} from '../../components/common/ObsidianPortalPrimitives';
import { FloatingAiWidget } from '../../components/common/FloatingAiWidget';
import { HelpSupportModal } from '../../components/common/CareFlowModals';
import {
  DoctorAppointmentsTab,
  DoctorTodayQueueTab,
} from '../../components/doctor/DoctorQueueAndAppointments';
import {
  DoctorMedicalRecordsTab,
  DoctorPatientsTab,
} from '../../components/doctor/DoctorPatientsAndRecords';
import { DoctorConsultationTab } from '../../components/doctor/DoctorConsultationTab';
import { DoctorScheduleTab } from '../../components/doctor/DoctorScheduleTab';
import {
  DoctorAnalyticsTab,
  DoctorPrescriptionsTab,
} from '../../components/doctor/DoctorAnalyticsAndExtras';

const NAV_ITEMS = [
  { id: 0, label: 'Dashboard', icon: LayoutDashboard },
  { id: 1, label: "Today's Queue", icon: ClipboardList },
  { id: 2, label: 'Appointments', icon: Calendar },
  { id: 3, label: 'Patients', icon: Users },
  { id: 4, label: 'Consultation', icon: Stethoscope },
  { id: 5, label: 'Medical Records', icon: FileText },
  { id: 6, label: 'Prescriptions', icon: Pill },
  { id: 7, label: 'Schedule', icon: Clock },
  { id: 8, label: 'Reports & Analytics', icon: BarChart3 },
  { id: 9, label: 'Notifications', icon: Bell },
  { id: 10, label: 'Settings', icon: Settings },
] as const;

export const DoctorDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { staff, logoutStaff } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [queue, setQueue] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedConsult, setSelectedConsult] = useState<Appointment | null>(null);
  const [topSearch, setTopSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [aiOpen, setAiOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Doctor settings toggles
  const [autoCallNext, setAutoCallNext] = useState(false);
  const [soundAlerts, setSoundAlerts] = useState(true);

  const matchedDoctor = useMemo(() => {
    if (!staff || !doctors.length) return undefined;
    const clean = (s: string) => s.toLowerCase().replace(/^dr\.?\s*/i, '').trim();
    const target = clean(staff.name);
    return (
      doctors.find((d) => clean(d.name) === target) ||
      doctors.find((d) => clean(d.name).includes(target) || target.includes(clean(d.name))) ||
      doctors.find((d) => d.department?.name?.toLowerCase() === staff.department.toLowerCase())
    );
  }, [doctors, staff]);

  const doctorId = matchedDoctor?.id;

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, docRes, notifRes] = await Promise.all([
        apiClient.getStaffQueue({ date: todayIsoDate() }).catch(() => []),
        apiClient.getDoctors().catch(() => []),
        apiClient.getNotifications('staff').catch(() => []),
      ]);
      setQueue(qRes);
      setDoctors(docRes);
      setNotifications(notifRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (staff) loadWorkspace();
  }, [staff, loadWorkspace]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications],
  );

  const metrics = useMemo(() => {
    const waiting = queue.filter((q) => ['waiting', 'checked_in', 'upcoming'].includes(q.status));
    const calling = queue.filter((q) => q.status === 'calling');
    const active = queue.filter((q) => q.status === 'in_consultation');
    const completed = queue.filter((q) => q.status === 'completed');
    const avgWait = queue.length
      ? Math.round(
          queue.reduce((acc, q) => acc + (q.estimated_wait_minutes || 0), 0) / queue.length,
        )
      : 0;
    return {
      total: queue.length,
      waiting: waiting.length,
      calling: calling.length,
      active: active.length,
      completed: completed.length,
      avgWait,
    };
  }, [queue]);

  const pieData = useMemo(
    () =>
      [
        { name: 'Waiting', value: metrics.waiting, color: '#F59E0B' },
        { name: 'Calling', value: metrics.calling, color: '#8B5CF6' },
        { name: 'In Consult', value: metrics.active, color: '#2563EB' },
        { name: 'Completed', value: metrics.completed, color: '#10B981' },
      ].filter((d) => d.value > 0),
    [metrics],
  );

  const priorityPatients = useMemo(
    () =>
      queue.filter(
        (q) =>
          (q.priority === 'Emergency' || q.priority === 'High') &&
          !['completed', 'cancelled', 'no_show'].includes(q.status),
      ),
    [queue],
  );

  const filteredPreview = useMemo(() => {
    const q = topSearch.trim().toLowerCase();
    const list = queue.filter((item) => !['completed', 'cancelled', 'no_show'].includes(item.status));
    if (!q) return list.slice(0, 6);
    return list
      .filter(
        (item) =>
          item.patient_name.toLowerCase().includes(q) ||
          String(item.queue_token).includes(q) ||
          (item.reason || '').toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [queue, topSearch]);

  if (!staff) {
    return <Navigate to="/staff/login" replace />;
  }

  const handleStartConsult = (appt: Appointment) => {
    setSelectedConsult(appt);
    setTab(4);
  };

  const handleStartConsultById = (apptId: number) => {
    const found = queue.find((q) => q.id === apptId);
    if (found) {
      handleStartConsult(found);
    } else {
      setTab(4);
    }
  };

  const handleToggleSelfAvailability = async () => {
    if (!doctorId) return;
    try {
      const res = await apiClient.toggleDoctorAvailability(doctorId);
      setDoctors((prev) =>
        prev.map((d) => (d.id === doctorId ? { ...d, is_available: res.is_available } : d)),
      );
      showToast(
        res.is_available ? 'Marked as Available for consultations' : 'Marked as Unavailable / Busy',
        'info',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update availability', 'error');
    }
  };

  const handleLogout = () => {
    logoutStaff();
    navigate('/staff/login');
  };

  return (
    <div className="careflow-staff-root careflow-obsidian-shell relative flex min-h-screen w-full overflow-x-clip text-slate-100">
      <ObsidianAmbientBg idPrefix="doc" />

      <ObsidianStaffSidebar
        uid="doc"
        brandTitle="CareFlow MD"
        brandSubtitle="Doctor Suite"
        workspaceLabel="Clinical Workspace"
        accent="cyan"
        navItems={NAV_ITEMS.map((item) =>
          item.id === 9 ? { ...item, badge: unreadCount } : item,
        )}
        activeTab={tab}
        onSelectTab={setTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        staffName={staff.name}
        staffDepartment={staff.department}
        onLogout={handleLogout}
      />

      {/* Main Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Obsidian Glass TopBar */}
        <header className="glass-header sticky top-0 z-30 flex h-16 items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1024) setSidebarCollapsed((c) => !c);
                else setSidebarOpen(true);
              }}
              aria-label="Toggle navigation menu"
              className="rounded-xl border border-slate-700/80 bg-[#050c1d]/80 p-2 text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={topSearch}
                onChange={(e) => setTopSearch(e.target.value)}
                placeholder="Search queue patient, token # or reason…"
                className="dark-input w-full rounded-xl py-2 pr-3 pl-9 text-xs font-medium"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {matchedDoctor && (
              <button
                type="button"
                onClick={handleToggleSelfAvailability}
                className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition sm:inline-flex ${
                  matchedDoctor.is_available
                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'border-rose-400/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    matchedDoctor.is_available ? 'dot-live bg-emerald-400' : 'bg-rose-400'
                  }`}
                />
                {matchedDoctor.is_available ? 'On Duty' : 'Off Duty'}
              </button>
            )}

            <button
              type="button"
              onClick={loadWorkspace}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-[#050c1d]/80 text-slate-300 transition hover:border-cyan-400/45 hover:text-white"
              title="Refresh Workspace"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setTab(9)}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-[#050c1d]/80 text-slate-300 transition hover:border-cyan-400/45 hover:text-white"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab(10)}
              className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-2.5 py-1.5 text-left transition hover:border-cyan-400/45"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 text-xs font-extrabold text-slate-950">
                {staff.name.charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-extrabold text-white">{staff.name}</div>
                <div className="text-[10px] font-semibold text-cyan-300">{staff.department}</div>
              </div>
            </button>
          </div>
        </header>

        {/* Body Content */}
        <main className="flex-1 p-4 pb-24 lg:p-6 lg:pb-10">
          <div key={tab} className="tab-enter">
            {tab === 0 && (
              <div className="space-y-5">
                {/* Welcome & Quick CTA Hero */}
                <div className="hero-empty flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-0.5 text-[11px] font-bold text-cyan-200">
                      <Sparkles className="h-3 w-3 text-cyan-300" /> AI-Assisted Clinical Workspace
                    </div>
                    <h1 className="mt-2 text-xl font-extrabold text-white sm:text-2xl">
                      Welcome back, {staff.name}
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {staff.department} &bull; {metrics.waiting + metrics.calling} patients awaiting
                      evaluation today.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setTab(1)}
                      className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110"
                    >
                      Open Full Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/20 px-4 py-2 text-xs font-extrabold text-indigo-100 transition hover:bg-indigo-500/30"
                    >
                      <Bot className="h-4 w-4 text-cyan-300" /> AI Co-Pilot
                    </button>
                  </div>
                </div>

                {/* 4 KPIs */}
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Today&apos;s Queue
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-cyan-300">
                      {metrics.total}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Waiting / Calling
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-amber-300">
                      {metrics.waiting + metrics.calling}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Completed
                    </p>
                    <p className="token-glow mt-1 font-mono text-2xl font-extrabold">
                      {metrics.completed}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Avg Est. Wait
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-white">
                      {metrics.avgWait} min
                    </p>
                  </div>
                </div>

                {/* Queue Preview + Composition Donut */}
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
                  <div className="glass-card rounded-3xl p-5 xl:col-span-2">
                    <div className="mb-3.5 flex items-center justify-between">
                      <h2 className="text-sm font-extrabold text-white">Live Consultation Queue</h2>
                      <button
                        type="button"
                        onClick={() => setTab(1)}
                        className="group inline-flex items-center gap-1 text-xs font-bold text-cyan-300 hover:underline"
                      >
                        <span>Manage Queue</span>
                        <KineticDiagArrow className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {filteredPreview.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-800 bg-[#050c1d]/70 py-10 text-center text-xs text-slate-400">
                        No active patients in queue right now.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-800/80">
                        {filteredPreview.map((a) => (
                          <div
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-2.5 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-9 w-12 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 font-mono text-xs font-extrabold text-cyan-200">
                                #{a.queue_token}
                              </span>
                              <div>
                                <div className="text-xs font-extrabold text-white">
                                  {a.patient_name}
                                  {a.priority !== 'Normal' && (
                                    <span className="ml-2 rounded-full border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                      {a.priority}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {to12HourSlot(a.appointment_time)} &bull;{' '}
                                  {a.reason || 'General consult'}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await apiClient.callPatient(a.id);
                                    showToast(`Called #${a.queue_token}`, 'info');
                                    await loadWorkspace();
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error ? err.message : 'Call failed',
                                      'error',
                                    );
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-violet-400/35 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-bold text-violet-200 transition hover:bg-violet-500/25"
                              >
                                <Megaphone className="h-3 w-3" /> Call
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const updated = await apiClient.startConsultation(a.id);
                                    handleStartConsult(updated);
                                  } catch {
                                    handleStartConsult(a);
                                  }
                                }}
                                className="rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 transition hover:brightness-110"
                              >
                                Consult
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right Column: Queue Donut + Priority Alerts */}
                  <div className="space-y-5">
                    <div className="glass-card rounded-3xl p-5">
                      <h2 className="text-sm font-extrabold text-white">Queue Composition</h2>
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
                                stroke="rgba(5,10,22,0.8)"
                              >
                                {pieData.map((d) => (
                                  <Cell key={d.name} fill={d.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                            </PieChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-slate-400">
                            Queue empty
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="glass-card rounded-3xl border border-rose-500/35 bg-rose-500/10 p-4">
                      <div className="mb-2 flex items-center gap-2 text-xs font-extrabold text-rose-200">
                        <Activity className="h-4 w-4 text-rose-300" /> Priority Escalations (
                        {priorityPatients.length})
                      </div>
                      {priorityPatients.length === 0 ? (
                        <p className="text-xs text-slate-400">No urgent triage alerts in queue.</p>
                      ) : (
                        <div className="space-y-2">
                          {priorityPatients.slice(0, 3).map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#050c1d]/85 px-3 py-2 text-xs"
                            >
                              <span className="font-bold text-white">
                                #{p.queue_token} &bull; {p.patient_name}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStartConsult(p)}
                                className="font-bold text-rose-300 hover:underline"
                              >
                                See Now
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 1 && (
              <DoctorTodayQueueTab
                doctorId={doctorId}
                queue={queue}
                onRefresh={loadWorkspace}
                onStartConsult={handleStartConsult}
              />
            )}

            {tab === 2 && (
              <DoctorAppointmentsTab
                doctorId={doctorId}
                onStartConsult={handleStartConsult}
                onOpenQueue={() => setTab(1)}
                onOpenSchedule={() => setTab(7)}
              />
            )}

            {tab === 3 && (
              <DoctorPatientsTab doctorId={doctorId} onStartConsultById={handleStartConsultById} />
            )}

            {tab === 4 && (
              <DoctorConsultationTab
                queue={queue}
                selectedAppointment={selectedConsult}
                onSelectAppointment={setSelectedConsult}
                onCompleted={loadWorkspace}
              />
            )}

            {tab === 5 && <DoctorMedicalRecordsTab doctorId={doctorId} />}

            {tab === 6 && <DoctorPrescriptionsTab queue={queue} onRefresh={loadWorkspace} />}

            {tab === 7 && (
              <DoctorScheduleTab doctorId={doctorId} onStartConsultById={handleStartConsultById} />
            )}

            {tab === 8 && <DoctorAnalyticsTab doctorId={doctorId} />}

            {tab === 9 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-extrabold text-white">Clinical Notifications</h2>
                    <p className="text-xs text-slate-400">
                      Vitals escalations, check-ins, and queue alerts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiClient.markAllStaffNotificationsRead();
                        await loadWorkspace();
                        showToast('All notifications marked read.', 'success');
                      } catch {
                        showToast('Unable to mark all read.', 'error');
                      }
                    }}
                    className="rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
                  >
                    Mark All Read
                  </button>
                </div>
                <div className="space-y-2.5">
                  {notifications.length === 0 ? (
                    <div className="glass-card rounded-3xl p-10 text-center text-xs text-slate-400">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`glass-card flex items-start justify-between gap-3 rounded-2xl p-4 ${
                          n.is_read ? '' : 'border-cyan-400/40 bg-cyan-500/10'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-extrabold text-white">{n.title}</p>
                          <p className="mt-1 text-xs text-slate-300">{n.message}</p>
                        </div>
                        {!n.is_read && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiClient.markNotificationRead(n.id, 'staff');
                              await loadWorkspace();
                            }}
                            className="shrink-0 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/25"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === 10 && (
              <div className="max-w-2xl space-y-5">
                <div>
                  <h2 className="text-xl font-extrabold text-white">
                    Doctor Profile &amp; Preferences
                  </h2>
                  <p className="text-xs text-slate-400">
                    Manage clinical notifications and consultation settings.
                  </p>
                </div>
                <div className="glass-card rounded-3xl p-5 sm:p-6">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-lg font-extrabold text-slate-950">
                      {staff.name.charAt(0)}
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-white">{staff.name}</div>
                      <div className="text-xs text-slate-400">
                        {staff.role} &bull; {staff.department} &bull; {staff.email}
                      </div>
                    </div>
                  </div>
                  <div className="mt-5 space-y-3.5 border-t border-slate-800 pt-4 text-xs">
                    <label className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-200">
                        Auto-call next waiting patient after completion
                      </span>
                      <input
                        type="checkbox"
                        checked={autoCallNext}
                        onChange={(e) => setAutoCallNext(e.target.checked)}
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-200">
                        Play audible emergency triage alerts
                      </span>
                      <input
                        type="checkbox"
                        checked={soundAlerts}
                        onChange={(e) => setSoundAlerts(e.target.checked)}
                        className="h-4 w-4 accent-cyan-400"
                      />
                    </label>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setHelpOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-white"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-cyan-300" /> IT &amp; Help Desk
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign Out
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Floating AI Button */}
      {!aiOpen && (
        <button
          type="button"
          onClick={() => setAiOpen(true)}
          className="fixed right-4 bottom-20 z-40 flex items-center gap-2 rounded-full border border-violet-300/40 px-4 py-3 text-xs font-extrabold text-white shadow-2xl transition hover:scale-105 lg:right-6 lg:bottom-6"
          style={{ background: 'linear-gradient(135deg, #6366f1, #3b82f6, #06b6d4)' }}
        >
          <Bot className="h-4 w-4" /> AI Care
        </button>
      )}

      {/* Mobile Bottom Quick Nav */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 flex justify-around border-t border-slate-800/90 bg-[#050b19]/95 px-1 py-1.5 backdrop-blur-xl lg:hidden">
        {[
          { id: 0, label: 'Home', icon: LayoutDashboard },
          { id: 1, label: 'Queue', icon: ClipboardList },
          { id: 4, label: 'Consult', icon: Stethoscope },
          { id: 7, label: 'Schedule', icon: Clock },
          { id: 8, label: 'Reports', icon: BarChart3 },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex min-w-[54px] flex-col items-center gap-0.5 rounded-xl border px-2 py-1 text-[10px] font-bold transition ${
                active
                  ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <FloatingAiWidget
        role="Doctor"
        variant="obsidian"
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        contextSummary={`Doctor: ${staff.name}, Dept: ${staff.department}, Active Queue: ${queue.length}`}
      />
      <HelpSupportModal variant="obsidian" open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
};
