import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Stethoscope,
  Ticket,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiClient } from '../../services/apiClient';
import {
  Appointment,
  BOOKING_TIME_SLOTS,
  Doctor,
  NotificationItem,
  ReceptionistDashboardData,
} from '../../types/careflow';
import { getDefaultSlotForDate, isSlotInPast, to12HourSlot, todayIsoDate } from '../../utils/dateTime';
import { CareFlowQrCode, derivePatientCode } from '../../utils/patientVisuals';
import {
  ObsidianAmbientBg,
  ObsidianStaffSidebar,
} from '../../components/common/ObsidianPortalPrimitives';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';
import { useTheme } from '../../context/ThemeContext';
import { FloatingAiWidget } from '../../components/common/FloatingAiWidget';
import { HelpSupportModal } from '../../components/common/CareFlowModals';
import { ObsidianDatePicker, ObsidianSelect } from '../../components/common/ObsidianInputs';

const NAV_ITEMS = [
  { id: 0, label: 'Dashboard', icon: LayoutDashboard },
  { id: 1, label: 'Patient Registration', icon: UserPlus },
  { id: 2, label: 'Appointments', icon: Calendar },
  { id: 3, label: 'Queue & Token', icon: Ticket },
  { id: 4, label: 'Patient Directory', icon: Users },
  { id: 5, label: 'Doctors & Departments', icon: Stethoscope },
  { id: 6, label: 'Notifications', icon: Bell },
  { id: 7, label: 'Settings', icon: Settings },
  { id: 8, label: 'My Profile', icon: UserCheck },
] as const;

export const ReceptionistDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { staff, logoutStaff } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dashboard, setDashboard] = useState<ReceptionistDashboardData | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [knownPatients, setKnownPatients] = useState<
    Array<{ id: number; name: string; mobile: string; email?: string; gender?: string }>
  >([]);
  const [loading, setLoading] = useState(false);

  const [deptFilter, setDeptFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState('');

  // Quick Modals & Token Slip
  const [modalMode, setModalMode] = useState<'none' | 'register' | 'book' | 'token' | 'checkin'>('none');
  const [tokenSlip, setTokenSlip] = useState<Appointment | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Settings prefs
  const [autoPrintSlip, setAutoPrintSlip] = useState(true);
  const [chimeEnabled, setChimeEnabled] = useState(true);

  // Register Patient state
  const [regName, setRegName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regGender, setRegGender] = useState('Male');
  const [regAge, setRegAge] = useState('');
  const [regBlood, setRegBlood] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regAllergies, setRegAllergies] = useState('');

  // Walk-In Token state
  const [walkName, setWalkName] = useState('');
  const [walkMobile, setWalkMobile] = useState('');
  const [walkAge, setWalkAge] = useState('');
  const [walkGender, setWalkGender] = useState('Male');
  const [walkDoctorId, setWalkDoctorId] = useState<number>(0);
  const [walkPriority, setWalkPriority] = useState<'Normal' | 'High' | 'Emergency'>('Normal');
  const [walkReason, setWalkReason] = useState('');

  // Staff Book Appointment state
  const [bookPatientId, setBookPatientId] = useState<number>(0);
  const [bookDoctorId, setBookDoctorId] = useState<number>(0);
  const [bookDate, setBookDate] = useState(todayIsoDate());
  const [bookSlot, setBookSlot] = useState(() => getDefaultSlotForDate(todayIsoDate()));
  const [bookPriority, setBookPriority] = useState<'Normal' | 'High' | 'Emergency'>('Normal');
  const [bookReason, setBookReason] = useState('');
  const [occupiedSlots, setOccupiedSlots] = useState<string[]>([]);

  const loadFrontDesk = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, apptRes, docRes, notifRes, patRes] = await Promise.all([
        apiClient
          .getReceptionistDashboard({
            date: todayIsoDate(),
            department: deptFilter || undefined,
            search: searchQuery.trim() || undefined,
          })
          .catch(() => null),
        apiClient
          .getStaffAppointments({
            status: apptStatusFilter || undefined,
            search: searchQuery.trim() || undefined,
          })
          .catch(() => []),
        apiClient.getDoctors().catch(() => []),
        apiClient.getNotifications('staff').catch(() => []),
        apiClient.getDoctorPatients({ page_size: 100 }).catch(() => null),
      ]);

      setDashboard(dashRes);
      setAppointments(apptRes);
      setDoctors(docRes);
      setNotifications(notifRes);

      if (docRes.length) {
        setWalkDoctorId((prev) => prev || docRes[0].id);
        setBookDoctorId((prev) => prev || docRes[0].id);
      }

      // Build patient directory cleanly from DoctorPatients + active appointments
      const map = new Map<
        number,
        { id: number; name: string; mobile: string; email?: string; gender?: string }
      >();
      if (patRes?.patients?.length) {
        for (const p of patRes.patients) {
          map.set(p.user_id || p.id, {
            id: p.user_id || p.id,
            name: p.name,
            mobile: p.mobile,
            email: p.email,
            gender: p.gender,
          });
        }
      }
      for (const a of apptRes) {
        if (a.patient && !map.has(a.patient)) {
          map.set(a.patient, {
            id: a.patient,
            name: a.patient_name,
            mobile: a.patient_mobile,
            email: a.patient_email,
            gender: a.patient_gender,
          });
        }
      }
      const list = Array.from(map.values());
      setKnownPatients(list);
      if (list.length) {
        setBookPatientId((prev) => prev || list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [deptFilter, searchQuery, apptStatusFilter]);

  useEffect(() => {
    if (staff) loadFrontDesk();
  }, [staff, loadFrontDesk]);

  useEffect(() => {
    if (!bookDoctorId || !bookDate) return;
    apiClient
      .getOccupiedSlots({ date: bookDate, doctor: bookDoctorId })
      .then((res) => setOccupiedSlots(res.occupied_slots || []))
      .catch(() => setOccupiedSlots([]));
  }, [bookDoctorId, bookDate]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications],
  );
  const { isDark } = useTheme();

  if (!staff) {
    return <Navigate to="/staff/login" replace />;
  }

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regMobile.trim()) {
      showToast('Patient name and mobile number are required.', 'error');
      return;
    }
    try {
      const res = await apiClient.registerPatientAtDesk({
        name: regName.trim(),
        mobile: regMobile.trim(),
        email: regEmail.trim() || undefined,
        gender: regGender,
        age: regAge ? Number(regAge) : undefined,
        blood_group: regBlood.trim() || undefined,
        address: regAddress.trim() || undefined,
        allergies: regAllergies.trim() || undefined,
      });
      const pId = Number((res.patient as { id?: number })?.id || 0);
      if (pId) {
        setKnownPatients((prev) => [
          { id: pId, name: regName.trim(), mobile: regMobile.trim(), email: regEmail, gender: regGender },
          ...prev.filter((p) => p.id !== pId),
        ]);
        setBookPatientId(pId);
      }
      showToast(res.detail || 'Patient registered at front desk.', 'success');
      setRegName('');
      setRegMobile('');
      setRegEmail('');
      setRegAge('');
      setRegAddress('');
      setModalMode('none');
      await loadFrontDesk();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Registration failed', 'error');
    }
  };

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkName.trim() || !walkMobile.trim() || !walkDoctorId) {
      showToast('Enter patient name, mobile, and doctor.', 'error');
      return;
    }
    try {
      const created = await apiClient.generateWalkInToken({
        patient_name: walkName.trim(),
        patient_mobile: walkMobile.trim(),
        patient_age: walkAge ? Number(walkAge) : undefined,
        patient_gender: walkGender,
        doctor_id: walkDoctorId,
        priority: walkPriority,
        reason: walkReason.trim() || 'Walk-in OPD Visit',
        is_walk_in: true,
      });
      showToast(`Token #${created.queue_token} generated cleanly!`, 'success');
      setWalkName('');
      setWalkMobile('');
      setWalkReason('');
      setModalMode('none');
      setTokenSlip(created);
      await loadFrontDesk();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Token generation failed', 'error');
    }
  };

  const handleStaffBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookPatientId || !bookDoctorId || !bookDate || !bookSlot) {
      showToast('Select patient, doctor, date, and slot.', 'error');
      return;
    }
    try {
      const created = await apiClient.bookStaffAppointment({
        patient: bookPatientId,
        doctor: bookDoctorId,
        appointment_date: bookDate,
        appointment_time: bookSlot,
        priority: bookPriority,
        reason: bookReason.trim() || 'Front Desk Scheduled Appointment',
      });
      showToast(`Appointment confirmed — Token #${created.queue_token}`, 'success');
      setBookReason('');
      setModalMode('none');
      setTokenSlip(created);
      await loadFrontDesk();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Booking failed (slot may be occupied)', 'error');
    }
  };

  const handleQueueAction = async (
    id: number,
    action: 'call' | 'check_in' | 'cancel',
    tokenLabel?: string | number,
  ) => {
    try {
      if (action === 'call') await apiClient.callPatient(id);
      else if (action === 'check_in') await apiClient.checkInAppointment(id);
      else await apiClient.cancelAppointment(id, 'staff');
      showToast(
        action === 'call'
          ? `Called Token #${tokenLabel}`
          : action === 'check_in'
            ? `Checked-in Token #${tokenLabel}`
            : `Cancelled Token #${tokenLabel}`,
        action === 'cancel' ? 'info' : 'success',
      );
      await loadFrontDesk();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Queue action failed', 'error');
    }
  };

  const handleToggleDoc = async (docId: number) => {
    try {
      const res = await apiClient.toggleDoctorAvailability(docId);
      showToast(
        `${res.name}: ${res.is_available ? 'Now Available' : 'Marked Unavailable'}`,
        'info',
      );
      await loadFrontDesk();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Toggle failed', 'error');
    }
  };

  return (
    <div className="careflow-staff-root careflow-obsidian-shell relative flex min-h-screen w-full overflow-x-clip text-[#0F2438] dark:text-slate-100">
      <ObsidianAmbientBg idPrefix="rec" />

      <ObsidianStaffSidebar
        uid="rec"
        brandTitle="CareFlow Desk"
        brandSubtitle="Front Desk"
        workspaceLabel="Reception Desk"
        accent="amber"
        navItems={NAV_ITEMS.map((item) =>
          item.id === 6 ? { ...item, badge: unreadCount } : item,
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

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="glass-header sticky top-0 z-30 flex h-16 items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1024) setSidebarCollapsed((c) => !c);
                else setSidebarOpen(true);
              }}
              aria-label="Toggle navigation menu"
              className="rounded-xl border border-[#CBD8E1] bg-white p-2 text-[#334E68] transition hover:border-[#0F766E]/50 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0E1722]/85 dark:text-slate-200 dark:hover:border-amber-400/50 dark:hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#647B8F] dark:text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search queue patient, mobile, or token #…"
                className="dark-input w-full rounded-xl py-2 pr-3 pl-9 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggleButton compact />
            <button
              type="button"
              onClick={() => setModalMode('token')}
              className="hidden items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-amber-700 sm:inline-flex dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
            >
              <Ticket className="h-3.5 w-3.5" /> Walk-in Token
            </button>
            <button
              type="button"
              onClick={loadFrontDesk}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CBD8E1] bg-white text-[#4E6478] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0E1722]/85 dark:text-slate-300 dark:hover:border-amber-400/45 dark:hover:text-white"
              title="Refresh Front Desk"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setTab(8)}
              className="rounded-xl border border-[#CBD8E1] bg-white px-3 py-1.5 text-xs font-extrabold text-[#0F2438] transition hover:border-[#0F766E]/45 dark:border-slate-700/80 dark:bg-[#0E1722]/85 dark:text-white dark:hover:border-amber-400/45"
            >
              {staff.name}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 lg:p-6">
          <div key={tab} className="tab-enter">
            {tab === 0 && (
              <div className="space-y-5">
                {/* 4 KPI Cards */}
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-[#647B8F] uppercase dark:text-slate-400">
                      Patients Today
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-[#0F766E] dark:text-teal-300">
                      {dashboard?.metrics.total_patients_today ?? 0}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-[#647B8F] uppercase dark:text-slate-400">
                      Today&apos;s Appts
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-[#0F2438] dark:text-white">
                      {dashboard?.metrics.todays_appointments ?? 0}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-[#647B8F] uppercase dark:text-slate-400">
                      Currently Waiting
                    </p>
                    <p className="mt-1 font-mono text-2xl font-extrabold text-amber-700 dark:text-amber-300">
                      {dashboard?.metrics.currently_waiting ?? 0}
                    </p>
                  </div>
                  <div className="glass-card rounded-3xl p-4 sm:p-5">
                    <p className="text-[11px] font-bold tracking-wider text-[#647B8F] uppercase dark:text-slate-400">
                      Checked-In
                    </p>
                    <p className="token-glow mt-1 font-mono text-2xl font-extrabold">
                      {dashboard?.metrics.checked_in ?? 0}
                    </p>
                  </div>
                </div>

                {/* 4 Quick Action Cards */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => setModalMode('register')}
                    className="glass-card glass-hover flex items-center gap-3 rounded-2xl border-[#0F766E]/25 p-4 text-left dark:border-teal-400/25"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-300">
                      <UserPlus className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#0F2438] dark:text-white">
                        Register Patient
                      </div>
                      <div className="truncate text-[11px] text-[#4E6478] dark:text-slate-400">
                        New front-desk profile
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalMode('book')}
                    className="glass-card glass-hover flex items-center gap-3 rounded-2xl border-emerald-200 p-4 text-left dark:border-emerald-400/25"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <Calendar className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#0F2438] dark:text-white">
                        Book Appointment
                      </div>
                      <div className="truncate text-[11px] text-[#4E6478] dark:text-slate-400">
                        Schedule on doctor slot
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalMode('token')}
                    className="glass-card glass-hover flex items-center gap-3 rounded-2xl border-amber-200 p-4 text-left dark:border-amber-400/25"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300">
                      <Ticket className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#0F2438] dark:text-white">
                        Generate Token
                      </div>
                      <div className="truncate text-[11px] text-[#4E6478] dark:text-slate-400">
                        Instant walk-in ticket
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalMode('checkin')}
                    className="glass-card glass-hover flex items-center gap-3 rounded-2xl border-[#0F2942]/20 p-4 text-left dark:border-sky-400/25"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] text-[#0F2942] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-300">
                      <CheckCircle2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#0F2438] dark:text-white">
                        Quick Check-In
                      </div>
                      <div className="truncate text-[11px] text-[#4E6478] dark:text-slate-400">
                        Check-in upcoming visit
                      </div>
                    </div>
                  </button>
                </div>

                {/* Queue + Activity Feed */}
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
                  <div className="glass-card rounded-3xl p-5 xl:col-span-2">
                    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                        Today&apos;s Live Queue
                      </h2>
                      <ObsidianSelect
                        value={deptFilter}
                        ariaLabel="Filter live queue by department"
                        className="min-w-[175px]"
                        triggerClassName="h-9 px-3 text-xs font-semibold"
                        searchable
                        options={[
                          { value: '', label: 'All Departments' },
                          ...(dashboard?.departments || []).map((d) => ({
                            value: String(d.id),
                            label: d.name,
                          })),
                        ]}
                        onChange={setDeptFilter}
                      />
                    </div>

                    {(dashboard?.today_queue || []).length === 0 ? (
                      <p className="py-8 text-center text-xs text-[#4E6478] dark:text-slate-400">
                        Queue is currently empty.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#D8E2E9] dark:divide-slate-800/80">
                        {dashboard!.today_queue.map((q) => (
                          <div
                            key={q.id}
                            className="flex flex-wrap items-center justify-between gap-2.5 py-3"
                          >
                            <div>
                              <div className="text-xs font-extrabold text-[#0F2438] dark:text-white">
                                <span className="mr-2 font-mono text-[#0F766E] dark:text-teal-300">
                                  {q.token}
                                </span>
                                {q.patient_name}{' '}
                                <span className="ml-1 rounded-full border border-[#D8E2E9] bg-[#F7FAFC] px-2 py-0.5 text-[10px] font-bold text-[#334E68] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                                  {q.status.replace('_', ' ')}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#4E6478] dark:text-slate-400">
                                {q.doctor_name} ({q.department}) &bull;{' '}
                                {to12HourSlot(q.appointment_time)} &bull; Est wait{' '}
                                {q.estimated_wait_minutes}m
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {q.status === 'upcoming' && (
                                <button
                                  type="button"
                                  onClick={() => handleQueueAction(q.id, 'check_in', q.raw_token)}
                                  className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                                >
                                  Check-In
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleQueueAction(q.id, 'call', q.raw_token)}
                                className="cta-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold text-white"
                              >
                                <Megaphone className="h-3 w-3" /> Call
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQueueAction(q.id, 'cancel', q.raw_token)}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-5">
                    <div className="glass-card rounded-3xl p-5">
                      <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#0F2438] dark:text-white">
                        <Clock className="h-4 w-4 text-[#0F766E] dark:text-teal-300" /> Upcoming
                        Schedule
                      </h2>
                      {(dashboard?.upcoming_appointments || []).length === 0 ? (
                        <p className="text-xs text-[#4E6478] dark:text-slate-400">
                          No upcoming visits pending.
                        </p>
                      ) : (
                        <div className="space-y-2 text-xs">
                          {dashboard!.upcoming_appointments.slice(0, 6).map((u) => (
                            <div
                              key={u.id}
                              className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] px-3 py-2 dark:border-slate-800 dark:bg-[#0D1621]/85"
                            >
                              <div className="font-bold text-[#0F2438] dark:text-white">
                                <span className="font-mono text-[#0F766E] dark:text-teal-300">
                                  {u.token}
                                </span>{' '}
                                &bull; {u.patient_name}
                              </div>
                              <div className="text-[11px] text-[#4E6478] dark:text-slate-400">
                                {u.doctor_name} &bull; {to12HourSlot(u.time)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="glass-card rounded-3xl p-5">
                      <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#0F2438] dark:text-white">
                        <Activity className="h-4 w-4 text-emerald-700 dark:text-emerald-300" /> Desk
                        Activity Feed
                      </h2>
                      {(dashboard?.today_activity || []).length === 0 ? (
                        <p className="text-xs text-[#4E6478] dark:text-slate-400">
                          Recent front-desk activity appears here.
                        </p>
                      ) : (
                        <div className="space-y-2 text-xs">
                          {dashboard!.today_activity.slice(0, 6).map((act) => (
                            <div
                              key={act.id}
                              className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] px-3 py-2 dark:border-slate-800 dark:bg-[#0D1621]/85"
                            >
                              <div className="font-bold text-[#0F2438] dark:text-white">
                                {act.title}
                              </div>
                              <div className="text-[11px] text-[#4E6478] dark:text-slate-400">
                                {act.details} &bull; {act.time}
                              </div>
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
              <div className="glass-card mx-auto max-w-2xl rounded-3xl p-6">
                <h2 className="text-lg font-extrabold text-[#0F2438] dark:text-white">
                  Front Desk Patient Registration
                </h2>
                <p className="text-xs text-[#4E6478] dark:text-slate-400">
                  Register a new walk-in or scheduled patient directly into the CareFlow system.
                </p>
                <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3 text-xs">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Full Name *"
                      className="dark-input rounded-xl px-3 py-2.5"
                    />
                    <input
                      value={regMobile}
                      onChange={(e) => setRegMobile(e.target.value)}
                      placeholder="Mobile Number *"
                      className="dark-input rounded-xl px-3 py-2.5"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="Email (optional)"
                      className="dark-input rounded-xl px-3 py-2.5"
                    />
                    <ObsidianSelect
                      value={regGender}
                      ariaLabel="Patient gender"
                      triggerClassName="h-10 px-3 text-xs font-semibold"
                      options={['Male', 'Female', 'Other']}
                      onChange={setRegGender}
                    />
                    <input
                      type="number"
                      value={regAge}
                      onChange={(e) => setRegAge(e.target.value)}
                      placeholder="Age"
                      className="dark-input rounded-xl px-3 py-2.5"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      value={regBlood}
                      onChange={(e) => setRegBlood(e.target.value)}
                      placeholder="Blood Group (e.g., O+)"
                      className="dark-input rounded-xl px-3 py-2.5"
                    />
                    <input
                      value={regAllergies}
                      onChange={(e) => setRegAllergies(e.target.value)}
                      placeholder="Known Allergies"
                      className="dark-input rounded-xl px-3 py-2.5"
                    />
                  </div>
                  <input
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="Residential Address"
                    className="dark-input w-full rounded-xl px-3 py-2.5"
                  />
                  <button
                    type="submit"
                    className="cta-primary w-full rounded-xl py-2.5 text-xs font-extrabold text-white transition"
                  >
                    Register Patient Account
                  </button>
                </form>
              </div>
            )}

            {tab === 2 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-extrabold text-[#0F2438] dark:text-white">
                      All Hospital Appointments
                    </h2>
                    <p className="text-xs text-[#4E6478] dark:text-slate-400">
                      Check-in arriving patients or book new visits.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <ObsidianSelect
                      value={apptStatusFilter}
                      ariaLabel="Filter appointments by status"
                      className="min-w-[155px]"
                      triggerClassName="h-9 px-3 text-xs font-semibold"
                      options={[
                        { value: '', label: 'All Status' },
                        { value: 'upcoming', label: 'Upcoming' },
                        { value: 'waiting', label: 'Waiting' },
                        { value: 'checked_in', label: 'Checked-In' },
                        { value: 'in_consultation', label: 'In Consultation' },
                        { value: 'completed', label: 'Completed' },
                        { value: 'cancelled', label: 'Cancelled' },
                      ]}
                      onChange={setApptStatusFilter}
                    />
                    <button
                      type="button"
                      onClick={() => setModalMode('book')}
                      className="cta-primary rounded-xl px-3.5 py-2 text-xs font-extrabold text-white"
                    >
                      + New Booking
                    </button>
                  </div>
                </div>

                <div className="glass-card overflow-x-auto rounded-3xl p-5">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D8E2E9] text-[11px] font-extrabold tracking-wider text-[#647B8F] uppercase dark:border-slate-800 dark:text-slate-400">
                        <th className="py-2.5">Token</th>
                        <th className="py-2.5">Patient</th>
                        <th className="py-2.5">Doctor</th>
                        <th className="py-2.5">Date &amp; Time</th>
                        <th className="py-2.5">Status</th>
                        <th className="py-2.5 text-right">Desk Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8E2E9] text-[#334E68] dark:divide-slate-800/80 dark:text-slate-300">
                      {appointments.map((a) => (
                        <tr key={a.id} className="hover:bg-[#F7FAFC] dark:hover:bg-slate-900/45">
                          <td className="py-2.5 font-mono font-extrabold text-[#0F766E] dark:text-teal-300">
                            #{a.queue_token}
                          </td>
                          <td className="py-2.5 font-bold text-[#0F2438] dark:text-white">
                            {a.patient_name}
                          </td>
                          <td className="py-2.5">{a.doctor_details?.name || a.department}</td>
                          <td className="py-2.5">
                            {a.appointment_date} &bull; {to12HourSlot(a.appointment_time)}
                          </td>
                          <td className="py-2.5 capitalize">{a.status.replace('_', ' ')}</td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex gap-1.5">
                              {a.status === 'upcoming' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQueueAction(a.id, 'check_in', a.queue_token)
                                  }
                                  className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950"
                                >
                                  Check-In
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setTokenSlip(a)}
                                className="rounded-lg border border-[#CBD8E1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#334E68] hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700 dark:bg-[#0D1621]/85 dark:text-slate-200 dark:hover:border-teal-400/45 dark:hover:text-white"
                              >
                                Slip
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 3 && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <form onSubmit={handleWalkInSubmit} className="glass-card space-y-3 rounded-3xl p-5">
                  <h2 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                    Issue Walk-in Queue Token
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      value={walkName}
                      onChange={(e) => setWalkName(e.target.value)}
                      placeholder="Patient Full Name *"
                      className="dark-input rounded-xl px-3 py-2 text-xs"
                    />
                    <input
                      value={walkMobile}
                      onChange={(e) => setWalkMobile(e.target.value)}
                      placeholder="Mobile Number *"
                      className="dark-input rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      value={walkAge}
                      onChange={(e) => setWalkAge(e.target.value)}
                      placeholder="Age"
                      className="dark-input rounded-xl px-3 py-2 text-xs"
                    />
                    <ObsidianSelect
                      value={walkGender}
                      ariaLabel="Walk-in gender"
                      triggerClassName="h-9 px-3 text-xs font-semibold"
                      options={['Male', 'Female', 'Other']}
                      onChange={setWalkGender}
                    />
                  </div>
                  <ObsidianSelect
                    value={String(walkDoctorId)}
                    ariaLabel="Select consulting doctor"
                    triggerClassName="h-9 px-3 text-xs font-semibold"
                    searchable
                    options={doctors.map((d) => ({
                      value: String(d.id),
                      label: d.name,
                      sublabel: `${d.department.name}${d.is_available ? '' : ' (Unavailable)'}`,
                    }))}
                    onChange={(val) => setWalkDoctorId(Number(val))}
                  />
                  <ObsidianSelect
                    value={walkPriority}
                    ariaLabel="Walk-in queue priority"
                    triggerClassName="h-9 px-3 text-xs font-semibold"
                    options={[
                      { value: 'Normal', label: 'Normal Priority' },
                      { value: 'High', label: 'High Priority' },
                      { value: 'Emergency', label: 'Emergency' },
                    ]}
                    onChange={(val) =>
                      setWalkPriority(val as 'Normal' | 'High' | 'Emergency')
                    }
                  />
                  <input
                    value={walkReason}
                    onChange={(e) => setWalkReason(e.target.value)}
                    placeholder="Chief complaint / reason"
                    className="dark-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-amber-600 py-2.5 text-xs font-extrabold text-white transition hover:bg-amber-700 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                  >
                    Generate Queue Token &amp; View Slip
                  </button>
                </form>

                <div className="glass-card rounded-3xl p-5">
                  <h3 className="mb-3 text-base font-extrabold text-[#0F2438] dark:text-white">
                    Active Queue Board
                  </h3>
                  <div className="space-y-2 text-xs">
                    {(dashboard?.today_queue || []).slice(0, 8).map((q) => (
                      <div
                        key={q.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#0D1621]/85"
                      >
                        <span className="truncate text-[#334E68] dark:text-slate-200">
                          <strong className="font-mono text-[#0F766E] dark:text-teal-300">
                            {q.token}
                          </strong>{' '}
                          &bull; {q.patient_name} ({q.doctor_name})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQueueAction(q.id, 'call', q.raw_token)}
                          className="cta-primary shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-extrabold text-white"
                        >
                          Call
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 4 && (
              <div className="glass-card rounded-3xl p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                    Registered Patient Directory ({knownPatients.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setModalMode('register')}
                    className="cta-primary rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-white"
                  >
                    + Register Patient
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {knownPatients
                    .filter((p) =>
                      searchQuery.trim()
                        ? p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.mobile.includes(searchQuery)
                        : true,
                    )
                    .map((p) => (
                      <div
                        key={p.id}
                        className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-4 text-xs dark:border-slate-800 dark:bg-[#0D1621]/85"
                      >
                        <div className="font-extrabold text-[#0F2438] dark:text-white">{p.name}</div>
                        <div className="mt-1 text-[#334E68] dark:text-slate-300">
                          {p.mobile || 'No phone'}
                        </div>
                        <div className="text-[11px] text-[#647B8F] dark:text-slate-400">
                          {p.email || '—'}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setBookPatientId(p.id);
                            setModalMode('book');
                          }}
                          className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-[#0F766E] hover:bg-teal-100 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                        >
                          Book Appointment
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {tab === 5 && (
              <div className="glass-card rounded-3xl p-5">
                <h2 className="mb-3.5 text-base font-extrabold text-[#0F2438] dark:text-white">
                  Doctors &amp; Live Availability Switch
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {doctors.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-4 dark:border-slate-800 dark:bg-[#0D1621]/85"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#0F2438] dark:text-white">
                          {d.name}
                        </div>
                        <div className="truncate text-[11px] text-[#4E6478] dark:text-slate-400">
                          {d.department.name} &bull; {d.specialty}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleDoc(d.id)}
                        className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                          d.is_available
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25'
                            : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25'
                        }`}
                      >
                        {d.is_available ? 'Available' : 'Unavailable'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 6 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-[#0F2438] dark:text-white">
                    Front Desk Notifications
                  </h2>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.markAllStaffNotificationsRead().catch(() => {});
                      await loadFrontDesk();
                      showToast('Marked notifications read.', 'success');
                    }}
                    className="rounded-xl border border-[#CBD8E1] bg-white px-3 py-1.5 text-xs font-bold text-[#334E68] hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0D1621]/85 dark:text-slate-200 dark:hover:border-teal-400/45 dark:hover:text-white"
                  >
                    Mark All Read
                  </button>
                </div>
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`glass-card rounded-2xl p-4 text-xs ${
                        n.is_read
                          ? ''
                          : 'border-[#0F766E]/40 bg-teal-50/70 dark:border-teal-400/40 dark:bg-teal-500/10'
                      }`}
                    >
                      <div className="font-extrabold text-[#0F2438] dark:text-white">{n.title}</div>
                      <p className="mt-1 text-[#4E6478] dark:text-slate-300">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 7 && (
              <div className="glass-card max-w-xl rounded-3xl p-5">
                <h2 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                  Front Desk Preferences
                </h2>
                <div className="mt-4 space-y-3 text-xs">
                  <label className="flex items-center justify-between gap-3">
                    <span className="font-bold text-[#334E68] dark:text-slate-200">
                      Auto-open printable token slip after walk-in creation
                    </span>
                    <input
                      type="checkbox"
                      checked={autoPrintSlip}
                      onChange={(e) => setAutoPrintSlip(e.target.checked)}
                      className="h-4 w-4 accent-[#0F766E] dark:accent-teal-400"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3">
                    <span className="font-bold text-[#334E68] dark:text-slate-200">
                      Enable queue call confirmation sound alert
                    </span>
                    <input
                      type="checkbox"
                      checked={chimeEnabled}
                      onChange={(e) => setChimeEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[#0F766E] dark:accent-teal-400"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === 8 && (
              <div className="glass-card max-w-xl rounded-3xl p-5">
                <h2 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                  {staff.name}
                </h2>
                <p className="text-xs text-[#4E6478] dark:text-slate-400">
                  {staff.role} &bull; {staff.department} &bull; {staff.email}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHelpOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD8E1] bg-white px-3.5 py-2 text-xs font-bold text-[#334E68] hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0D1621]/85 dark:text-slate-200 dark:hover:border-teal-400/45 dark:hover:text-white"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-300" /> IT Help
                    Desk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      logoutStaff();
                      navigate('/staff/login');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Quick Action Modals */}
      {modalMode !== 'none' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm dark:bg-black/75">
          <div className="glass-modal modal-pop max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                {modalMode === 'register'
                  ? 'Register New Patient'
                  : modalMode === 'book'
                    ? 'Book Appointment for Patient'
                    : modalMode === 'token'
                      ? 'Generate Walk-in Queue Token'
                      : 'Quick Check-In'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode('none')}
                className="text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3 text-xs">
                <input
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Patient Full Name *"
                  className="dark-input w-full rounded-xl px-3 py-2.5"
                />
                <input
                  value={regMobile}
                  onChange={(e) => setRegMobile(e.target.value)}
                  placeholder="Mobile Number *"
                  className="dark-input w-full rounded-xl px-3 py-2.5"
                />
                <div className="grid grid-cols-2 gap-2">
                  <ObsidianSelect
                    value={regGender}
                    ariaLabel="Modal registration gender"
                    triggerClassName="h-10 px-3 text-xs font-semibold"
                    options={['Male', 'Female', 'Other']}
                    onChange={setRegGender}
                  />
                  <input
                    type="number"
                    value={regAge}
                    onChange={(e) => setRegAge(e.target.value)}
                    placeholder="Age"
                    className="dark-input rounded-xl px-3 py-2.5"
                  />
                </div>
                <button
                  type="submit"
                  className="cta-primary w-full rounded-xl py-2.5 font-extrabold text-white"
                >
                  Save &amp; Register Patient
                </button>
              </form>
            )}

            {modalMode === 'token' && (
              <form onSubmit={handleWalkInSubmit} className="space-y-3 text-xs">
                <input
                  value={walkName}
                  onChange={(e) => setWalkName(e.target.value)}
                  placeholder="Patient Full Name *"
                  className="dark-input w-full rounded-xl px-3 py-2.5"
                />
                <input
                  value={walkMobile}
                  onChange={(e) => setWalkMobile(e.target.value)}
                  placeholder="Mobile Number *"
                  className="dark-input w-full rounded-xl px-3 py-2.5"
                />
                <ObsidianSelect
                  value={String(walkDoctorId)}
                  ariaLabel="Walk-in doctor"
                  triggerClassName="h-10 px-3 text-xs font-semibold"
                  searchable
                  options={doctors.map((d) => ({
                    value: String(d.id),
                    label: d.name,
                    sublabel: d.department.name,
                  }))}
                  onChange={(val) => setWalkDoctorId(Number(val))}
                />
                <ObsidianSelect
                  value={walkPriority}
                  ariaLabel="Walk-in priority"
                  triggerClassName="h-10 px-3 text-xs font-semibold"
                  options={['Normal', 'High', 'Emergency']}
                  onChange={(val) =>
                    setWalkPriority(val as 'Normal' | 'High' | 'Emergency')
                  }
                />
                <input
                  value={walkReason}
                  onChange={(e) => setWalkReason(e.target.value)}
                  placeholder="Chief complaint"
                  className="dark-input w-full rounded-xl px-3 py-2.5"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-amber-600 py-2.5 font-extrabold text-white hover:bg-amber-700 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                >
                  Issue Queue Token
                </button>
              </form>
            )}

            {modalMode === 'book' && (
              <form onSubmit={handleStaffBookSubmit} className="space-y-3 text-xs">
                <ObsidianSelect
                  value={String(bookPatientId)}
                  ariaLabel="Select registered patient"
                  triggerClassName="h-10 px-3 text-xs font-semibold"
                  searchable
                  options={
                    knownPatients.length === 0
                      ? [{ value: '0', label: 'Register a patient first or use Walk-in Token' }]
                      : knownPatients.map((p) => ({
                          value: String(p.id),
                          label: p.name,
                          sublabel: p.mobile,
                        }))
                  }
                  onChange={(val) => setBookPatientId(Number(val))}
                />
                <ObsidianSelect
                  value={String(bookDoctorId)}
                  ariaLabel="Select doctor for appointment"
                  triggerClassName="h-10 px-3 text-xs font-semibold"
                  searchable
                  options={doctors.map((d) => ({
                    value: String(d.id),
                    label: d.name,
                    sublabel: d.department.name,
                  }))}
                  onChange={(val) => setBookDoctorId(Number(val))}
                />
                <ObsidianDatePicker
                  min={todayIsoDate()}
                  value={bookDate}
                  ariaLabel="Appointment booking date"
                  triggerClassName="h-10 px-3 text-xs font-semibold"
                  onChange={(d) => {
                    setBookDate(d);
                    setBookSlot(getDefaultSlotForDate(d));
                  }}
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {BOOKING_TIME_SLOTS.map((slot) => {
                    const past = isSlotInPast(slot, bookDate);
                    const occ = occupiedSlots.includes(slot);
                    const disabled = past || occ;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={disabled}
                        onClick={() => setBookSlot(slot)}
                        className={`rounded-lg border py-1.5 text-[10px] font-bold transition ${
                          bookSlot === slot
                            ? 'border-[#0F766E] bg-[#0F766E] font-extrabold text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                            : disabled
                              ? 'border-[#E2E8F0] bg-[#EEF3F6] text-[#94A3B8] line-through dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-600'
                              : 'border-[#CBD8E1] bg-white text-[#334E68] hover:border-[#0F766E]/50 dark:border-slate-700 dark:bg-[#0D1621]/85 dark:text-slate-300 dark:hover:border-teal-400/50'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
                <ObsidianSelect
                  value={bookPriority}
                  ariaLabel="Appointment priority"
                  triggerClassName="h-10 px-3 text-xs font-semibold"
                  options={['Normal', 'High', 'Emergency']}
                  onChange={(val) =>
                    setBookPriority(val as 'Normal' | 'High' | 'Emergency')
                  }
                />
                <input
                  value={bookReason}
                  onChange={(e) => setBookReason(e.target.value)}
                  placeholder="Visit reason"
                  className="dark-input w-full rounded-xl px-3 py-2.5"
                />
                <button
                  type="submit"
                  disabled={!bookPatientId}
                  className="cta-primary w-full rounded-xl py-2.5 font-extrabold text-white disabled:opacity-60"
                >
                  Confirm Appointment
                </button>
              </form>
            )}

            {modalMode === 'checkin' && (
              <div className="space-y-2 text-xs">
                {appointments.filter((a) => a.status === 'upcoming').length === 0 ? (
                  <p className="py-6 text-center text-[#4E6478] dark:text-slate-400">
                    No upcoming scheduled appointments pending check-in.
                  </p>
                ) : (
                  appointments
                    .filter((a) => a.status === 'upcoming')
                    .map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3 dark:border-slate-800 dark:bg-[#0D1621]/85"
                      >
                        <div>
                          <div className="font-extrabold text-[#0F2438] dark:text-white">
                            <span className="font-mono text-[#0F766E] dark:text-teal-300">
                              #{a.queue_token}
                            </span>{' '}
                            &bull; {a.patient_name}
                          </div>
                          <div className="text-[11px] text-[#4E6478] dark:text-slate-400">
                            {a.doctor_details?.name} &bull; {to12HourSlot(a.appointment_time)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQueueAction(a.id, 'check_in', a.queue_token)}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 font-extrabold text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                        >
                          Check-In Now
                        </button>
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Token Ticket Slip Modal with Real Scannable QR Code */}
      {tokenSlip && (autoPrintSlip || modalMode === 'none') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm dark:bg-black/75">
          <div className="boarding-pass modal-pop print-white-card w-full max-w-sm rounded-3xl p-6 text-center">
            <div className="text-[11px] font-extrabold tracking-[0.16em] text-[#0F766E] uppercase dark:text-teal-300">
              CareFlow Hospital Queue Slip
            </div>
            <div className="token-glow mt-2 font-mono text-4xl font-extrabold">
              #{tokenSlip.queue_token}
            </div>
            <div className="mt-1.5 text-sm font-bold text-[#0F2438] dark:text-white">
              {tokenSlip.patient_name}
            </div>
            <div className="text-xs text-[#4E6478] dark:text-slate-300">
              {tokenSlip.doctor_details?.name || 'OPD Doctor'} &bull; {tokenSlip.department}
            </div>
            <div className="my-4 flex justify-center">
              <CareFlowQrCode
                seed={`CAREFLOW OPD | Token #${tokenSlip.queue_token} | ${tokenSlip.patient_name} (${derivePatientCode(tokenSlip.patient_email)}) | ${tokenSlip.department} | ${tokenSlip.doctor_details?.name || 'OPD Doctor'} | ${tokenSlip.appointment_date} ${to12HourSlot(tokenSlip.appointment_time)}`}
                size={118}
                ariaLabel={`QR Code for token ${tokenSlip.queue_token}`}
              />
            </div>
            <div className="inline-block rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200">
              Priority: {tokenSlip.priority} &bull; Est Wait: {tokenSlip.estimated_wait_minutes} min
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="cta-primary flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold text-white"
              >
                <Printer className="h-3.5 w-3.5" /> Print Slip
              </button>
              <button
                type="button"
                onClick={() => setTokenSlip(null)}
                className="flex-1 rounded-xl border border-[#CBD8E1] bg-[#F7FAFC] py-2.5 text-xs font-bold text-[#0F2438] hover:bg-[#EEF3F6] dark:border-slate-700 dark:bg-slate-900/80 dark:text-white dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating AI Care */}
      {!aiOpen && (
        <button
          type="button"
          onClick={() => setAiOpen(true)}
          className="cta-primary fixed right-5 bottom-5 z-40 flex items-center gap-2 rounded-full border border-white/25 px-4 py-3 text-xs font-extrabold text-white shadow-2xl transition hover:scale-105 dark:border-teal-300/35"
        >
          <Bot className="h-4 w-4" /> AI Care
        </button>
      )}

      <FloatingAiWidget
        role="Receptionist"
        variant={isDark ? 'obsidian' : 'light'}
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        contextSummary={`Front Desk: ${staff.name}, Waiting: ${dashboard?.metrics.currently_waiting ?? 0}`}
      />
      <HelpSupportModal
        variant={isDark ? 'obsidian' : 'light'}
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
};
