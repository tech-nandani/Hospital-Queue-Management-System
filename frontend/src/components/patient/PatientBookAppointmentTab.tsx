import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Baby,
  Bone,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Ear,
  Eye,
  HeartPulse,
  MapPin,
  Search,
  ShieldAlert,
  Smile,
  Sparkles,
  Stethoscope,
  Sun,
  Sunset,
  Ticket,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import { Appointment, BOOKING_TIME_SLOTS, Department, Doctor } from '../../types/careflow';
import {
  addDaysIsoDate,
  formatReadableDate,
  getDefaultSlotForDate,
  isSlotInPast,
  to12HourSlot,
  todayIsoDate,
} from '../../utils/dateTime';
import {
  CareFlowCrossLogo,
  CareFlowQrCode,
  KineticDiagArrow,
  KineticRightArrow,
  derivePatientCode,
} from '../../utils/patientVisuals';
import { ObsidianDatePicker } from '../common/ObsidianInputs';
import { ConfirmModal } from '../common/CareFlowModals';

export interface BookingDeepLinkTarget {
  departmentName: string;
  departmentId?: number;
  doctorName?: string;
  doctorId?: number;
  nonce: number;
}

interface PatientBookAppointmentTabProps {
  appointments: Appointment[];
  deepLink: BookingDeepLinkTarget | null;
  patientName?: string;
  patientEmail?: string;
  onAppointmentsChanged: () => Promise<void>;
  onViewAllVisits: () => void;
  onOpenQrPass?: (appt: Appointment) => void;
  openAllDoctorsSignal?: number;
}

const DEPT_CATEGORIES = [
  'All',
  'General & Medical',
  'Heart & Neuro',
  'Surgical & Ortho',
  'Women & Child',
  'Sensory & Dental',
] as const;

const REASON_CHIPS = ['Routine Checkup', 'Follow-up Visit', 'Lab Report Review', 'New Symptoms'];

const MORNING_SLOTS = BOOKING_TIME_SLOTS.slice(0, 8);
const AFTERNOON_SLOTS = BOOKING_TIME_SLOTS.slice(8, 16);

function inferCategory(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('cardio') || lower.includes('neuro') || lower.includes('psych')) {
    return 'Heart & Neuro';
  }
  if (lower.includes('ortho') || lower.includes('oncol') || lower.includes('emerg')) {
    return 'Surgical & Ortho';
  }
  if (lower.includes('pediatric') || lower.includes('gynec')) {
    return 'Women & Child';
  }
  if (lower.includes('ophthal') || /\bent\b/.test(lower) || lower.includes('dent')) {
    return 'Sensory & Dental';
  }
  return 'General & Medical';
}

function getDepartmentVisual(name: string): {
  Icon: React.ComponentType<{ className?: string }>;
  badgeClass: string;
  shortTag: string;
} {
  const lower = name.toLowerCase();
  if (lower.includes('cardio')) {
    return {
      Icon: HeartPulse,
      badgeClass: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
      shortTag: 'Cardiac OPD',
    };
  }
  if (lower.includes('neuro') || lower.includes('psych')) {
    return {
      Icon: Brain,
      badgeClass: 'border-violet-400/35 bg-violet-500/15 text-violet-300',
      shortTag: 'Neuro & Mind',
    };
  }
  if (lower.includes('ortho')) {
    return {
      Icon: Bone,
      badgeClass: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
      shortTag: 'Bone & Joint',
    };
  }
  if (lower.includes('pediatric') || lower.includes('gynec')) {
    return {
      Icon: Baby,
      badgeClass: 'border-pink-400/35 bg-pink-500/15 text-pink-300',
      shortTag: 'Family Wing',
    };
  }
  if (lower.includes('ophthal')) {
    return {
      Icon: Eye,
      badgeClass: 'border-sky-400/35 bg-sky-500/15 text-sky-300',
      shortTag: 'Vision Care',
    };
  }
  if (lower.includes('dent')) {
    return {
      Icon: Smile,
      badgeClass: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300',
      shortTag: 'Dental Suite',
    };
  }
  if (/\bent\b/.test(lower) || lower.includes('ear')) {
    return {
      Icon: Ear,
      badgeClass: 'border-teal-400/35 bg-teal-500/15 text-teal-300',
      shortTag: 'ENT Unit',
    };
  }
  if (lower.includes('derma')) {
    return {
      Icon: Sparkles,
      badgeClass: 'border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-300',
      shortTag: 'Skin & Care',
    };
  }
  if (lower.includes('pulmo')) {
    return {
      Icon: Wind,
      badgeClass: 'border-indigo-400/35 bg-indigo-500/15 text-indigo-300',
      shortTag: 'Respiratory',
    };
  }
  if (lower.includes('gastro') || lower.includes('oncol')) {
    return {
      Icon: Activity,
      badgeClass: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
      shortTag: 'Specialist OPD',
    };
  }
  if (lower.includes('emerg')) {
    return {
      Icon: ShieldAlert,
      badgeClass: 'border-rose-400/40 bg-rose-500/20 text-rose-300',
      shortTag: '24x7 Triage',
    };
  }
  return {
    Icon: Stethoscope,
    badgeClass: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300',
    shortTag: 'Primary Care',
  };
}

function getRoomCode(id: number): string {
  return `OPD-${100 + ((id * 7) % 220)}`;
}

function stripDoctorPrefix(name: string): string {
  return name.replace(/^Dr\.\s*/i, '').trim();
}

function initialsFrom(name: string): string {
  const cleaned = stripDoctorPrefix(name);
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function formatPillDate(iso: string): { weekday: string; dayNum: string; month: string } {
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { weekday: '', dayNum: iso.slice(-2), month: '' };
  }
  return {
    weekday: parsed.toLocaleDateString('en-US', { weekday: 'short' }),
    dayNum: String(parsed.getDate()).padStart(2, '0'),
    month: parsed.toLocaleDateString('en-US', { month: 'short' }),
  };
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}

export const PatientBookAppointmentTab: React.FC<PatientBookAppointmentTabProps> = ({
  appointments,
  deepLink,
  patientName = 'Patient Account',
  patientEmail,
  onAppointmentsChanged,
  onViewAllVisits,
  openAllDoctorsSignal,
}) => {
  const { showToast } = useToast();
  const today = todayIsoDate();
  const tomorrow = addDaysIsoDate(today, 1);
  const maxDate = addDaysIsoDate(today, 90);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [deptCategory, setDeptCategory] = useState<string>('All');
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [allDoctors, setAllDoctors] = useState<Doctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getDefaultSlotForDate(today) ? today : tomorrow,
  );
  const [selectedSlot, setSelectedSlot] = useState<string>(
    () =>
      getDefaultSlotForDate(getDefaultSlotForDate(today) ? today : tomorrow) ||
      BOOKING_TIME_SLOTS[0],
  );
  const [occupiedSlots, setOccupiedSlots] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const deptStripRef = useRef<HTMLDivElement>(null);

  const [allDeptsModalOpen, setAllDeptsModalOpen] = useState(false);
  const [deptSearch, setDeptSearch] = useState('');
  const [allDocsModalOpen, setAllDocsModalOpen] = useState(false);
  const [docSearch, setDocSearch] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [reschedDate, setReschedDate] = useState(today);
  const [reschedSlot, setReschedSlot] = useState<string>(BOOKING_TIME_SLOTS[0]);
  const [reschedOccupied, setReschedOccupied] = useState<string[]>([]);

  const loadDoctorsForDepartment = useCallback(
    async (dept: Department, preferredDoctorName?: string, preferredDoctorId?: number) => {
      try {
        const docs = await apiClient.getDoctors(dept.id);
        setDoctors(docs);
        let picked = docs[0] || null;
        if (preferredDoctorId) {
          picked = docs.find((d) => d.id === preferredDoctorId) || picked;
        } else if (preferredDoctorName) {
          const clean = preferredDoctorName.toLowerCase().replace(/^dr\.\s*/i, '').trim();
          picked =
            docs.find((d) => d.name.toLowerCase().replace(/^dr\.\s*/i, '').includes(clean)) ||
            picked;
        }
        setSelectedDoctor(picked);
      } catch {
        setDoctors([]);
        setSelectedDoctor(null);
      }
    },
    [],
  );

  useEffect(() => {
    let mounted = true;
    apiClient
      .getDepartments()
      .then((depts) => {
        if (!mounted || depts.length === 0) return;
        setDepartments(depts);
        setSelectedDept((curr) => curr || depts[0]);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedDept) return;
    if (deepLink && selectedDept.id === deepLink.departmentId) return;
    loadDoctorsForDepartment(selectedDept);
  }, [selectedDept?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!deepLink || departments.length === 0) return;
    const lower = deepLink.departmentName.toLowerCase();
    const matchedDept =
      (deepLink.departmentId && departments.find((d) => d.id === deepLink.departmentId)) ||
      departments.find(
        (d) => d.name.toLowerCase() === lower || d.name.toLowerCase().includes(lower),
      ) ||
      departments[0];
    if (matchedDept) {
      setDeptCategory('All');
      setSelectedDept(matchedDept);
      loadDoctorsForDepartment(matchedDept, deepLink.doctorName, deepLink.doctorId);
    }
  }, [deepLink, departments, loadDoctorsForDepartment]);

  const openAllDoctorsModal = useCallback(async () => {
    setAllDocsModalOpen(true);
    try {
      const all = await apiClient.getDoctors();
      setAllDoctors(all);
    } catch {
      setAllDoctors(doctors);
    }
  }, [doctors]);

  useEffect(() => {
    if (openAllDoctorsSignal && openAllDoctorsSignal > 0) {
      openAllDoctorsModal();
    }
  }, [openAllDoctorsSignal, openAllDoctorsModal]);

  const refreshOccupiedSlots = useCallback(async (doctorId: number, dateStr: string) => {
    try {
      const res = await apiClient.getOccupiedSlots({ doctor: doctorId, date: dateStr });
      setOccupiedSlots(res.occupied_slots.map(to12HourSlot));
    } catch {
      setOccupiedSlots([]);
    }
  }, []);

  useEffect(() => {
    if (!selectedDoctor) return;
    refreshOccupiedSlots(selectedDoctor.id, selectedDate);
  }, [selectedDoctor, selectedDate, refreshOccupiedSlots]);

  useEffect(() => {
    if (!rescheduleTarget) return;
    apiClient
      .getOccupiedSlots({ doctor: rescheduleTarget.doctor, date: reschedDate })
      .then((res) => setReschedOccupied(res.occupied_slots.map(to12HourSlot)))
      .catch(() => setReschedOccupied([]));
  }, [rescheduleTarget, reschedDate]);

  const handleDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    setBookingError(null);
    if (isSlotInPast(selectedSlot, nextDate)) {
      const nextValid = getDefaultSlotForDate(nextDate);
      if (nextValid) setSelectedSlot(nextValid);
    }
  };

  const handleConfirmBooking = async () => {
    if (!selectedDoctor || !selectedDept) {
      setBookingError('Please select a department and doctor first.');
      return;
    }
    setBookingError(null);
    setSubmitting(true);
    try {
      const created = await apiClient.bookAppointment({
        doctor: selectedDoctor.id,
        appointment_date: selectedDate,
        appointment_time: selectedSlot,
        priority: 'Normal',
        reason: notes.trim() || `${selectedDept.name} Consultation`,
      });
      setConfirmedAppt(created);
      setNotes('');
      await refreshOccupiedSlots(selectedDoctor.id, selectedDate);
      await onAppointmentsChanged();
      showToast(`Confirmed Token #${created.queue_token}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to book selected slot.';
      setBookingError(msg);
      await refreshOccupiedSlots(selectedDoctor.id, selectedDate);
    } finally {
      setSubmitting(false);
    }
  };

  const visibleDepartments = useMemo(() => {
    if (deptCategory === 'All') return departments;
    const matched = departments.filter((d) => inferCategory(d.name) === deptCategory);
    return matched.length > 0 ? matched : departments;
  }, [departments, deptCategory]);

  const openSlotsCount = BOOKING_TIME_SLOTS.filter(
    (s) => !isSlotInPast(s, selectedDate) && !occupiedSlots.includes(s),
  ).length;
  const allTodayPast =
    selectedDate === today && BOOKING_TIME_SLOTS.every((s) => isSlotInPast(s, today));

  const upcomingAppointments = appointments.filter((a) =>
    ['upcoming', 'checked_in', 'waiting', 'calling', 'in_consultation'].includes(a.status),
  );
  const pastAppointments = appointments
    .filter((a) => ['completed', 'cancelled', 'no_show'].includes(a.status))
    .slice(0, 3);

  const datePillList = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysIsoDate(today, i)),
    [today],
  );

  const patientId = derivePatientCode(patientEmail);
  const doctorSummaryName = selectedDoctor
    ? stripDoctorPrefix(selectedDoctor.name)
    : 'Select Specialist';
  const previewSeed = `CAREFLOW OPD | PREVIEW | ${patientName} (${patientId}) | ${selectedDept?.name || 'OPD'} | ${selectedDoctor?.name || 'Specialist'} | ${selectedDate} ${selectedSlot}`;

  const renderSlotGroup = (
    title: string,
    subtitle: string,
    slots: readonly string[],
    PeriodIcon: React.ComponentType<{ className?: string }>,
    iconAccent: string,
  ) => {
    const groupOpen = slots.filter(
      (s) => !isSlotInPast(s, selectedDate) && !occupiedSlots.includes(s),
    ).length;
    return (
      <div className="rounded-2xl border border-slate-800/85 bg-[#050c1d]/65 p-3.5 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg border ${iconAccent}`}
            >
              <PeriodIcon className="h-3.5 w-3.5" />
            </span>
            <div>
              <div className="text-xs font-extrabold tracking-wide text-slate-100">{title}</div>
              <div className="text-[10.5px] font-medium text-slate-400">{subtitle}</div>
            </div>
          </div>
          <span className="rounded-full border border-slate-700/80 bg-slate-900/90 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-300">
            {groupOpen} open
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {slots.map((slot) => {
            const past = isSlotInPast(slot, selectedDate);
            const taken = occupiedSlots.includes(slot);
            const disabled = past || taken;
            const active = !disabled && selectedSlot === slot;
            return (
              <button
                key={slot}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setSelectedSlot(slot);
                  setBookingError(null);
                }}
                title={taken ? 'Slot already booked' : past ? 'Slot has passed' : slot}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold tabular-nums transition-all duration-200 ${
                  active
                    ? 'scale-[1.01] border-cyan-300 bg-gradient-to-r from-cyan-400 to-blue-500 font-extrabold text-slate-950 shadow-[0_0_20px_-4px_rgba(34,211,238,0.65)]'
                    : disabled
                      ? 'cursor-not-allowed border-slate-800/80 bg-slate-900/40 text-slate-600 line-through'
                      : 'border-slate-700/75 bg-[#081226]/90 text-slate-200 hover:-translate-y-0.5 hover:border-cyan-400/55 hover:bg-[#0d1c38] hover:text-white'
                }`}
              >
                {taken && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}
                <span>{slot}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Clinical Studio Header + Interactive Step Pipeline */}
      <div className="glass-card relative overflow-hidden rounded-3xl p-4 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-cyan-500/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-extrabold tracking-[0.14em] text-cyan-300 uppercase">
              <Ticket className="h-3 w-3" />
              <span>OPD Appointment Studio</span>
            </div>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Book an Appointment
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 sm:text-[13px]">
              Choose specialty, specialist, and 30-min clinic slot to generate your QR boarding pass.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold text-cyan-200">
              <span className="dot-live h-1.5 w-1.5 rounded-full bg-cyan-400" />
              <span>{openSlotsCount} Slots Open</span>
            </span>
            <button
              type="button"
              onClick={openAllDoctorsModal}
              className="group inline-flex min-h-[34px] items-center gap-1 rounded-full border border-slate-700/80 bg-[#050c1d]/80 px-3 py-1 text-[11px] font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-cyan-200"
            >
              <span>Browse Doctors</span>
              <KineticDiagArrow className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="no-scrollbar mt-4 flex snap-x items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold">
          {[
            { id: 'booking-step-1', label: '1 Specialty', done: Boolean(selectedDept) },
            { id: 'booking-step-2', label: '2 Specialist', done: Boolean(selectedDoctor) },
            { id: 'booking-step-3', label: '3 Date', done: Boolean(selectedDate) },
            { id: 'booking-step-4', label: '4 Time Slot', done: Boolean(selectedSlot) },
            { id: 'confirm-pass-card', label: '5 Confirm Pass', done: true },
          ].map((st, idx) => (
            <div key={st.label} className="flex shrink-0 snap-start items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollToSection(st.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] transition ${
                  st.done
                    ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white'
                }`}
              >
                {st.done && <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />}
                <span>{st.label}</span>
              </button>
              {idx < 4 && (
                <span className="text-slate-600">
                  <KineticRightArrow className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Mobile Live Summary Strip so phone users stay oriented without scrolling down */}
        <div className="mt-3 flex items-center justify-between gap-2.5 rounded-2xl border border-cyan-400/25 bg-[#050c1d]/90 px-3.5 py-2.5 lg:hidden">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              {selectedDept?.name || 'Specialty'} &bull; {doctorSummaryName}
            </div>
            <div className="mt-0.5 truncate text-xs font-extrabold text-white">
              {formatReadableDate(selectedDate)} &bull; {selectedSlot}
            </div>
          </div>
          <button
            type="button"
            onClick={() => scrollToSection('confirm-pass-card')}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-1.5 text-[11.5px] font-extrabold text-slate-950 shadow-[0_0_16px_-4px_rgba(34,211,238,0.5)]"
          >
            <span>Review Pass</span>
            <KineticRightArrow className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 12-Column Responsive Studio Grid */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Left 8 Cols: 5 Layered Clinical Modules */}
        <div className="min-w-0 space-y-5 lg:col-span-8">
          {/* Step 1: Select Department + Category Chips */}
          <section id="booking-step-1" className="glass-card rounded-3xl p-4 sm:p-6">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-xs font-extrabold text-slate-950 shadow-[0_0_14px_-2px_rgba(34,211,238,0.6)]">
                  1
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-white sm:text-[15px]">
                    Select Department
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Filter clinical wings or scroll all hospital specialties
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAllDeptsModalOpen(true)}
                className="group inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/20"
              >
                <span>View All {departments.length || 15}</span>
                <KineticDiagArrow className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="no-scrollbar mb-3.5 flex snap-x gap-1.5 overflow-x-auto pb-1">
              {DEPT_CATEGORIES.map((cat) => {
                const active = deptCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDeptCategory(cat)}
                    className={`min-h-[34px] shrink-0 snap-start rounded-full border px-3.5 py-1 text-[11px] font-bold transition ${
                      active
                        ? 'border-cyan-400/55 bg-cyan-500/20 text-cyan-100 shadow-[0_0_14px_-4px_rgba(34,211,238,0.45)]'
                        : 'border-slate-700/70 bg-[#050c1d]/80 text-slate-400 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => deptStripRef.current?.scrollBy?.({ left: -260, behavior: 'smooth' })}
                aria-label="Scroll left"
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700/75 bg-[#050c1d]/90 text-slate-300 transition hover:border-cyan-400/50 hover:text-white sm:flex"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div
                ref={deptStripRef}
                className="no-scrollbar flex flex-1 snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1"
              >
                {visibleDepartments.map((dept) => {
                  const active = selectedDept?.id === dept.id;
                  const visual = getDepartmentVisual(dept.name);
                  const DeptIcon = visual.Icon;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => setSelectedDept(dept)}
                      className={`group relative w-[166px] shrink-0 snap-start rounded-2xl border p-3.5 text-left transition-all duration-200 sm:w-[184px] ${
                        active
                          ? 'border-cyan-400 bg-gradient-to-br from-cyan-500/20 via-blue-500/12 to-[#060f22] shadow-[0_0_24px_-6px_rgba(34,211,238,0.5)]'
                          : 'border-slate-800/90 bg-[#050c1d]/85 hover:-translate-y-0.5 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-transform group-hover:scale-105 ${visual.badgeClass}`}
                        >
                          <DeptIcon className="h-4 w-4" />
                        </span>
                        <span className="rounded-md border border-slate-700/70 bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                          {getRoomCode(dept.id)}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-1.5">
                        <span className="truncate text-[13px] font-extrabold text-white">
                          {dept.name}
                        </span>
                        {active && (
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div className="mt-1 truncate text-[11px] text-slate-400">
                        {dept.description || visual.shortTag}
                      </div>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => deptStripRef.current?.scrollBy?.({ left: 260, behavior: 'smooth' })}
                aria-label="Scroll right"
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700/75 bg-[#050c1d]/90 text-slate-300 transition hover:border-cyan-400/50 hover:text-white sm:flex"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Step 2: Select Specialist */}
          <section id="booking-step-2" className="glass-card rounded-3xl p-4 sm:p-6">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-xs font-extrabold text-slate-950 shadow-[0_0_14px_-2px_rgba(34,211,238,0.6)]">
                  2
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-white sm:text-[15px]">
                    Select Specialist
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {selectedDept
                      ? `Consulting physicians in ${selectedDept.name}`
                      : 'Choose an available OPD doctor'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openAllDoctorsModal}
                className="group inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-3 py-1 text-xs font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-cyan-300"
              >
                <span>Directory</span>
                <KineticDiagArrow className="h-3.5 w-3.5" />
              </button>
            </div>

            {doctors.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700/80 bg-[#050c1d]/70 p-4 text-xs text-slate-400">
                No doctors are assigned to this department right now. Browse another specialty or
                open Directory above.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {doctors.map((doc) => {
                  const active = selectedDoctor?.id === doc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setSelectedDoctor(doc)}
                      className={`group relative flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 ${
                        active
                          ? 'border-cyan-400 bg-gradient-to-br from-cyan-500/18 via-blue-500/10 to-[#050c1d] shadow-[0_0_24px_-6px_rgba(34,211,238,0.5)]'
                          : 'border-slate-800 bg-[#050c1d]/85 hover:-translate-y-0.5 hover:border-slate-600'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-extrabold transition ${
                            active
                              ? 'bg-gradient-to-br from-cyan-400 to-blue-500 text-slate-950 shadow-md'
                              : 'border border-cyan-400/30 bg-cyan-500/15 text-cyan-200'
                          }`}
                        >
                          {initialsFrom(doc.name)}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#050c1d] ${
                            doc.is_available ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-extrabold text-white">
                            {doc.name}
                          </span>
                          <span className="shrink-0 rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                            4.9&#9733;
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-300">
                          {doc.qualification} &bull; {doc.specialty}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px]">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold ${
                              doc.is_available
                                ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                                : 'border-amber-400/30 bg-amber-500/10 text-amber-300'
                            }`}
                          >
                            {doc.is_available ? 'Available Today' : 'Next Available Slot'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Clock className="h-3 w-3 text-slate-500" />
                            <span>
                              {doc.consultation_start || '09:00'}–{doc.consultation_end || '17:30'}
                            </span>
                          </span>
                        </div>
                      </div>

                      {active && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Step 3: Select Date */}
          <section id="booking-step-3" className="glass-card rounded-3xl p-4 sm:p-6">
            <div className="mb-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-xs font-extrabold text-slate-950 shadow-[0_0_14px_-2px_rgba(34,211,238,0.6)]">
                  3
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-white sm:text-[15px]">Select Date</h2>
                  <p className="text-[11px] text-slate-400">
                    Pick from next 7 days or open full calendar
                  </p>
                </div>
              </div>

              <ObsidianDatePicker
                value={selectedDate}
                min={today}
                max={maxDate}
                onChange={handleDateChange}
                ariaLabel="Appointment Date"
                className="min-w-[180px]"
              />
            </div>

            {/* Single-row touch-friendly snap-scroll ribbon on mobile, clean 7-col grid on sm+ */}
            <div className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-7 sm:gap-2.5 sm:overflow-visible sm:pb-0">
              {datePillList.map((iso, i) => {
                const p = formatPillDate(iso);
                const active = iso === selectedDate;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handleDateChange(iso)}
                    className={`flex min-h-[76px] min-w-[68px] shrink-0 snap-start flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center transition-all duration-200 sm:min-w-0 ${
                      active
                        ? 'border-cyan-400 bg-gradient-to-b from-cyan-500/25 to-blue-600/15 text-white shadow-[0_0_20px_-6px_rgba(34,211,238,0.55)]'
                        : 'border-slate-800 bg-[#050c1d]/85 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        active ? 'text-cyan-300' : 'text-slate-400'
                      }`}
                    >
                      {i === 0 ? 'Today' : p.weekday}
                    </span>
                    <span className="mt-0.5 text-base font-extrabold tabular-nums">{p.dayNum}</span>
                    <span className="text-[10px] text-slate-400">{p.month}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 4: Morning & Afternoon Slot Grids */}
          <section id="booking-step-4" className="glass-card rounded-3xl p-4 sm:p-6">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-xs font-extrabold text-slate-950 shadow-[0_0_14px_-2px_rgba(34,211,238,0.6)]">
                  4
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-white sm:text-[15px]">
                    Select Time Slot
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    30-minute consultation windows synchronized live
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-cyan-400" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  Booked
                </span>
              </div>
            </div>

            {allTodayPast && (
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs">
                <span className="font-bold text-amber-200">All slots for today have passed</span>
                <button
                  type="button"
                  onClick={() => handleDateChange(tomorrow)}
                  className="min-h-[36px] rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  Book for Tomorrow
                </button>
              </div>
            )}

            <div className="space-y-3.5">
              {renderSlotGroup(
                'Morning Clinic (09:00 AM – 12:30 PM)',
                'Early OPD consultation sessions',
                MORNING_SLOTS,
                Sun,
                'border-amber-400/35 bg-amber-500/15 text-amber-300',
              )}
              {renderSlotGroup(
                'Afternoon Clinic (02:00 PM – 05:30 PM)',
                'Post-lunch OPD consultation sessions',
                AFTERNOON_SLOTS,
                Sunset,
                'border-cyan-400/35 bg-cyan-500/15 text-cyan-300',
              )}
            </div>
          </section>

          {/* Step 5: Visit Notes & Symptom Reason Pills */}
          <section id="booking-step-5" className="glass-card rounded-3xl p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 text-xs font-extrabold text-slate-950 shadow-[0_0_14px_-2px_rgba(34,211,238,0.6)]">
                  5
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-white sm:text-[15px]">
                    Reason for Visit &amp; Notes
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Helps nursing triage prepare before your consultation
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-400">
                Optional
              </span>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              {REASON_CHIPS.map((chip) => {
                const selected = notes.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setNotes((prev) =>
                        prev.includes(chip) ? prev : prev ? `${prev}, ${chip}` : chip,
                      )
                    }
                    className={`min-h-[34px] rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                      selected
                        ? 'border-cyan-400/55 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700/80 bg-[#050c1d]/85 text-slate-300 hover:border-cyan-400/45 hover:text-cyan-200'
                    }`}
                  >
                    + {chip}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Briefly describe symptoms, duration, or reports you are bringing..."
              className="dark-input w-full rounded-2xl px-4 py-3 text-xs leading-relaxed"
            />
          </section>
        </div>

        {/* Right 4 Cols: Sticky Perforated Boarding Pass + Upcoming & Past Snapshot */}
        <div
          id="confirm-pass-card"
          className="min-w-0 space-y-5 lg:sticky lg:top-[84px] lg:col-span-4"
        >
          <div className="boarding-pass overflow-hidden rounded-3xl p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CareFlowCrossLogo uid="book-pass-logo" className="h-6 w-6" />
                <span className="text-[11px] font-extrabold tracking-[0.14em] text-cyan-200 uppercase">
                  CareFlow OPD Pass
                </span>
              </div>
              <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                Instant QR
              </span>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-slate-800/90 bg-[#040916]/85 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Patient</span>
                <span className="truncate font-bold text-white">{patientName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Patient ID</span>
                <span className="font-mono font-bold text-cyan-300">{patientId}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Specialty</span>
                <span className="truncate font-bold text-white">
                  {selectedDept?.name || 'Select'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Specialist</span>
                <span className="truncate font-bold text-white">{doctorSummaryName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="shrink-0 whitespace-nowrap text-slate-400">Date &amp; Slot</span>
                <span className="text-right font-bold text-cyan-200">
                  {formatReadableDate(selectedDate)} &bull; {selectedSlot}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Clinic Room</span>
                <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-200">
                  <MapPin className="h-3 w-3 text-cyan-400" />
                  <span>{selectedDept ? getRoomCode(selectedDept.id) : 'OPD-101'}</span>
                </span>
              </div>
            </div>

            <div className="ticket-tear my-4 flex items-center justify-center px-7 text-center">
              <span className="relative z-10 rounded-full bg-[#060f23] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.18em] text-slate-300 uppercase">
                Digital Boarding Pass
              </span>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#040916]/65 py-4">
              <CareFlowQrCode seed={previewSeed} size={112} />
              <div className="mt-2 font-mono text-[10px] font-semibold tracking-wider text-slate-400">
                SCAN AT HOSPITAL OPD KIOSK
              </div>
            </div>

            {bookingError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200"
              >
                {bookingError}
              </div>
            )}

            <button
              type="button"
              disabled={submitting || !selectedDoctor}
              onClick={handleConfirmBooking}
              className="group mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-3 text-xs font-extrabold text-slate-950 shadow-[0_12px_28px_-8px_rgba(34,211,238,0.55)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{submitting ? 'Confirming Booking...' : 'Confirm Appointment'}</span>
              <KineticRightArrow className="h-4 w-4" />
            </button>
          </div>

          {/* Upcoming Visits Card */}
          <div className="glass-card rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">Upcoming Visits</h3>
              <button
                type="button"
                onClick={onViewAllVisits}
                className="text-xs font-bold text-cyan-300 hover:underline"
              >
                View All
              </button>
            </div>
            {upcomingAppointments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 bg-[#050c1d]/60 p-4 text-center text-xs text-slate-400">
                No upcoming bookings yet. Confirm above to receive an instant QR token.
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingAppointments.slice(0, 2).map((a) => (
                  <div
                    key={a.id}
                    className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#050c1d]/85 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-white">
                          {a.doctor_details?.name || 'Doctor'}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] font-semibold text-cyan-300">
                          {a.department} &bull; #{a.queue_token}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {formatReadableDate(a.appointment_date)} &bull;{' '}
                          {to12HourSlot(a.appointment_time)}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                        {a.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(a);
                          setReschedDate(a.appointment_date >= today ? a.appointment_date : today);
                          setReschedSlot(to12HourSlot(a.appointment_time) || BOOKING_TIME_SLOTS[0]);
                        }}
                        className="min-h-[36px] flex-1 rounded-xl border border-slate-700 bg-slate-900 py-1.5 text-[11px] font-bold text-cyan-200 hover:border-cyan-400/40"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelTarget(a)}
                        className="min-h-[36px] flex-1 rounded-xl border border-rose-500/30 bg-rose-500/10 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Past Snapshot */}
          {pastAppointments.length > 0 && (
            <div className="glass-card space-y-2 rounded-3xl p-5">
              <h3 className="text-sm font-extrabold text-white">Past Snapshot</h3>
              {pastAppointments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#050c1d]/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-200">{a.department}</div>
                    <div className="text-[10.5px] text-slate-400">
                      {formatReadableDate(a.appointment_date)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                        a.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {a.status}
                    </span>
                    {a.status === 'cancelled' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiClient.deleteCancelledAppointment(a.id);
                          await onAppointmentsChanged();
                          showToast('Cancelled visit removed', 'info');
                        }}
                        aria-label="Delete cancelled appointment"
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* All Departments Modal */}
      {allDeptsModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAllDeptsModalOpen(false);
          }}
        >
          <div className="glass-modal modal-pop flex max-h-[85vh] w-full max-w-[740px] flex-col overflow-hidden rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 sm:px-6">
              <h3 className="text-base font-extrabold text-white">All Hospital Departments</h3>
              <button
                type="button"
                onClick={() => setAllDeptsModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border-b border-slate-800 px-5 py-3 sm:px-6">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={deptSearch}
                  onChange={(e) => setDeptSearch(e.target.value)}
                  placeholder="Search specialties..."
                  className="dark-input w-full rounded-xl py-2 pr-4 pl-9 text-xs"
                />
              </div>
            </div>
            <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 sm:p-6">
              {departments
                .filter(
                  (d) =>
                    d.name.toLowerCase().includes(deptSearch.toLowerCase()) ||
                    d.description.toLowerCase().includes(deptSearch.toLowerCase()),
                )
                .map((d) => {
                  const visual = getDepartmentVisual(d.name);
                  const DeptIcon = visual.Icon;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDeptCategory('All');
                        setSelectedDept(d);
                        setAllDeptsModalOpen(false);
                      }}
                      className={`rounded-2xl border p-4 text-left transition ${
                        selectedDept?.id === d.id
                          ? 'border-cyan-400 bg-cyan-500/15'
                          : 'border-slate-800 bg-[#050c1d]/80 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${visual.badgeClass}`}
                          >
                            <DeptIcon className="h-4 w-4" />
                          </span>
                          <span className="text-sm font-extrabold text-white">{d.name}</span>
                        </div>
                        <span className="font-mono text-[10px] font-bold text-cyan-300">
                          {getRoomCode(d.id)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400">{d.description}</p>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* All Doctors Modal */}
      {allDocsModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAllDocsModalOpen(false);
          }}
        >
          <div className="glass-modal modal-pop flex max-h-[85vh] w-full max-w-[800px] flex-col overflow-hidden rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 sm:px-6">
              <h3 className="text-base font-extrabold text-white">All Hospital Specialists</h3>
              <button
                type="button"
                onClick={() => setAllDocsModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border-b border-slate-800 px-5 py-3 sm:px-6">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="Search by doctor name, department, or degree..."
                  className="dark-input w-full rounded-xl py-2 pr-4 pl-9 text-xs"
                />
              </div>
            </div>
            <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 sm:p-6">
              {allDoctors
                .filter(
                  (d) =>
                    d.name.toLowerCase().includes(docSearch.toLowerCase()) ||
                    d.department?.name.toLowerCase().includes(docSearch.toLowerCase()) ||
                    d.qualification.toLowerCase().includes(docSearch.toLowerCase()),
                )
                .map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-[#050c1d]/85 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-white">{d.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            d.is_available
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {d.is_available ? 'Available' : 'Next Slot'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-cyan-300">
                        {d.department?.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{d.qualification}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (d.department) setSelectedDept(d.department);
                        setSelectedDoctor(d);
                        setDoctors((prev) =>
                          prev.some((p) => p.id === d.id) ? prev : [d, ...prev],
                        );
                        setAllDocsModalOpen(false);
                      }}
                      className="group inline-flex min-h-[38px] w-full items-center justify-center gap-1 rounded-xl border border-cyan-400/40 bg-cyan-500/20 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500 hover:text-slate-950"
                    >
                      <span>Select Specialist</span>
                      <KineticRightArrow className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Appointment Confirmed Modal with 25x25 Matrix QR Code */}
      {confirmedAppt && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmedAppt(null);
          }}
        >
          <div className="glass-modal modal-pop w-full max-w-[420px] rounded-3xl p-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-white">Appointment Confirmed!</h3>
            <div className="mt-1 font-mono text-2xl font-extrabold text-cyan-300">
              Token #{confirmedAppt.queue_token}
            </div>

            <div className="my-4 flex justify-center">
              <CareFlowQrCode
                seed={`CAREFLOW OPD | Token #${confirmedAppt.queue_token} | ${patientName} (${patientId}) | ${confirmedAppt.department} | ${confirmedAppt.doctor_details?.name || 'Doctor'} | ${confirmedAppt.appointment_date} ${to12HourSlot(confirmedAppt.appointment_time)}`}
                size={132}
                ariaLabel={`QR Code for token ${confirmedAppt.queue_token}`}
              />
            </div>

            <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-[#050c1d]/90 p-4 text-left text-xs text-slate-300">
              <div>
                <strong className="text-white">Doctor:</strong>{' '}
                {confirmedAppt.doctor_details?.name}
              </div>
              <div>
                <strong className="text-white">Department:</strong> {confirmedAppt.department}
              </div>
              <div>
                <strong className="text-white">Date &amp; Time:</strong>{' '}
                {formatReadableDate(confirmedAppt.appointment_date)} at{' '}
                {to12HourSlot(confirmedAppt.appointment_time)}
              </div>
              <div>
                <strong className="text-white">Est. Wait:</strong> ~
                {confirmedAppt.estimated_wait_minutes} min
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmedAppt(null);
                  onViewAllVisits();
                }}
                className="min-h-[42px] flex-1 rounded-xl bg-cyan-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-300"
              >
                View in My Visits
              </button>
              <button
                type="button"
                onClick={() => setConfirmedAppt(null)}
                className="min-h-[42px] flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-white"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRescheduleTarget(null);
          }}
        >
          <div className="glass-modal modal-pop w-full max-w-[460px] rounded-3xl p-6">
            <h3 className="text-base font-extrabold text-white">
              Reschedule Visit (#{rescheduleTarget.queue_token})
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {rescheduleTarget.department} &bull; {rescheduleTarget.doctor_details?.name}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">New Date</label>
                <ObsidianDatePicker
                  value={reschedDate}
                  min={today}
                  max={maxDate}
                  onChange={setReschedDate}
                  ariaLabel="Reschedule Date"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">
                  New Time Slot
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BOOKING_TIME_SLOTS.map((slot) => {
                    const busy = reschedOccupied.includes(slot) || isSlotInPast(slot, reschedDate);
                    const active = reschedSlot === slot && !busy;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={busy}
                        onClick={() => setReschedSlot(slot)}
                        className={`min-h-[34px] rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                          active
                            ? 'border-cyan-400 bg-cyan-400 font-extrabold text-slate-950'
                            : busy
                              ? 'border-slate-800 bg-slate-900 text-slate-600 line-through'
                              : 'border-slate-700 text-slate-300 hover:border-cyan-400/50'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="min-h-[38px] rounded-xl px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiClient.rescheduleAppointment(rescheduleTarget.id, {
                      appointment_date: reschedDate,
                      appointment_time: reschedSlot,
                    });
                    setRescheduleTarget(null);
                    await onAppointmentsChanged();
                    showToast('Appointment rescheduled successfully', 'success');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Reschedule failed', 'error');
                  }
                }}
                className="min-h-[38px] rounded-xl bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300"
              >
                Save New Slot
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        variant="obsidian"
        title="Cancel Appointment?"
        message="This releases your queue token and frees your time slot for other waiting patients."
        confirmLabel="Yes, Cancel"
        destructive
        onConfirm={async () => {
          if (!cancelTarget) return;
          try {
            await apiClient.cancelAppointment(cancelTarget.id, 'patient');
            setCancelTarget(null);
            await onAppointmentsChanged();
            showToast('Appointment cancelled and slot released.', 'info');
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Unable to cancel visit', 'error');
          }
        }}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};
