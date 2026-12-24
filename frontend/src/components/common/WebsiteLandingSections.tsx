import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  ChevronDown,
  Clock,
  HelpCircle,
  Loader2,
  PhoneCall,
  Sparkles,
  Tv,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { buildLocalAiResponse } from '../../services/symptomAssistantService';
import { useTheme } from '../../context/ThemeContext';
import { AiFormattedResponse } from './AiFormattedResponse';
import {
  DEFAULT_DEPARTMENT_DOCTORS,
  Department,
  Doctor,
  HOSPITAL_DEPARTMENTS,
} from '../../types/careflow';

interface WebsiteLandingSectionsProps {
  departments: Department[];
  doctors: Doctor[];
  totalActiveQueue: number;
  onOpenQueue: () => void;
  onOpenHelp: () => void;
  onOpenEmergency: () => void;
}

interface TriagePreviewResult {
  department: string;
  doctor: string;
  urgency: string;
  explanation: string;
  text?: string;
  bulletPoints?: string[];
  isEmergency: boolean;
}

const CARE_JOURNEY_STEPS = [
  {
    step: '01',
    title: 'AI Triage & Booking',
    desc: 'Match symptoms in plain language or pick a specialist directly with real-time 30-minute conflict-guarded slots.',
    artifactLabel: 'Next open slot',
    artifactValue: 'Today • 10:30 AM',
  },
  {
    step: '02',
    title: 'QR OPD Token Pass',
    desc: 'Issue an encrypted digital pass synced simultaneously across patient phones, reception counters, and lobby displays.',
    artifactLabel: 'Live counter sync',
    artifactValue: 'Token #A-104 • Desk 02',
  },
  {
    step: '03',
    title: 'Vitals & Queue ML',
    desc: 'Nurses log BP, SpO2, Pulse, and Temp while wait-time regression rebalances urgency and live ETA countdowns.',
    artifactLabel: 'Pre-consult vitals',
    artifactValue: 'BP 122/78 • SpO2 99%',
  },
  {
    step: '04',
    title: 'Consult & e-Rx Sync',
    desc: 'Physicians record structured notes, labs, and digital prescriptions straight into the patient medical history.',
    artifactLabel: 'Clinical output',
    artifactValue: 'e-Prescription Synced',
  },
];

const QUICK_TRY_SYMPTOMS = [
  'Severe headache and dizziness',
  'Itching and red rash on arms',
  'Chest pain and shortness of breath',
  'Toothache with gum swelling',
];

const LANDING_FAQS = [
  {
    q: 'How does CareFlow reduce hospital OPD waiting time?',
    a: 'Patients receive predicted waiting times trained on live queue depth, priority mix, and hourly clinic velocity, while real-time token alerts let patients arrive right in time for their slot.',
  },
  {
    q: 'How accurate is AI Care symptom department routing?',
    a: 'Our hybrid scikit-learn TF-IDF classifier + clinical keyword & red-flag detection pipeline evaluates 15+ hospital specialties with calibrated probability confidence and instant fallback coverage.',
  },
  {
    q: 'Can walk-in patients get tokens at the Reception Desk?',
    a: 'Yes. The Receptionist portal supports rapid patient registration, walk-in queue token generation, printable slip tickets, check-in confirmations, and live doctor availability toggles.',
  },
  {
    q: 'How do Doctors, Nurses, and Receptionists get verified access?',
    a: 'Healthcare staff submit their license and identity documents through Staff Registration. Hospital Administrators inspect and approve applications from the Admin Command Console.',
  },
];

export const WebsiteLandingSections: React.FC<WebsiteLandingSectionsProps> = ({
  departments,
  doctors,
  totalActiveQueue,
  onOpenQueue,
  onOpenHelp,
  onOpenEmergency,
}) => {
  const navigate = useNavigate();
  const { isDark } = useTheme();

  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('All');
  const [triageInput, setTriageInput] = useState('');
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageResult, setTriageResult] = useState<TriagePreviewResult | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const deptList = useMemo(() => {
    if (departments.length > 0) return departments.map((d) => d.name);
    return [...HOSPITAL_DEPARTMENTS];
  }, [departments]);

  const doctorCards = useMemo(() => {
    if (doctors.length > 0) {
      const filtered =
        selectedDeptFilter === 'All'
          ? doctors
          : doctors.filter(
              (d) =>
                d.department?.name?.toLowerCase() === selectedDeptFilter.toLowerCase(),
            );
      return filtered.slice(0, 6);
    }

    const fallbackDocs = Object.entries(DEFAULT_DEPARTMENT_DOCTORS).map(([dept, name], idx) => ({
      id: idx + 1,
      name,
      specialty: dept,
      qualification: 'MBBS, MD',
      department: dept,
      is_available: true,
    }));
    const filtered =
      selectedDeptFilter === 'All'
        ? fallbackDocs
        : fallbackDocs.filter((d) => d.department.toLowerCase() === selectedDeptFilter.toLowerCase());
    return filtered.slice(0, 6);
  }, [doctors, selectedDeptFilter]);

  const handleTryAiTriage = async (queryText?: string) => {
    const query = (queryText ?? triageInput).trim();
    if (!query) return;
    if (queryText) setTriageInput(queryText);

    setTriageLoading(true);
    try {
      const res = await apiClient.chatWithAI({ message: query });
      setTriageResult({
        department: res.department || 'General Medicine',
        doctor:
          res.doctor ||
          DEFAULT_DEPARTMENT_DOCTORS[res.department || 'General Medicine'] ||
          'On-Duty Specialist',
        urgency: res.urgency || (res.is_emergency ? 'Emergency Alert' : 'Routine visit'),
        explanation: res.explanation || res.text || res.reply,
        text: res.text || res.reply,
        bulletPoints: res.bullet_points || [],
        isEmergency: Boolean(res.is_emergency),
      });
    } catch {
      const local = buildLocalAiResponse(query, []);
      setTriageResult({
        department: local.recommendation?.department || 'General Medicine',
        doctor: local.recommendation?.doctor || 'Dr. Priya Sharma',
        urgency: local.recommendation?.urgency || 'Routine visit',
        explanation: local.recommendation?.explanation || local.text,
        text: local.text,
        bulletPoints: local.bulletPoints || [],
        isEmergency: Boolean(local.isEmergency),
      });
    } finally {
      setTriageLoading(false);
    }
  };

  return (
    <div className="space-y-20 pt-14 pb-12">
      {/* SECTION 1: UNIFIED ARCHITECTURAL TELEMETRY BAND */}
      <section id="hospital-stats" aria-label="Hospital Telemetry Summary">
        <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-[#C9D6E2] bg-white shadow-[0_14px_34px_-18px_rgba(15,41,66,0.14)] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-[#E1E9F0] dark:border-slate-800 dark:bg-[#111C28] dark:shadow-[0_22px_48px_-20px_rgba(0,0,0,0.75)] dark:lg:divide-slate-800/90">
          {/* Metric 1 */}
          <div className="flex flex-col justify-between p-6">
            <div className="text-[11px] font-bold tracking-[0.16em] text-[#5A7288] uppercase dark:text-slate-400">
              Outpatient Clinics
            </div>
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="font-mono text-3xl font-extrabold tracking-tight text-[#0F2438] dark:text-white">
                {deptList.length}+
              </span>
              <span className="text-xs font-semibold text-[#0F766E] dark:text-teal-300">
                Specialties
              </span>
            </div>
            <p className="mt-2 text-xs text-[#5A7288] dark:text-slate-400">
              Cardiology, Neurology, Pediatrics &amp; more
            </p>
          </div>

          {/* Metric 2 */}
          <div className="flex flex-col justify-between border-t border-[#E1E9F0] p-6 sm:border-t-0 sm:border-l lg:border-l-0 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-[0.16em] text-[#5A7288] uppercase dark:text-slate-400">
              <span>Active OPD Queue</span>
              <span className="dot-live h-2 w-2 rounded-full bg-emerald-500" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-extrabold tracking-tight text-[#0F766E] dark:text-teal-300">
                {totalActiveQueue}
              </span>
              <span className="text-xs font-semibold text-[#334E68] dark:text-slate-300">
                Patients waiting
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenQueue}
              className="group mt-2 inline-flex items-center gap-1 self-start text-xs font-bold text-[#0F766E] transition hover:underline dark:text-teal-300"
            >
              <span>Open Live Board</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>

          {/* Metric 3 */}
          <div className="flex flex-col justify-between border-t border-[#E1E9F0] p-6 lg:border-t-0 dark:border-slate-800">
            <div className="text-[11px] font-bold tracking-[0.16em] text-[#5A7288] uppercase dark:text-slate-400">
              AI Triage &amp; ETA Engine
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold tracking-tight text-[#0F2438] dark:text-white">
                ML Active
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#5A7288] dark:text-slate-400">
                v2.1
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2 text-xs text-[#5A7288] dark:text-slate-400">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E5EDF3] dark:bg-slate-800">
                <span className="block h-full w-4/5 rounded-full bg-[#0F766E] dark:bg-teal-400" />
              </span>
              <span className="shrink-0 font-mono text-[10.5px]">Calibrated</span>
            </div>
          </div>

          {/* Metric 4 */}
          <div className="flex flex-col justify-between border-t border-[#E1E9F0] bg-[#F8FAFC] p-6 sm:border-l lg:border-t-0 lg:border-l-0 dark:border-slate-800 dark:bg-[#0D1621]">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-[0.16em] text-rose-700 uppercase dark:text-rose-300">
              <span>Emergency Desk</span>
              <PhoneCall className="h-3.5 w-3.5" />
            </div>
            <div className="mt-3 font-mono text-3xl font-extrabold tracking-tight text-[#0F2438] dark:text-white">
              24 / 7
            </div>
            <button
              type="button"
              onClick={onOpenEmergency}
              className="group mt-2 inline-flex items-center gap-1 self-start text-xs font-bold text-rose-700 transition hover:underline dark:text-rose-300"
            >
              <span>Emergency Contacts (108)</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 2: CONNECTED CARE JOURNEY MATRIX */}
      <section id="how-it-works" className="scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="text-[11px] font-bold tracking-[0.2em] text-[#0F766E] uppercase dark:text-teal-300">
              Clinical Architecture
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#0F2438] sm:text-3xl dark:text-white">
              How <span className="hero-gradient-text">CareFlow</span> Eliminates Waiting Confusion
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/patient/login')}
            className="group inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
          >
            <CalendarCheck className="h-4 w-4" />
            <span>Book an Appointment</span>
          </button>
        </div>

        <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-[#C9D6E2] bg-white shadow-[0_16px_40px_-20px_rgba(15,41,66,0.14)] md:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-[#E1E9F0] dark:border-slate-800 dark:bg-[#111C28] dark:xl:divide-slate-800/90">
          {CARE_JOURNEY_STEPS.map((item, idx) => (
            <div
              key={item.step}
              className={`group flex flex-col justify-between p-6 transition-colors hover:bg-[#F7FAFC] dark:hover:bg-[#152332] ${
                idx > 0 ? 'border-t border-[#E1E9F0] md:border-t-0 xl:border-t-0 dark:border-slate-800' : ''
              } ${idx % 2 === 1 ? 'md:border-l xl:border-l-0' : ''} ${
                idx >= 2 ? 'md:border-t xl:border-t-0' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-light tracking-tight text-[#0F766E] dark:text-teal-300">
                    {item.step}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#CBD8E2] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#0F766E] dark:text-slate-700 dark:group-hover:text-teal-300" />
                </div>
                <h3 className="mt-4 text-base font-extrabold tracking-tight text-[#0F2438] dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#4E6478] dark:text-slate-300/85">
                  {item.desc}
                </p>
              </div>

              <div className="mt-6 rounded-xl border border-[#DCE5ED] bg-[#F4F7FA] px-3 py-2.5 dark:border-slate-800 dark:bg-[#0B141E]">
                <div className="text-[9.5px] font-bold tracking-wider text-[#5A7288] uppercase dark:text-slate-400">
                  {item.artifactLabel}
                </div>
                <div className="mt-0.5 font-mono text-xs font-bold text-[#0F2438] dark:text-teal-200">
                  {item.artifactValue}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE AI SYMPTOM TRIAGE STUDIO */}
      <section
        id="ai-care-section"
        className="scroll-mt-24 overflow-hidden rounded-3xl border border-[#C9D6E2] bg-white shadow-[0_20px_48px_-22px_rgba(15,41,66,0.16)] dark:border-slate-800 dark:bg-[#111C28]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Narrative & Clickable Prompts */}
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5">
            <div className="space-y-3">
              <div className="text-[11px] font-bold tracking-[0.18em] text-[#0F766E] uppercase dark:text-teal-300">
                AI Symptom Care Assistant
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#0F2438] sm:text-3xl dark:text-white">
                Not sure which department to visit? Ask <span className="hero-gradient-text">AI Care</span>.
              </h2>
              <p className="text-xs leading-relaxed text-[#4E6478] sm:text-sm dark:text-slate-300/85">
                Describe symptoms in everyday words for instant department matching across 15+ specialties before booking.
              </p>
            </div>

            <div className="mt-6 divide-y divide-[#E4ECF2] border-t border-b border-[#E4ECF2] dark:divide-slate-800 dark:border-slate-800">
              {QUICK_TRY_SYMPTOMS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleTryAiTriage(s)}
                  className="group flex w-full items-center justify-between gap-3 py-2.5 text-left text-xs font-semibold text-[#334E68] transition hover:text-[#0F766E] dark:text-slate-200 dark:hover:text-teal-300"
                >
                  <span>&ldquo;{s}&rdquo;</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8CA0B2] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0F766E] dark:text-slate-500 dark:group-hover:text-teal-300" />
                </button>
              ))}
            </div>
          </div>

          {/* Right Embedded Clinical Console */}
          <div className="flex flex-col justify-between border-t border-[#E1E9F0] bg-[#F4F7FA] p-6 sm:p-8 lg:col-span-7 lg:border-t-0 lg:border-l dark:border-slate-800 dark:bg-[#0B141E]">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#5A7288] dark:text-slate-400">
                <span>CareFlow Live Triage Workbench</span>
                <span className="font-mono text-[#0F766E] dark:text-teal-300">
                  scikit-learn • 15 clinics
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleTryAiTriage();
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  value={triageInput}
                  onChange={(e) => setTriageInput(e.target.value)}
                  placeholder="Describe symptoms (e.g., blurred vision, knee swelling)..."
                  className="dark-input flex-1 rounded-xl bg-white px-4 py-3 text-sm outline-none dark:bg-[#131F2D]"
                />
                <button
                  type="submit"
                  disabled={triageLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-xs font-bold text-white shadow-xs transition hover:bg-[#115E59] disabled:opacity-60 dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
                >
                  {triageLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>Analyze</span>
                </button>
              </form>

              {triageResult ? (
                <div
                  className={`rounded-2xl border p-5 shadow-xs ${
                    triageResult.isEmergency
                      ? 'border-rose-300 bg-rose-50 dark:border-rose-400/45 dark:bg-rose-950/35'
                      : 'border-[#CEDBE6] bg-white dark:border-slate-700/80 dark:bg-[#111C28]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4ECF2] pb-3 dark:border-slate-800">
                    <div>
                      <div className="text-[10.5px] font-bold tracking-wider text-[#0F766E] uppercase dark:text-teal-300">
                        Recommended Specialty
                      </div>
                      <div className="text-base font-extrabold text-[#0F2438] dark:text-white">
                        {triageResult.department} &bull; {triageResult.doctor}
                      </div>
                    </div>
                    <span className="rounded-lg border border-[#D8E2E9] bg-[#F4F7FA] px-2.5 py-1 text-[11px] font-bold text-[#0F2438] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {triageResult.urgency}
                    </span>
                  </div>
                  <div className="mt-3">
                    <AiFormattedResponse
                      text={triageResult.text || triageResult.explanation}
                      bulletPoints={triageResult.bulletPoints}
                      isEmergency={triageResult.isEmergency}
                      guidanceTitle="Care Precautions"
                      variant={isDark ? 'obsidian' : 'light'}
                      compact
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/patient/login')}
                    className="group mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
                  >
                    <span>Sign In &amp; Book Visit</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#DCE5ED] bg-white p-3.5 dark:border-slate-800 dark:bg-[#111C28]">
                    <div className="font-mono text-[10px] font-bold text-[#0F766E] dark:text-teal-300">
                      1. INPUT
                    </div>
                    <div className="mt-1 text-xs font-bold text-[#0F2438] dark:text-white">
                      Symptom Parse
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#5A7288] dark:text-slate-400">
                      Extracts clinical phrases &amp; red flags
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCE5ED] bg-white p-3.5 dark:border-slate-800 dark:bg-[#111C28]">
                    <div className="font-mono text-[10px] font-bold text-[#0F766E] dark:text-teal-300">
                      2. CLASSIFY
                    </div>
                    <div className="mt-1 text-xs font-bold text-[#0F2438] dark:text-white">
                      Specialist Match
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#5A7288] dark:text-slate-400">
                      Routes across 15 hospital departments
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DCE5ED] bg-white p-3.5 dark:border-slate-800 dark:bg-[#111C28]">
                    <div className="font-mono text-[10px] font-bold text-[#0F766E] dark:text-teal-300">
                      3. SCHEDULE
                    </div>
                    <div className="mt-1 text-xs font-bold text-[#0F2438] dark:text-white">
                      Slot &amp; Wait ETA
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#5A7288] dark:text-slate-400">
                      Links straight to available doctors
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: MEDICAL SPECIALTIES & DOCTORS ROSTER */}
      <section id="specialties-doctors" className="scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold tracking-[0.2em] text-[#0F766E] uppercase dark:text-teal-300">
              OPD Physician Roster
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#0F2438] sm:text-3xl dark:text-white">
              Explore Departments &amp; Physicians
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/patient/register')}
            className="group inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] hover:underline dark:text-teal-300"
          >
            <span>New Patient? Register Account</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>

        {/* Architectural Underline Filter Strip */}
        <div className="no-scrollbar flex gap-5 overflow-x-auto border-b border-[#D6E0E9] dark:border-slate-800">
          {['All', ...deptList.slice(0, 10)].map((dept) => {
            const active = selectedDeptFilter === dept;
            return (
              <button
                key={dept}
                type="button"
                onClick={() => setSelectedDeptFilter(dept)}
                className={`relative shrink-0 pb-3 text-xs font-bold transition ${
                  active
                    ? 'text-[#0F766E] dark:text-teal-300'
                    : 'text-[#5A7288] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <span>{dept}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#0F766E] dark:bg-teal-400"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Crisp Two-Row / Three-Column Physician Directory */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {doctorCards.map((doc) => {
            const deptName =
              typeof doc.department === 'string'
                ? doc.department
                : doc.department?.name || doc.specialty || 'OPD';
            return (
              <div
                key={doc.id}
                className="group flex flex-col justify-between rounded-2xl border border-[#CEDBE6] bg-white p-5 transition duration-200 hover:border-[#0F766E]/55 hover:shadow-[0_12px_28px_-14px_rgba(15,118,110,0.22)] dark:border-slate-800 dark:bg-[#111C28] dark:hover:border-teal-400/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold tracking-wider text-[#0F766E] uppercase dark:text-teal-300">
                      {deptName}
                    </div>
                    <h3 className="mt-1 truncate text-base font-extrabold text-[#0F2438] dark:text-white">
                      {doc.name}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-[#5A7288] dark:text-slate-400">
                      {doc.qualification || 'Specialist Physician'}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold ${
                      doc.is_available
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        doc.is_available ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                    />
                    {doc.is_available ? 'Available' : 'Away'}
                  </span>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#E4ECF2] pt-3.5 dark:border-slate-800/90">
                  <span className="font-mono text-[11px] text-[#5A7288] dark:text-slate-400">
                    09:00 AM – 05:30 PM
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/patient/login')}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-[#0F766E] transition group-hover:bg-[#0F766E] group-hover:text-white dark:text-teal-300 dark:group-hover:bg-[#0D9488] dark:group-hover:text-white"
                  >
                    <span>Book</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 5: ASYMMETRIC ROLE ECOSYSTEM BENTO (6 + 3 + 3) */}
      <section id="portal-features" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Featured Navy Editorial Block */}
        <div className="flex flex-col justify-between rounded-3xl bg-[#0F2942] p-6 text-white shadow-[0_22px_48px_-20px_rgba(15,41,66,0.45)] sm:p-7 lg:col-span-6 dark:border dark:border-slate-800 dark:bg-[#0D1B2A]">
          <div>
            <div className="text-[11px] font-bold tracking-[0.18em] text-teal-300 uppercase">
              Clinical Team Workspace
            </div>
            <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
              Doctor &amp; Nurse Clinical Suite
            </h3>
            <p className="mt-2 max-w-lg text-xs leading-relaxed text-slate-300 sm:text-sm">
              Real-time consultation queue, structured vitals capture with automatic escalation flags, 7-day shift schedules, and e-Prescriptions.
            </p>
          </div>

          <div className="mt-6 rounded-2xl border border-white/12 bg-white/[0.06] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-teal-300">#A-104 • Riya Sharma</span>
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                Vitals Reviewed
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-4 font-mono text-[11px] text-slate-200">
              <span>BP 122/78</span>
              <span>SpO2 99%</span>
              <span>72 BPM</span>
            </div>
          </div>

          <div className="mt-6 border-t border-white/12 pt-4">
            <button
              type="button"
              onClick={() => navigate('/staff/login?role=doctor')}
              className="group inline-flex items-center gap-2 text-xs font-bold text-teal-300 transition hover:text-white"
            >
              <span>Sign in to Doctor &amp; Nurse Suite</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>

        {/* Crisp Light Surface Block */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#C9D6E2] bg-white p-6 shadow-[0_14px_34px_-18px_rgba(15,41,66,0.12)] lg:col-span-3 dark:border-slate-800 dark:bg-[#111C28]">
          <div>
            <div className="text-[11px] font-bold tracking-[0.16em] text-[#0F766E] uppercase dark:text-teal-300">
              Patient Flow
            </div>
            <h3 className="mt-2 text-lg font-extrabold tracking-tight text-[#0F2438] dark:text-white">
              Patient Portal &amp; Queue
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#4E6478] dark:text-slate-300/85">
              Book appointments, track live token progress with your QR pass, and download visit prescriptions anytime.
            </p>
          </div>

          <div className="mt-6 space-y-3 border-t border-[#E4ECF2] pt-4 dark:border-slate-800">
            <div className="font-mono text-xs font-bold text-[#0F2438] dark:text-white">
              Token #A-104 &bull; Est 4 min
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/login')}
              className="group inline-flex w-full items-center justify-between text-xs font-bold text-[#0F766E] hover:underline dark:text-teal-300"
            >
              <span>Open Patient Portal</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>

        {/* Recessed Operations Surface Block */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#C9D6E2] bg-[#F4F7FA] p-6 lg:col-span-3 dark:border-slate-800 dark:bg-[#0D1621]">
          <div>
            <div className="text-[11px] font-bold tracking-[0.16em] text-[#B45309] uppercase dark:text-amber-300">
              Hospital Operations
            </div>
            <h3 className="mt-2 text-lg font-extrabold tracking-tight text-[#0F2438] dark:text-white">
              Front Desk &amp; Admin Governance
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#4E6478] dark:text-slate-300/85">
              Issue walk-in slips, manage doctor duty switches, approve staff credentials, and retrain ML models on demand.
            </p>
          </div>

          <div className="mt-6 space-y-3 border-t border-[#DCE5ED] pt-4 dark:border-slate-800">
            <div className="font-mono text-xs font-semibold text-[#5A7288] dark:text-slate-400">
              Verification + Queue Control
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/login')}
              className="group inline-flex w-full items-center justify-between text-xs font-bold text-[#0F2438] hover:underline dark:text-white"
            >
              <span>Open Admin Console</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 6: OPEN CANVAS INTRO + UNIFIED FAQ LIST & FOOTER */}
      <section id="faq-footer" className="scroll-mt-24 space-y-10">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-[#0F766E] uppercase dark:text-teal-300">
              Frequent Questions
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0F2438] sm:text-3xl dark:text-white">
              Everything you need to know about CareFlow Web
            </h2>
            <p className="text-xs leading-relaxed text-[#4E6478] sm:text-sm dark:text-slate-300/85">
              Need technical assistance, clinic onboarding help, or urgent OPD support? Reach our desk or open the live display anytime.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={onOpenQueue}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E]/35 bg-white px-4 py-2.5 text-xs font-bold text-[#0F766E] shadow-2xs transition hover:bg-[#0F766E] hover:text-white dark:border-teal-400/35 dark:bg-[#111C28] dark:text-teal-200 dark:hover:bg-[#0D9488] dark:hover:text-white"
              >
                <Tv className="h-3.5 w-3.5" />
                <span>View Live Queue Display</span>
              </button>
              <button
                type="button"
                onClick={onOpenHelp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9D6E2] bg-white px-4 py-2.5 text-xs font-bold text-[#334E68] shadow-2xs transition hover:bg-[#F4F7FA] dark:border-slate-800 dark:bg-[#111C28] dark:text-slate-200 dark:hover:bg-[#162434]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Help &amp; Support</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#E1E9F0] overflow-hidden rounded-3xl border border-[#C9D6E2] bg-white shadow-[0_14px_34px_-18px_rgba(15,41,66,0.12)] lg:col-span-7 dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111C28]">
            {LANDING_FAQS.map((faq, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="group flex w-full items-center justify-between gap-4 px-6 py-4.5 text-left text-sm font-bold text-[#0F2438] transition-colors hover:bg-[#F7FAFC] dark:text-white dark:hover:bg-white/[0.02]"
                  >
                    <span
                      className={`transition-colors duration-200 ${
                        open ? 'text-[#0F766E] dark:text-teal-300' : 'text-[#0F2438] dark:text-white'
                      }`}
                    >
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#5A7288] transition-transform duration-300 ${
                        open ? 'rotate-180 text-[#0F766E] dark:text-teal-300' : 'dark:text-slate-400'
                      }`}
                    />
                  </button>
                  <div className={`faq-collapse ${open ? 'is-open' : ''}`}>
                    <div className="faq-collapse-inner">
                      <div
                        className={`px-6 pt-0 pb-4.5 text-xs leading-relaxed text-[#4E6478] transition-all duration-300 dark:text-slate-300 ${
                          open ? 'translate-y-0 opacity-100' : '-translate-y-1.5 opacity-0'
                        }`}
                      >
                        {faq.a}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#D6E0E9] pt-6 text-xs text-[#5A7288] dark:border-slate-800/90 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
            <span>
              <strong className="text-[#0F2438] dark:text-slate-200">CareFlow Hospital Web Portal</strong> &bull; Real-Time Queue &amp; Clinical Intelligence
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <button
              type="button"
              onClick={() => navigate('/patient/login')}
              className="hover:text-[#0F766E] dark:hover:text-teal-300"
            >
              Patient Portal
            </button>
            <button
              type="button"
              onClick={() => navigate('/staff/login?role=doctor')}
              className="hover:text-[#0F766E] dark:hover:text-teal-300"
            >
              Doctor Sign In
            </button>
            <button
              type="button"
              onClick={() => navigate('/staff/login?role=receptionist')}
              className="hover:text-[#0F766E] dark:hover:text-teal-300"
            >
              Reception Desk
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/login')}
              className="hover:text-[#0F766E] dark:hover:text-teal-300"
            >
              Admin Console
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
};
