import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Bot,
  CalendarCheck,
  ChevronDown,
  Clock,
  Cpu,
  HeartHandshake,
  HelpCircle,
  Loader2,
  PhoneCall,
  QrCode,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Ticket,
  Tv,
  Users,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { buildLocalAiResponse } from '../../services/symptomAssistantService';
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

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'AI Triage & Smart Booking',
    desc: 'Describe symptoms in plain English or pick your preferred specialist and real-time open slot with automatic conflict guard.',
    icon: Sparkles,
    accent: 'bg-[#0F766E] text-white dark:bg-[#0D9488]',
  },
  {
    step: '02',
    title: 'Instant QR Token & Reception',
    desc: 'Receive a synchronized OPD token number displayed live across Patient Portal, Reception Front Desk, and waiting room boards.',
    icon: QrCode,
    accent: 'bg-[#0F2942] text-white dark:bg-[#1E496E]',
  },
  {
    step: '03',
    title: 'Vitals Triage & Wait ML',
    desc: 'Nurses record BP, SpO2, Pulse, and Temp while ML wait prediction dynamically adjusts queue priority for urgent care.',
    icon: Activity,
    accent: 'bg-emerald-700 text-white dark:bg-emerald-600',
  },
  {
    step: '04',
    title: 'Digital Consult & e-Rx',
    desc: 'Doctors complete structured notes, lab investigations, and e-Prescriptions synced straight into Patient Medical Records.',
    icon: Stethoscope,
    accent: 'bg-[#B45309] text-white dark:bg-[#D97706]',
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
      return filtered.slice(0, 9);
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
    return filtered.slice(0, 9);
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
    <div className="space-y-16 pt-12 pb-10">
      {/* SECTION 1: HOSPITAL TELEMETRY METRICS BAR */}
      <section id="hospital-stats" aria-label="Hospital Telemetry Summary">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-bold text-[#0F766E] uppercase dark:text-teal-300">
              <span>Specialties</span>
              <Stethoscope className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0F2438] sm:text-3xl dark:text-white">
              {deptList.length}+
            </div>
            <p className="mt-1 text-xs text-[#5A7288] dark:text-slate-400">Dedicated OPD clinics</p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-700 uppercase dark:text-emerald-300">
              <span>Active OPD Queue</span>
              <Ticket className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-emerald-700 sm:text-3xl dark:text-emerald-300">
              {totalActiveQueue} Active
            </div>
            <button
              type="button"
              onClick={onOpenQueue}
              className="group mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline dark:text-teal-300"
            >
              <span>Open Live Board</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-bold text-[#0F2942] uppercase dark:text-sky-300">
              <span>AI Care Engine</span>
              <Cpu className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0F2438] sm:text-3xl dark:text-white">
              ML Active
            </div>
            <p className="mt-1 text-xs text-[#5A7288] dark:text-slate-400">
              Wait-time &amp; triage routing
            </p>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-bold text-rose-700 uppercase dark:text-rose-300">
              <span>Emergency Desk</span>
              <PhoneCall className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0F2438] sm:text-3xl dark:text-white">
              24 / 7
            </div>
            <button
              type="button"
              onClick={onOpenEmergency}
              className="group mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline dark:text-rose-300"
            >
              <span>Emergency Contacts</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 2: HOW CAREFLOW WORKS */}
      <section id="how-it-works" className="scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold tracking-[0.2em] text-[#0F766E] uppercase dark:text-teal-300">
              END-TO-END DIGITAL OPD WORKFLOW
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold text-[#0F2438] sm:text-3xl dark:text-white">
              How <span className="hero-gradient-text">CareFlow</span> Eliminates Waiting Confusion
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/patient/login')}
            className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/30 bg-[#0F766E]/10 px-4 py-2 text-xs font-bold text-[#0F766E] transition hover:bg-[#0F766E]/15 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
          >
            <CalendarCheck className="h-4 w-4" />
            <span>Book an Appointment</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="glass-card flex flex-col justify-between rounded-2xl p-5">
                <div>
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-xs ${item.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xl font-extrabold text-[#CBD8E2] dark:text-slate-600">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#0F2438] dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5A7288] dark:text-slate-300/80">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE AI SYMPTOM TRIAGE TRY-IT */}
      <section
        id="ai-care-section"
        className="glass-card card-token scroll-mt-24 rounded-3xl p-6 sm:p-8"
      >
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/30 bg-[#0F766E]/10 px-3 py-1 text-[11px] font-bold tracking-wider text-[#0F766E] uppercase dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200">
              <Bot className="h-3.5 w-3.5" />
              <span>AI Symptom Care Assistant</span>
            </div>
            <h2 className="text-2xl font-extrabold text-[#0F2438] sm:text-3xl dark:text-white">
              Not sure which department to visit? Ask <span className="hero-gradient-text">AI Care</span>.
            </h2>
            <p className="text-sm leading-relaxed text-[#334E68] dark:text-slate-300/85">
              Test CareFlow&apos;s live symptom triage right from the homepage. Get instant specialist matching across Cardiology, Dermatology, Orthopedics, Neurology, Dentistry, and more before signing in.
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_TRY_SYMPTOMS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleTryAiTriage(s)}
                  className="rounded-full border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-1.5 text-xs font-medium text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F766E] dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-teal-400/50 dark:hover:text-teal-200"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#D8E2E9] bg-[#EEF3F6] p-5 lg:col-span-6 dark:border-slate-700/60 dark:bg-[#0D1621]">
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
                className="dark-input flex-1 rounded-xl px-4 py-2.5 text-sm outline-none"
              />
              <button
                type="submit"
                disabled={triageLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#115E59] disabled:opacity-60 dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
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
                className={`rounded-xl border p-4 ${
                  triageResult.isEmergency
                    ? 'border-rose-200 bg-rose-50 dark:border-rose-400/45 dark:bg-rose-950/35'
                    : 'border-emerald-200 bg-white dark:border-emerald-400/35 dark:bg-emerald-950/25'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                    Suggested Department: {triageResult.department}
                  </span>
                  <span className="rounded-full bg-[#EEF3F6] px-2.5 py-0.5 text-[10px] font-bold text-[#0F2438] dark:bg-slate-800 dark:text-slate-200">
                    {triageResult.urgency}
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-bold text-[#0F2438] dark:text-white">
                  Recommended Physician: {triageResult.doctor}
                </div>
                <div className="mt-2">
                  <AiFormattedResponse
                    text={triageResult.text || triageResult.explanation}
                    bulletPoints={triageResult.bulletPoints}
                    isEmergency={triageResult.isEmergency}
                    guidanceTitle="Care Precautions"
                    variant="obsidian"
                    compact
                  />
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/patient/login')}
                  className="group mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
                >
                  <span>Sign In &amp; Book Visit</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#CBD8E2] bg-white/60 p-4 text-center text-xs text-[#5A7288] dark:border-slate-700/70 dark:bg-slate-900/40 dark:text-slate-400">
                Select a symptom chip above or type your concern to preview live AI specialist routing.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 4: MEDICAL SPECIALTIES & DOCTORS DIRECTORY */}
      <section id="specialties-doctors" className="scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold tracking-[0.2em] text-[#0F766E] uppercase dark:text-teal-300">
              SPECIALISTS &amp; LIVE OPD AVAILABILITY
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold text-[#0F2438] sm:text-3xl dark:text-white">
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

        <div className="flex flex-wrap gap-2">
          {['All', ...deptList.slice(0, 12)].map((dept) => {
            const active = selectedDeptFilter === dept;
            return (
              <button
                key={dept}
                type="button"
                onClick={() => setSelectedDeptFilter(dept)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[#0F766E] text-white shadow-xs dark:bg-[#0D9488]'
                    : 'border border-[#D8E2E9] bg-white text-[#334E68] hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/70 dark:bg-[#13202F] dark:text-slate-300 dark:hover:border-teal-400/50 dark:hover:text-white'
                }`}
              >
                {dept}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {doctorCards.map((doc) => {
            const deptName =
              typeof doc.department === 'string'
                ? doc.department
                : doc.department?.name || doc.specialty || 'OPD';
            return (
              <div
                key={doc.id}
                className="glass-card glass-hover flex items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        doc.is_available ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}
                    />
                    <span className="truncate text-sm font-bold text-[#0F2438] dark:text-white">
                      {doc.name}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs font-semibold text-[#0F766E] dark:text-teal-300">
                    {deptName}
                  </div>
                  <div className="truncate text-[11px] text-[#5A7288] dark:text-slate-400">
                    {doc.qualification || 'Specialist Physician'} •{' '}
                    {doc.is_available ? 'Available Today' : 'Away'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/patient/login')}
                  className="group/btn inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-bold text-[#0F766E] transition hover:bg-[#0F766E] hover:text-white dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/30"
                >
                  <span>Book</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 5: ROLE ECOSYSTEM HIGHLIGHTS */}
      <section id="portal-features" className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="glass-card rounded-2xl p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/12 text-[#0F766E] dark:bg-teal-500/20 dark:text-teal-300">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-extrabold text-[#0F2438] dark:text-white">
            Patient Portal &amp; Queue
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A7288] dark:text-slate-300/80">
            Book consultations across 15 specialties, inspect live token queue progress, download visit summaries, rate care, and chat with AI Care anytime.
          </p>
        </div>
        <div className="glass-card rounded-2xl p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2942]/10 text-[#0F2942] dark:bg-sky-500/20 dark:text-sky-300">
            <Users className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-extrabold text-[#0F2438] dark:text-white">
            Doctor &amp; Nurse Clinical Suite
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A7288] dark:text-slate-300/80">
            Real-time consultation queue, structured vitals capture with critical escalation flags, 7-day shift schedules, e-Prescriptions, and clinical analytics.
          </p>
        </div>
        <div className="glass-card rounded-2xl p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-extrabold text-[#0F2438] dark:text-white">
            Front Desk &amp; Admin Governance
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A7288] dark:text-slate-300/80">
            Walk-in ticket generation, doctor duty toggles, credential document verification approvals, live telemetry monitor, and on-demand ML model retraining.
          </p>
        </div>
      </section>

      {/* SECTION 6: FAQ & WEBSITE FOOTER */}
      <section id="faq-footer" className="scroll-mt-24 space-y-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <span className="text-[11px] font-bold tracking-[0.2em] text-[#0F766E] uppercase dark:text-teal-300">
              FREQUENT QUESTIONS
            </span>
            <h2 className="text-2xl font-extrabold text-[#0F2438] dark:text-white">
              Everything you need to know about CareFlow Web
            </h2>
            <p className="text-xs leading-relaxed text-[#5A7288] dark:text-slate-300/80">
              Need technical assistance, clinic onboarding help, or urgent OPD support? Contact our front desk anytime.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={onOpenQueue}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#0F766E] shadow-xs transition hover:bg-[#0F766E]/10 dark:border-teal-400/35 dark:bg-[#13202F] dark:text-teal-200 dark:hover:bg-[#17283A]"
              >
                <Tv className="h-3.5 w-3.5" />
                <span>View Live Queue Display</span>
              </button>
              <button
                type="button"
                onClick={onOpenHelp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E2E9] bg-white px-3.5 py-2 text-xs font-bold text-[#334E68] shadow-xs transition hover:bg-[#EEF3F6] dark:border-slate-700 dark:bg-[#13202F] dark:text-slate-200 dark:hover:bg-[#17283A]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Help &amp; Support</span>
              </button>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            {LANDING_FAQS.map((faq, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div
                  key={faq.q}
                  className={`glass-card overflow-hidden rounded-2xl transition-all duration-300 ${
                    open
                      ? 'border-[#0F766E]/45 ring-1 ring-[#0F766E]/20 dark:border-teal-400/45 dark:ring-teal-400/20'
                      : 'hover:border-[#0F766E]/30'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#0F2438] transition-colors hover:bg-[#EEF3F6]/60 dark:text-white dark:hover:bg-white/[0.03]"
                  >
                    <span
                      className={`transition-colors duration-200 ${
                        open ? 'text-[#0F766E] dark:text-teal-200' : 'text-[#0F2438] dark:text-white'
                      }`}
                    >
                      {faq.q}
                    </span>
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
                        open
                          ? 'rotate-180 border-[#0F766E]/40 bg-[#0F766E]/12 text-[#0F766E] dark:border-teal-400/50 dark:bg-teal-400/18 dark:text-teal-200'
                          : 'border-[#D8E2E9] bg-[#EEF3F6] text-[#5A7288] group-hover:border-[#0F766E]/35 group-hover:text-[#0F766E] dark:border-slate-700/70 dark:bg-white/[0.04] dark:text-teal-300'
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                  <div className={`faq-collapse ${open ? 'is-open' : ''}`}>
                    <div className="faq-collapse-inner">
                      <div
                        className={`border-t border-[#D8E2E9] px-5 pt-3 pb-4 text-xs leading-relaxed text-[#334E68] transition-all duration-300 dark:border-slate-700/55 dark:text-slate-300 ${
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
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#D8E2E9] pt-6 text-xs text-[#5A7288] dark:border-slate-800/90 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
            <span>
              <strong className="text-[#0F2438] dark:text-slate-200">CareFlow Hospital Web Portal</strong> • Real-Time Queue &amp; Clinical Intelligence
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
