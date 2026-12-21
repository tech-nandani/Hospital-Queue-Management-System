import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Headphones,
  HeartPulse,
  Link2,
  Monitor,
  QrCode,
  Radio,
  ShieldCheck,
  Stethoscope,
  User,
  UserCog,
  Users,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { Department, Doctor, PublicQueueBoardResponse } from '../../types/careflow';
import { isNativeApkApp } from '../../utils/platform';
import { PublicQueueBoardModal } from '../../components/common/PublicQueueBoardModal';
import { EmergencyModal, HelpSupportModal } from '../../components/common/CareFlowModals';
import { ReceptionHeroIllustration } from '../../components/common/ReceptionHeroIllustration';
import { MobileAppRoleLanding } from '../../components/common/MobileAppRoleLanding';
import { WebsiteLandingSections } from '../../components/common/WebsiteLandingSections';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';
import { CareFlowCrossLogo } from '../../utils/patientVisuals';

type FlowStep = 'patient' | 'receptionist' | 'queue' | 'doctor';
type TopNavKey = 'overview' | 'workflow' | 'ai-care' | 'physicians' | 'faq';

export const RoleSelectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { isDark } = useTheme();

  const [queueOpen, setQueueOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  const [activeNav, setActiveNav] = useState<TopNavKey>('overview');
  const [activeStep, setActiveStep] = useState<FlowStep>('patient');
  const [pulsedIds, setPulsedIds] = useState<Set<string>>(new Set());
  const [board, setBoard] = useState<PublicQueueBoardResponse | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [bpm, setBpm] = useState(72);

  const ecgContainerRef = useRef<HTMLDivElement | null>(null);
  const ecgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const isApkShell = useMemo(() => isNativeApkApp(), []);

  useEffect(() => {
    apiClient
      .getPublicQueueBoard()
      .then(setBoard)
      .catch(() => setBoard(null));
    apiClient
      .getDepartments()
      .then(setDepartments)
      .catch(() => setDepartments([]));
    apiClient
      .getDoctors()
      .then(setDoctors)
      .catch(() => setDoctors([]));
  }, []);

  useEffect(() => {
    if (isApkShell) return;
    const canvas = ecgCanvasRef.current;
    const container = ecgContainerRef.current;
    if (!canvas || !container) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let headX = 0;
    let rafId = 0;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(80, Math.floor(rect.width || 240));
      height = Math.max(32, Math.floor(rect.height || 40));
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ecgSample = (t: number) => {
      if (t > 0.14 && t < 0.22) return -0.18 * Math.sin(((t - 0.14) / 0.08) * Math.PI);
      if (t > 0.26 && t < 0.29) return 0.22 * Math.sin(((t - 0.26) / 0.03) * Math.PI);
      if (t >= 0.29 && t < 0.34) return -0.92 * Math.sin(((t - 0.29) / 0.05) * Math.PI);
      if (t >= 0.34 && t < 0.39) return 0.52 * Math.sin(((t - 0.34) / 0.05) * Math.PI);
      if (t > 0.47 && t < 0.59) return -0.26 * Math.sin(((t - 0.47) / 0.12) * Math.PI);
      return 0;
    };

    const renderFrame = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      const midY = height * 0.54;
      const amp = height * 0.42;
      const cyclePx = Math.max(120, Math.min(185, width * 0.36));
      const dark = isDarkRef.current;

      ctx.beginPath();
      for (let x = 0; x <= width; x += 2) {
        const y = midY + ecgSample((x % cyclePx) / cyclePx) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = dark ? 'rgba(45, 212, 191, 0.22)' : 'rgba(15, 118, 110, 0.18)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const trailLen = Math.min(220, width * 0.55);
      for (let i = 0; i < trailLen; i += 2) {
        const x1 = headX - i;
        const x2 = headX - i - 2;
        if (x1 < 0 || x2 < 0) continue;
        const alpha = Math.pow(1 - i / trailLen, 1.8) * 0.95;
        const y1 = midY + ecgSample((x1 % cyclePx) / cyclePx) * amp;
        const y2 = midY + ecgSample((x2 % cyclePx) / cyclePx) * amp;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = dark
          ? `rgba(45, 212, 191, ${alpha.toFixed(3)})`
          : `rgba(15, 118, 110, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }

      const headY = midY + ecgSample((headX % cyclePx) / cyclePx) * amp;
      const glow = ctx.createRadialGradient(headX, headY, 0, headX, headY, 11);
      glow.addColorStop(0, dark ? 'rgba(255, 255, 255, 1)' : 'rgba(15, 118, 110, 1)');
      glow.addColorStop(0.35, dark ? 'rgba(45, 212, 191, 0.85)' : 'rgba(20, 184, 166, 0.65)');
      glow.addColorStop(1, 'rgba(15, 118, 110, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(headX, headY, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = dark ? '#FFFFFF' : '#0F766E';
      ctx.beginPath();
      ctx.arc(headX, headY, 2.6, 0, Math.PI * 2);
      ctx.fill();

      headX += 1.85;
      if (headX > width + 18) headX = 0;

      rafId = window.requestAnimationFrame(renderFrame);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    rafId = window.requestAnimationFrame(renderFrame);

    const pattern = [72, 72, 73, 72, 71, 72, 73, 72];
    let idx = 0;
    const bpmTimer = window.setInterval(() => {
      idx = (idx + 1) % pattern.length;
      setBpm(pattern[idx]);
    }, 2400);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.cancelAnimationFrame(rafId);
      window.clearInterval(bpmTimer);
    };
  }, [isApkShell]);

  if (isApkShell) {
    return (
      <>
        <MobileAppRoleLanding
          board={board}
          onOpenQueue={() => setQueueOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenEmergency={() => setEmergencyOpen(true)}
        />
        <PublicQueueBoardModal open={queueOpen} onClose={() => setQueueOpen(false)} />
        <HelpSupportModal open={helpOpen} variant="obsidian" onClose={() => setHelpOpen(false)} />
        <EmergencyModal open={emergencyOpen} variant="obsidian" onClose={() => setEmergencyOpen(false)} />
      </>
    );
  }

  const serving = board?.now_serving?.[0];
  const activeToken = serving ? `A-${serving.queue_token}` : 'A-104';
  const activeDoctor = serving?.doctor_name || 'Dr. Sarah Jenkins';
  const activeDept = serving?.department || 'Cardiology & OPD';
  const activeWait = serving ? `${serving.estimated_wait_minutes} min` : '4 min';
  const nextTokensText = board?.waiting_queue?.length
    ? `Next: ${board.waiting_queue
        .slice(0, 2)
        .map((w) => `A-${w.queue_token}`)
        .join(', ')}`
    : 'Next: A-105, A-106';

  const triggerStepPulse = (step: FlowStep) => {
    setActiveStep(step);
    const map: Record<FlowStep, string[]> = {
      patient: ['cardToken', 'scenePatient'],
      receptionist: ['cardToken', 'sceneReceptionist', 'sceneDesk'],
      queue: ['cardQueue'],
      doctor: ['cardAppointment', 'sceneDoctor'],
    };
    const targets = new Set(map[step]);
    setPulsedIds(targets);
    window.setTimeout(() => setPulsedIds(new Set()), 950);
  };

  const handleCopyPortalLink = async () => {
    const url = window.location.href || 'http://127.0.0.1:3001/';
    try {
      await navigator.clipboard?.writeText(url);
      showToast('Portal link copied to clipboard!', 'success');
    } catch {
      showToast(`Portal ready: ${url}`, 'info');
    }
  };

  const roles = [
    {
      title: 'Patient',
      subtitle: 'Book appointments, track live queue & medical records',
      icon: User,
      iconClass: 'bg-[#0F766E] text-white dark:bg-[#0D9488]',
      arrowClass: 'border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/20 dark:text-teal-200',
      onClick: () => navigate('/patient/login'),
    },
    {
      title: 'Doctor',
      subtitle: 'Treat patients, consultations, clinical notes & prescriptions',
      icon: Stethoscope,
      iconClass: 'bg-[#0F2942] text-white dark:bg-[#1E496E]',
      arrowClass: 'border-[#0F2942]/20 bg-[#0F2942]/10 text-[#0F2942] dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-200',
      onClick: () => navigate('/staff/login?role=doctor'),
    },
    {
      title: 'Receptionist',
      subtitle: 'Patient registration, token generation, triage & doctor availability',
      icon: Headphones,
      iconClass: 'bg-[#0369A1] text-white dark:bg-[#0284C7]',
      arrowClass: 'border-sky-600/25 bg-sky-600/10 text-sky-800 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-200',
      onClick: () => navigate('/staff/login?role=receptionist'),
    },
    {
      title: 'Admin',
      subtitle: 'Review and approve professional accounts',
      icon: UserCog,
      iconClass: 'bg-[#B45309] text-white dark:bg-[#D97706]',
      arrowClass: 'border-amber-600/25 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200',
      onClick: () => navigate('/admin/login'),
    },
  ];

  const scrollToWebsiteSection = (key: TopNavKey, targetId: string) => {
    setActiveNav(key);
    if (key === 'overview') {
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
      return;
    }
    const targetEl = document.getElementById(targetId);
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="careflow-landing-root relative flex min-h-screen flex-col selection:bg-[#0F766E]/20">
      {/* SERENE ARCHITECTURAL HOSPITAL AMBIENT LAYER */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ambient-dot-grid absolute inset-0 opacity-45 dark:opacity-25" />
        <div className="absolute -top-32 left-1/4 h-[440px] w-[440px] rounded-full bg-teal-500/[0.07] blur-[120px] dark:bg-teal-500/[0.08]" />
        <div className="absolute right-[-6%] top-12 h-[460px] w-[460px] rounded-full bg-sky-700/[0.05] blur-[120px] dark:bg-sky-700/[0.10]" />
      </div>

      {/* 1. CLEAN STICKY HOSPITAL NAVBAR */}
      <header className="glass-header sticky top-0 z-30">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <CareFlowCrossLogo uid="landing_hdr" className="h-9 w-9" />
            <div className="leading-tight">
              <div className="text-[17px] font-extrabold tracking-tight text-[#0F2438] dark:text-white">
                CareFlow
              </div>
              <div className="hidden text-[11px] font-medium text-[#5A7288] sm:block dark:text-slate-400">
                Smart Reception &amp; Patient Flow
              </div>
            </div>
          </div>

          <nav
            className="hidden items-center gap-1 rounded-full border border-[#D8E2E9] bg-[#EEF3F6]/90 px-2 py-1 md:flex dark:border-slate-700/70 dark:bg-[#0F1B28]/85"
            aria-label="Website navigation"
          >
            {(
              [
                { key: 'overview' as const, label: 'Overview', id: 'hero-top' },
                { key: 'workflow' as const, label: 'Workflow', id: 'how-it-works' },
                { key: 'ai-care' as const, label: 'AI Care', id: 'ai-care-section' },
                { key: 'physicians' as const, label: 'Physicians', id: 'specialties-doctors' },
                { key: 'faq' as const, label: 'FAQ', id: 'faq-footer' },
              ] as const
            ).map((navItem) => {
              const active = activeNav === navItem.key;
              return (
                <button
                  key={navItem.key}
                  type="button"
                  onClick={() => scrollToWebsiteSection(navItem.key, navItem.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#0F766E] text-white shadow-xs dark:bg-teal-500/20 dark:text-teal-200 dark:ring-1 dark:ring-teal-400/40'
                      : 'text-[#334E68] hover:bg-white hover:text-[#0F2438] dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  {navItem.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#334E68] transition hover:bg-white hover:text-[#0F2438] dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
            >
              Support
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <ThemeToggleButton />

            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-3 text-[11px] font-bold tracking-wide text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 sm:h-10 sm:gap-2 sm:px-3.5 sm:text-xs dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:border-rose-400/60 dark:hover:bg-rose-500/25"
            >
              <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse dark:bg-rose-400" />
              <AlertTriangle className="h-3.5 w-3.5 text-rose-600 sm:hidden dark:text-rose-400" />
              <span className="hidden sm:inline">Emergency 108</span>
              <span className="sm:hidden">108</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/patient/login?redirect=book')}
              className="btn-sheen group inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0F766E] pl-3 pr-1.5 text-[11.5px] font-bold text-white shadow-sm transition hover:bg-[#115E59] active:scale-[0.98] sm:h-10 sm:gap-2.5 sm:pl-4 sm:text-xs dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 text-teal-100" />
              <span className="tracking-wide">Book Now</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-white transition-all duration-300 group-hover:scale-105 group-hover:bg-white/25 sm:h-7 sm:w-7">
                <ArrowUpRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  strokeWidth={2.4}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN WEBSITE COLUMN */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
        <main
          id="hero-top"
          className="flex flex-col items-stretch gap-5 lg:min-h-[calc(100vh-5.5rem)] lg:flex-row lg:gap-8"
        >
          {/* LEFT / CENTER STAGE */}
          <section className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
            <div className="mt-1 lg:mt-2">
              <p className="mb-1.5 text-[11px] font-bold tracking-[0.22em] text-[#0F766E] uppercase sm:text-xs dark:text-teal-300">
                HOSPITAL OUTPATIENT SYSTEM
              </p>
              <h1 className="text-3xl leading-[1.12] font-extrabold tracking-tight sm:text-4xl xl:text-[44px]">
                <span className="text-[#0F2438] dark:text-white">CareFlow </span>
                <span className="hero-gradient-text">Reception</span>
              </h1>
              <p className="mt-2 max-w-xl text-sm text-[#334E68] sm:text-[15px] dark:text-slate-300">
                Manage patients, live OPD queue, vitals triage, and consultations — cleanly unified for every clinical team.
              </p>

              <div className="mt-5 flex justify-center">
                <div
                  className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-[#D8E2E9] bg-white px-3 py-1.5 text-xs font-medium shadow-xs sm:gap-1.5 sm:px-4 dark:border-slate-700/75 dark:bg-[#13202F]"
                  role="tablist"
                  aria-label="Patient flow steps"
                >
                  <span className="mr-1 flex items-center text-[#0F766E] dark:text-teal-300">
                    <Users className="h-4 w-4" />
                  </span>
                  {(
                    [
                      { id: 'patient', label: 'Patient' },
                      { id: 'receptionist', label: 'Receptionist' },
                      { id: 'queue', label: 'Queue' },
                      { id: 'doctor', label: 'Doctor' },
                    ] as const
                  ).map((s, idx) => (
                    <React.Fragment key={s.id}>
                      {idx > 0 && <span className="text-slate-400 select-none dark:text-slate-500">›</span>}
                      <button
                        type="button"
                        onClick={() => triggerStepPulse(s.id)}
                        className={`step-btn rounded-full px-2.5 py-1 font-semibold ${
                          activeStep === s.id ? 'active' : ''
                        }`}
                      >
                        {s.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>

            {/* CENTRAL RECEPTION ILLUSTRATION STAGE + 3 FLOATING CARDS */}
            <div className="relative my-1 flex min-h-[320px] w-full flex-1 flex-col justify-center sm:min-h-[350px] lg:min-h-[360px]">
              <div className="relative mx-auto w-full max-w-[760px]">
                {/* Card A: QUEUE BOARD */}
                <div
                  onClick={() => setQueueOpen(true)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setQueueOpen(true)}
                  className={`glass-card card-queue float-a z-20 mb-3 w-full cursor-pointer rounded-2xl p-4 sm:absolute sm:top-0 sm:left-0 sm:mb-0 sm:w-[272px] sm:p-[18px] md:w-[292px] ${
                    pulsedIds.has('cardQueue') ? 'pulse-focus' : ''
                  }`}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#0F2942]/20 bg-[#0F2942]/10 text-[#0F2942] dark:border-teal-400/35 dark:bg-teal-500/20 dark:text-teal-300">
                        <Monitor className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-[11px] font-bold tracking-wider text-[#0F2438] uppercase dark:text-white">
                        QUEUE BOARD
                      </span>
                    </div>
                    <span className="rounded-full border border-[#D8E2E9] bg-[#EEF3F6] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#0F2942] uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      COUNTER 02
                    </span>
                  </div>

                  <div className="text-[10px] font-semibold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
                    NOW SERVING
                  </div>

                  <div className="mt-0.5 mb-3 flex items-baseline gap-3">
                    <span className="neon-token text-3xl leading-none font-extrabold tracking-tight sm:text-[34px]">
                      {activeToken}
                    </span>
                    <span className="truncate text-[13px] font-semibold text-[#334E68] dark:text-slate-100">
                      {activeDoctor}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[#D8E2E9] pt-2 dark:border-slate-700/60">
                    <span className="text-[11px] font-medium text-[#5A7288] dark:text-slate-300">
                      {nextTokensText}
                    </span>
                    <span className="rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/20 dark:text-teal-200">
                      Wait ~ {activeWait}
                    </span>
                  </div>
                </div>

                {/* Card B: TOKEN ISSUED */}
                <div
                  className={`glass-card card-token float-b z-20 mb-3 w-full rounded-2xl p-3.5 sm:absolute sm:top-5 sm:right-2 sm:mb-0 sm:w-[270px] sm:p-4 md:w-[286px] ${
                    pulsedIds.has('cardToken') ? 'pulse-focus' : ''
                  }`}
                >
                  <span className="absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                  <div className="flex items-center gap-3.5 pr-5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white dark:bg-[#0D9488]">
                      <QrCode className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold tracking-[0.14em] text-[#0F766E] uppercase dark:text-teal-300">
                        TOKEN ISSUED
                      </div>
                      <div className="mt-0.5 truncate text-sm font-bold text-[#0F2438] dark:text-white">
                        #{activeToken} • Check-In
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-[#5A7288] dark:text-slate-300/80">
                        Receptionist Verified • Queue Assigned
                      </div>
                    </div>
                  </div>
                </div>

                <ReceptionHeroIllustration pulsedIds={pulsedIds} />

                {/* Card C: APPOINTMENT */}
                <div
                  className={`glass-card card-appointment float-c z-20 mt-2 w-full rounded-2xl p-3.5 sm:absolute sm:right-6 sm:bottom-0 sm:mt-0 sm:w-[308px] sm:p-4 md:w-[330px] ${
                    pulsedIds.has('cardAppointment') ? 'pulse-focus' : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white dark:bg-emerald-600">
                      <Calendar className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold tracking-[0.14em] text-emerald-700 uppercase dark:text-emerald-300">
                          APPOINTMENT
                        </span>
                        <span className="shrink-0 text-xs font-bold text-[#0F2438] dark:text-white">
                          10:30 AM
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[15px] font-bold text-[#0F2438] dark:text-white">
                        {activeDoctor}
                      </div>
                      <div className="truncate text-[11px] text-[#5A7288] dark:text-slate-300/80">
                        {activeDept}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* BOTTOM CLINICAL TELEMETRY BAR */}
            <div className="glass-card flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-2.5 sm:gap-5 sm:px-5 sm:py-3">
              <div className="flex shrink-0 items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <HeartPulse className="h-4 w-4" />
                </div>
                <div className="leading-tight">
                  <div className="text-sm font-bold text-[#047857] tabular-nums sm:text-[15px] dark:text-emerald-300">
                    {bpm} BPM
                  </div>
                  <div className="text-[9px] font-semibold tracking-[0.14em] text-[#5A7288] uppercase sm:text-[10px] dark:text-slate-400">
                    SMART CLINICAL TELEMETRY
                  </div>
                </div>
              </div>

              <div
                ref={ecgContainerRef}
                className="relative h-10 min-w-[80px] flex-1 overflow-hidden"
              >
                <canvas ref={ecgCanvasRef} className="block h-full w-full" />
              </div>

              <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-1 text-[10px] font-bold tracking-wider text-[#0F2438] uppercase sm:inline-flex dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-300" />
                <span>SYNCED</span>
              </div>
            </div>
          </section>

          {/* RIGHT FLOATING ROLE SELECTION PANEL */}
          <aside className="flex w-full shrink-0 flex-col justify-center lg:w-[36%] lg:max-w-[468px]">
            <div className="role-panel flex w-full flex-col justify-between gap-4 p-5 sm:p-6 lg:my-auto">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <CareFlowCrossLogo uid="landing_panel" className="h-7 w-7" />
                  <span className="text-[15px] font-bold tracking-tight text-[#0F2438] dark:text-white">
                    CareFlow
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQueueOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition-all hover:bg-[#0F766E]/15 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                  >
                    <Radio className="h-3.5 w-3.5" />
                    <span>Live Queue</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyPortalLink}
                    title="Copy portal link"
                    aria-label="Copy portal link"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition-all hover:border-[#0F766E]/45 hover:text-[#0F766E] dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-teal-400/50 dark:hover:text-teal-300"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[13px] font-bold text-[#0F766E] dark:text-teal-300">
                  Good to see you.
                </p>
                <h2 className="text-2xl leading-[1.18] font-extrabold tracking-tight text-[#0F2438] sm:text-[28px] dark:text-white">
                  Choose how you want
                  <br />
                  to continue
                </h2>
                <p className="mt-2 text-xs text-[#5A7288] sm:text-[13px] dark:text-slate-300/80">
                  Your personalized hospital portal starts here.
                </p>
              </div>

              <div className="security-banner flex items-center gap-3 rounded-xl px-4 py-3">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#0F766E] dark:text-teal-300" />
                <span className="text-xs font-semibold text-[#0F2438] dark:text-slate-100">
                  Secure access for every member of your care team.
                </span>
              </div>

              <div>
                <div className="mb-2.5 text-[10px] font-bold tracking-[0.2em] text-[#5A7288] uppercase dark:text-slate-400">
                  SELECT YOUR ROLE
                </div>

                <div className="space-y-2.5">
                  {roles.map((r) => {
                    const Icon = r.icon;
                    return (
                      <button
                        key={r.title}
                        type="button"
                        onClick={r.onClick}
                        className="role-option group flex w-full items-center gap-3.5 p-3 text-left"
                      >
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs ${r.iconClass}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[15px] leading-tight font-bold text-[#0F2438] dark:text-white">
                            {r.title}
                          </div>
                          <div className="mt-1 text-[11px] leading-snug text-[#5A7288] dark:text-slate-300/80">
                            {r.subtitle}
                          </div>
                        </div>
                        <span
                          className={`role-arrow relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${r.arrowClass}`}
                        >
                          <ArrowUpRight
                            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            strokeWidth={2.25}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1 text-center text-[10px] font-semibold tracking-[0.22em] text-[#5A7288] uppercase dark:text-slate-400">
                SMART CARE &nbsp;•&nbsp; CLINICAL PRECISION
              </div>
            </div>
          </aside>
        </main>

        <WebsiteLandingSections
          departments={departments}
          doctors={doctors}
          totalActiveQueue={board?.total_active ?? 0}
          onOpenQueue={() => setQueueOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenEmergency={() => setEmergencyOpen(true)}
        />
      </div>

      <PublicQueueBoardModal open={queueOpen} variant="obsidian" onClose={() => setQueueOpen(false)} />
      <HelpSupportModal open={helpOpen} variant="obsidian" onClose={() => setHelpOpen(false)} />
      <EmergencyModal open={emergencyOpen} variant="obsidian" onClose={() => setEmergencyOpen(false)} />
    </div>
  );
};
