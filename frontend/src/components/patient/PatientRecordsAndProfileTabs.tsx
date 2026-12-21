import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Appointment } from '../../types/careflow';
import { formatReadableDate, todayIsoDate } from '../../utils/dateTime';
import {
  KineticDiagArrow,
  KineticRightArrow,
  derivePatientCode,
} from '../../utils/patientVisuals';
import { ObsidianDatePicker } from '../common/ObsidianInputs';

interface PatientRecordEntry {
  id: string;
  token: number;
  title: string;
  category: 'Visits' | 'Prescriptions' | 'Reports';
  doctor: string;
  department: string;
  date: string;
  body: string;
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;
const GENDER_OPTIONS = ['Male', 'Female', 'Other', 'Prefer not to say'] as const;

function calcAgeSuffix(iso?: string | null): string {
  if (!iso) return '';
  const parts = iso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3) return '';
  const [y, m, d] = parts;
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age >= 0 ? ` (${age} yrs)` : '';
}

export const PatientRecordsTab: React.FC<{ appointments: Appointment[] }> = ({ appointments }) => {
  const { showToast } = useToast();
  const [segment, setSegment] = useState<'Visits' | 'Prescriptions' | 'Reports'>('Visits');
  const [inspectRecord, setInspectRecord] = useState<PatientRecordEntry | null>(null);

  const records = useMemo(() => {
    const entries: PatientRecordEntry[] = [];
    const completed = appointments.filter(
      (a) => a.status === 'completed' || a.diagnosis || a.prescription || a.investigations,
    );

    completed.forEach((a) => {
      const doctor = a.doctor_details?.name || 'Attending Doctor';
      const fDate = formatReadableDate(a.appointment_date);
      entries.push({
        id: `visit-${a.id}`,
        token: a.queue_token,
        title: `${a.department} — ${a.diagnosis || 'Consultation'}`,
        category: 'Visits',
        doctor,
        department: a.department,
        date: fDate,
        body:
          a.clinical_notes ||
          a.diagnosis ||
          `Completed consultation with ${doctor} on ${fDate}.`,
      });

      if (a.prescription || a.prescription_items) {
        entries.push({
          id: `rx-${a.id}`,
          token: a.queue_token,
          title: `e-Prescription — ${a.department}`,
          category: 'Prescriptions',
          doctor,
          department: a.department,
          date: fDate,
          body: `${a.prescription || a.prescription_items}${
            a.treatment_advice ? `\n\nAdvice: ${a.treatment_advice}` : ''
          }`,
        });
      }

      if (a.investigations || a.vital_bp || a.vital_temp) {
        entries.push({
          id: `lab-${a.id}`,
          token: a.queue_token,
          title: `Lab Report — ${a.department}`,
          category: 'Reports',
          doctor,
          department: a.department,
          date: fDate,
          body: [
            a.vital_bp ? `Blood Pressure: ${a.vital_bp}` : '',
            a.vital_pulse ? `Pulse: ${a.vital_pulse}` : '',
            a.vital_temp ? `Temperature: ${a.vital_temp}` : '',
            a.vital_spo2 ? `SpO2: ${a.vital_spo2}` : '',
            a.investigations || '',
          ]
            .filter(Boolean)
            .join('\n'),
        });
      }
    });

    return entries;
  }, [appointments]);

  const visible = records.filter((r) => r.category === segment);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F2438] dark:text-white">Medical Records</h1>
        <p className="text-sm text-[#4E6478] dark:text-slate-400">
          Digital consultation summaries, e-prescriptions, and diagnostic lab reports.
        </p>
      </div>

      <div className="inline-flex rounded-2xl border border-[#CBD8E1] bg-[#EEF3F6] p-1 dark:border-slate-800 dark:bg-[#0E1722]/90">
        {(['Visits', 'Prescriptions', 'Reports'] as const).map((cat) => {
          const active = segment === cat;
          const cnt = records.filter((r) => r.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSegment(cat)}
              className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'border-[#0F766E]/30 bg-white text-[#0F766E] shadow-2xs dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-200'
                  : 'border-transparent text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {cat} ({cnt})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <p className="text-sm font-bold text-[#0F2438] dark:text-white">
            No {segment.toLowerCase()} available yet.
          </p>
          <p className="mt-1 text-xs text-[#4E6478] dark:text-slate-400">
            Documents shared after your consultation will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((rec) => (
            <div
              key={rec.id}
              className="glass-card glass-hover flex items-center justify-between gap-4 rounded-2xl p-5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                    {rec.title}
                  </span>
                  <span className="rounded-md bg-[#EEF3F6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0F766E] dark:bg-slate-800 dark:text-teal-300">
                    #{rec.token}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-[#334E68] dark:text-slate-300">
                  {rec.body}
                </p>
                <div className="mt-1 text-[11px] text-[#4E6478] dark:text-slate-400">
                  {rec.doctor} &bull; {rec.date}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(rec)}
                className="group inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#CBD8E1] bg-white px-3.5 py-2 text-xs font-bold text-[#0F766E] transition hover:border-[#0F766E]/45 hover:bg-[#EEF3F6] dark:border-slate-700 dark:bg-slate-900 dark:text-teal-200 dark:hover:border-teal-400/45"
              >
                <span>Inspect</span>
                <KineticDiagArrow className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {inspectRecord && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectRecord(null);
          }}
        >
          <div className="glass-modal modal-pop w-full max-w-[460px] rounded-3xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold tracking-widest text-[#0F766E] uppercase dark:text-teal-300">
                  {inspectRecord.category}
                </span>
                <h3 className="mt-0.5 text-base font-extrabold text-[#0F2438] dark:text-white">
                  {inspectRecord.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#4E6478] dark:text-slate-400">
              {inspectRecord.doctor} &bull; {inspectRecord.date} &bull; Token #{inspectRecord.token}
            </p>
            <div className="mt-4 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-4 text-xs leading-relaxed whitespace-pre-line text-[#0F2438] sm:text-sm dark:border-slate-800 dark:bg-[#0D1621]/90 dark:text-slate-200">
              {inspectRecord.body}
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const full = `${inspectRecord.title}\n${inspectRecord.doctor} (${inspectRecord.date})\n\n${inspectRecord.body}`;
                  navigator.clipboard?.writeText(full).catch(() => undefined);
                  showToast('Medical record copied!', 'success');
                }}
                className="cta-primary flex-1 rounded-xl py-2.5 text-xs font-extrabold text-white"
              >
                Copy Details
              </button>
              <button
                type="button"
                onClick={() => setInspectRecord(null)}
                className="flex-1 rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] py-2.5 text-xs font-bold text-[#0F2438] transition hover:bg-[#E2EAF0] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface PatientProfileTabProps {
  appointments?: Appointment[];
  onNavigateTab: (tab: 'book' | 'visits' | 'records') => void;
  onLogout?: () => void;
}

export const PatientProfileTab: React.FC<PatientProfileTabProps> = ({
  appointments = [],
  onNavigateTab,
  onLogout,
}) => {
  const { patient, updatePatientLocal } = useAuth();
  const { showToast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [genderMenuOpen, setGenderMenuOpen] = useState(false);
  const genderWrapRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState(patient?.name || '');
  const [mobile, setMobile] = useState(patient?.mobile || '');
  const [gender, setGender] = useState(patient?.gender || 'Female');
  const [dob, setDob] = useState(patient?.date_of_birth || '');
  const [address, setAddress] = useState(patient?.address || '');
  const [bloodGroup, setBloodGroup] = useState(patient?.blood_group || '');
  const [allergies, setAllergies] = useState(patient?.allergies || '');
  const [chronicConditions, setChronicConditions] = useState(patient?.chronic_conditions || '');

  const emergencyStorageKey = `careflow_emergency_contact_${patient?.email || 'default'}`;
  const notifStorageKey = `careflow_notif_prefs_${patient?.email || 'default'}`;

  const [emergencyContact, setEmergencyContact] = useState<string>(() => {
    try {
      return localStorage.getItem(emergencyStorageKey) || '';
    } catch {
      return '';
    }
  });

  const [notifPrefs, setNotifPrefs] = useState<{
    queueAlerts: boolean;
    appointmentReminders: boolean;
    recordUpdates: boolean;
  }>(() => {
    try {
      const raw = localStorage.getItem(notifStorageKey);
      return raw
        ? JSON.parse(raw)
        : { queueAlerts: true, appointmentReminders: true, recordUpdates: true };
    } catch {
      return { queueAlerts: true, appointmentReminders: true, recordUpdates: true };
    }
  });

  useEffect(() => {
    if (!patient) return;
    setName(patient.name || '');
    setMobile(patient.mobile || '');
    setGender(patient.gender || 'Female');
    setDob(patient.date_of_birth || '');
    setAddress(patient.address || '');
    setBloodGroup(patient.blood_group || '');
    setAllergies(patient.allergies || '');
    setChronicConditions(patient.chronic_conditions || '');
  }, [patient]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (genderWrapRef.current && !genderWrapRef.current.contains(e.target as Node)) {
        setGenderMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const togglePref = (key: 'queueAlerts' | 'appointmentReminders' | 'recordUpdates') => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(notifStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
    showToast('Notification preference updated.', 'success');
  };

  const patientCode = derivePatientCode(patient?.email);
  const initials = (patient?.name || 'P')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const infoRows = [
    { label: 'Full Name', value: patient?.name || 'Not provided' },
    { label: 'Email Address', value: patient?.email || 'Not linked' },
    { label: 'Mobile Number', value: patient?.mobile || 'Not provided' },
    {
      label: 'Date of Birth',
      value: `${formatReadableDate(patient?.date_of_birth)}${calcAgeSuffix(patient?.date_of_birth)}`,
    },
    { label: 'Gender', value: patient?.gender || 'Not provided' },
    { label: 'Residential Address', value: patient?.address || 'Not provided' },
  ];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Full name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const updated = await apiClient.updatePatientProfile({
        name: name.trim(),
        mobile: mobile.trim(),
        gender: gender.trim(),
        date_of_birth: dob.trim() || null,
        address: address.trim(),
        blood_group: bloodGroup.trim(),
        allergies: allergies.trim(),
        chronic_conditions: chronicConditions.trim(),
      });
      updatePatientLocal(updated);
      try {
        localStorage.setItem(emergencyStorageKey, emergencyContact.trim());
      } catch {
        // Ignore storage errors
      }
      setEditOpen(false);
      showToast('Health profile updated and saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F2438] dark:text-white">
            My Profile &amp; Preferences
          </h1>
          <p className="text-sm text-[#4E6478] dark:text-slate-400">
            Manage your verified patient identity, clinical allergies, and alert preferences.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="cta-primary rounded-xl px-4 py-2 text-xs font-extrabold text-white transition"
          >
            Edit Profile
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20"
            >
              Sign Out
            </button>
          )}
        </div>
      </div>

      {/* 12-Col Grounded Clinical Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left 5 Cols: Identity + Clinical Profile */}
        <div className="space-y-5 lg:col-span-5">
          <div className="glass-card space-y-5 rounded-3xl p-6">
            <div className="flex items-center gap-4">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/30 bg-[#0F766E]/10 text-xl font-extrabold text-[#0F766E] dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-200">
                <span>{initials || 'PT'}</span>
                <span
                  className="absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full bg-emerald-600 ring-2 ring-white dark:bg-emerald-400 dark:ring-[#131E2B]"
                  title="Verified Patient"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-extrabold text-[#0F2438] dark:text-white">
                  {patient?.name || 'Patient Account'}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(patientCode).catch(() => undefined);
                      showToast(`Patient ID ${patientCode} copied.`, 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#0F766E] transition hover:bg-[#0F766E]/18 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                  >
                    <span>ID: {patientCode}</span>
                  </button>
                  <span className="rounded-full border border-emerald-600/25 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                    Verified
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#D8E2E9] pt-4 text-xs dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#4E6478] dark:text-slate-400">Primary Email</span>
                <span className="truncate font-semibold text-[#0F2438] dark:text-slate-200">
                  {patient?.email || 'Not linked'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#4E6478] dark:text-slate-400">Mobile</span>
                <span className="font-semibold text-[#0F2438] tabular-nums dark:text-slate-200">
                  {patient?.mobile || 'Not provided'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#4E6478] dark:text-slate-400">City</span>
                <span className="truncate font-semibold text-[#0F2438] dark:text-slate-200">
                  {patient?.address || 'Not provided'}
                </span>
              </div>
            </div>
          </div>

          <div className="glass-card space-y-4 rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                Clinical Profile
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="text-xs font-bold text-[#0F766E] hover:underline dark:text-teal-300"
              >
                Update
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0D1621]/80">
                <div className="text-[10.5px] font-bold text-[#4E6478] uppercase dark:text-slate-400">
                  Blood Group
                </div>
                <div className="mt-1 font-mono text-lg font-extrabold text-[#0F766E] dark:text-teal-300">
                  {patient?.blood_group || 'N/A'}
                </div>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50/75 p-3.5 dark:border-rose-500/25 dark:bg-rose-500/10">
                <div className="text-[10.5px] font-bold text-rose-700 uppercase dark:text-rose-300">
                  Allergies
                </div>
                <div className="mt-1 truncate text-sm font-extrabold text-rose-950 dark:text-white">
                  {patient?.allergies || 'None reported'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0D1621]/80">
                <div className="text-[10.5px] font-bold text-[#4E6478] uppercase dark:text-slate-400">
                  Chronic Conditions
                </div>
                <div className="mt-1 font-semibold text-[#0F2438] dark:text-slate-200">
                  {patient?.chronic_conditions || 'None reported'}
                </div>
              </div>
              <div className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0D1621]/80">
                <div className="text-[10.5px] font-bold text-[#4E6478] uppercase dark:text-slate-400">
                  Emergency Contact
                </div>
                <div className="mt-1 font-semibold text-[#0F2438] dark:text-slate-200">
                  {emergencyContact || 'Not set'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 7 Cols: Personal Info + Workspace Tiles + Preferences + Checkup Strip */}
        <div className="space-y-5 lg:col-span-7">
          <div className="glass-card rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                Personal Information
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="text-xs font-bold text-[#0F766E] hover:underline dark:text-teal-300"
              >
                Edit Details
              </button>
            </div>
            <div className="divide-y divide-[#D8E2E9] text-xs sm:text-sm dark:divide-slate-800/80">
              {infoRows.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-col justify-between gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <span className="text-xs font-semibold text-[#4E6478] dark:text-slate-400">
                    {row.label}
                  </span>
                  <span className="font-bold text-[#0F2438] dark:text-white">{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onNavigateTab('book')}
              className="group glass-card glass-hover rounded-2xl p-4 text-left"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#0F766E] dark:text-teal-300">
                <span>Schedule</span>
                <KineticDiagArrow className="h-3.5 w-3.5" />
              </div>
              <div className="mt-2 text-sm font-extrabold text-[#0F2438] dark:text-white">
                Book New Visit
              </div>
              <div className="mt-0.5 text-[11px] text-[#4E6478] dark:text-slate-400">
                15 specialties open
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('visits')}
              className="group glass-card glass-hover rounded-2xl p-4 text-left"
            >
              <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <span className="tabular-nums">{appointments.length} Total</span>
                <KineticDiagArrow className="h-3.5 w-3.5" />
              </div>
              <div className="mt-2 text-sm font-extrabold text-[#0F2438] dark:text-white">
                My Visits
              </div>
              <div className="mt-0.5 text-[11px] text-[#4E6478] dark:text-slate-400">
                Queue &amp; visit history
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('records')}
              className="group glass-card glass-hover rounded-2xl p-4 text-left"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#0F2942] dark:text-sky-300">
                <span className="tabular-nums">{completedCount} Completed</span>
                <KineticDiagArrow className="h-3.5 w-3.5" />
              </div>
              <div className="mt-2 text-sm font-extrabold text-[#0F2438] dark:text-white">
                Medical Records
              </div>
              <div className="mt-0.5 text-[11px] text-[#4E6478] dark:text-slate-400">
                e-Rx &amp; lab reports
              </div>
            </button>
          </div>

          <div className="glass-card space-y-4 rounded-3xl p-6">
            <h3 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
              Notification Preferences
            </h3>
            <div className="space-y-3">
              {[
                {
                  key: 'queueAlerts' as const,
                  title: 'Queue turn notifications',
                  desc: 'Alert when 2 patients remain ahead of your token',
                },
                {
                  key: 'appointmentReminders' as const,
                  title: 'Appointment reminders',
                  desc: 'Receive SMS & portal reminders 2 hours prior',
                },
                {
                  key: 'recordUpdates' as const,
                  title: 'Lab reports & e-Rx updates',
                  desc: 'Notify immediately when doctors publish prescriptions',
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] px-4 py-3 dark:border-slate-800 dark:bg-[#0D1621]/75"
                >
                  <div>
                    <div className="text-xs font-bold text-[#0F2438] dark:text-white">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#4E6478] dark:text-slate-400">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notifPrefs[item.key]}
                    aria-label={item.title}
                    onClick={() => togglePref(item.key)}
                    className="cf-switch"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 lg:pr-24">
            <div>
              <div className="text-[10.5px] font-extrabold tracking-wider text-[#0F766E] uppercase dark:text-teal-300">
                Preventive Screening
              </div>
              <div className="mt-0.5 text-sm font-extrabold text-[#0F2438] dark:text-white">
                Annual General Medicine &amp; Cardiac Checkup
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('book')}
              className="group inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 px-4 py-2 text-xs font-extrabold text-[#0F766E] transition hover:bg-[#0F766E] hover:text-white dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-200 dark:hover:bg-teal-400 dark:hover:text-slate-950"
            >
              <span>Schedule Checkup</span>
              <KineticRightArrow className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Health Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditOpen(false);
          }}
        >
          <div className="glass-modal modal-pop max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                Edit Health Profile
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block font-bold text-[#334E68] dark:text-slate-300">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="dark-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[#334E68] dark:text-slate-300">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="dark-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div ref={genderWrapRef} className="relative">
                  <label className="mb-1 block font-bold text-[#334E68] dark:text-slate-300">
                    Gender
                  </label>
                  <button
                    type="button"
                    onClick={() => setGenderMenuOpen((p) => !p)}
                    className="dark-input flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    <span>{gender || 'Select'}</span>
                    <ChevronDown className="h-4 w-4 text-[#647B8F] dark:text-slate-400" />
                  </button>
                  {genderMenuOpen && (
                    <div className="glass-popover absolute left-0 right-0 top-[calc(100%+4px)] z-30 rounded-xl p-1">
                      {GENDER_OPTIONS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            setGender(g);
                            setGenderMenuOpen(false);
                          }}
                          className="block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#334E68] hover:bg-[#EEF3F6] dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[#334E68] dark:text-slate-300">
                    Date of Birth
                  </label>
                  <ObsidianDatePicker
                    value={dob}
                    max={todayIsoDate()}
                    onChange={setDob}
                    ariaLabel="Date of Birth"
                    allowClear
                    placeholder="Select birth date"
                    triggerClassName="h-[42px] px-3.5 text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#334E68] dark:text-slate-300">
                    City / Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="dark-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-bold text-[#334E68] dark:text-slate-300">
                  Blood Group
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BLOOD_GROUPS.map((bg) => {
                    const active = bloodGroup === bg;
                    return (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => setBloodGroup(active ? '' : bg)}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition ${
                          active
                            ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-teal-400 dark:bg-teal-500/20 dark:text-teal-200'
                            : 'border-[#CBD8E1] bg-[#EEF3F6] text-[#4E6478] hover:text-[#0F2438] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {bg}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[#334E68] dark:text-slate-300">
                    Known Allergies
                  </label>
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="e.g. Penicillin, Dust"
                    className="dark-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[#334E68] dark:text-slate-300">
                    Chronic Conditions
                  </label>
                  <input
                    type="text"
                    value={chronicConditions}
                    onChange={(e) => setChronicConditions(e.target.value)}
                    placeholder="None reported"
                    className="dark-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#334E68] dark:text-slate-300">
                  Emergency Contact
                </label>
                <input
                  type="text"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Name • Mobile number"
                  className="dark-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl px-4 py-2 font-bold text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="cta-primary rounded-xl px-5 py-2 font-extrabold text-white"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
