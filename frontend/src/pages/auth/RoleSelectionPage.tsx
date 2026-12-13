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
import { Department, Doctor, PublicQueueBoardResponse } from '../../types/careflow';
import { isNativeApkApp } from '../../utils/platform';
import { PublicQueueBoardModal } from '../../components/common/PublicQueueBoardModal';
import { EmergencyModal, HelpSupportModal } from '../../components/common/CareFlowModals';
import { ReceptionHeroIllustration } from '../../components/common/ReceptionHeroIllustration';
import { MobileAppRoleLanding } from '../../components/common/MobileAppRoleLanding';
import { WebsiteLandingSections } from '../../components/common/WebsiteLandingSections';

type FlowStep = 'patient' | 'receptionist' | 'queue' | 'doctor';
type TopNavKey = 'overview' | 'workflow' | 'ai-care' | 'physicians' | 'faq';

export const RoleSelectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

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

  const isApkShell = useMemo(() => isNativeApkApp(), []);

  // Sync live OPD queue, specialties, and doctors silently from backend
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

  // Live animated ECG waveform on HTML5 Canvas + subtle 71-73 BPM tick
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

      ctx.beginPath();
      for (let x = 0; x <= width; x += 2) {
        const y = midY + ecgSample((x % cyclePx) / cyclePx) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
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
        ctx.strokeStyle = `rgba(34, 211, 238, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }

      const headY = midY + ecgSample((headX % cyclePx) / cyclePx) * amp;
      const glow = ctx.createRadialGradient(headX, headY, 0, headX, headY, 12);
      glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
      glow.addColorStop(0.3, 'rgba(103, 232, 249, 0.9)');
      glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(headX, headY, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX, headY, 2.8, 0, Math.PI * 2);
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

  // Inside Android APK / Capacitor standalone shell -> dedicated mobile app role view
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

  // Derive synced telemetry card copy from live queue board (graceful fallback when empty)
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
      iconClass: 'from-blue-500/85 to-sky-600/85 border-blue-300/35 shadow-[0_0_16px_rgba(59,130,246,0.4)]',
      arrowClass: 'bg-blue-500/20 border-blue-400/35 text-blue-200',
      borderGrad: 'linear-gradient(135deg, rgba(59,130,246,0.85), rgba(56,189,248,0.45))',
      shadow: '0 10px 28px rgba(59,130,246,0.22)',
      onClick: () => navigate('/patient/login'),
    },
    {
      title: 'Doctor',
      subtitle: 'Treat patients, consultations, clinical notes & prescriptions',
      icon: Stethoscope,
      iconClass: 'from-violet-500/85 to-purple-700/85 border-purple-300/35 shadow-[0_0_16px_rgba(168,85,247,0.4)]',
      arrowClass: 'bg-purple-500/20 border-purple-400/35 text-purple-200',
      borderGrad: 'linear-gradient(135deg, rgba(168,85,247,0.85), rgba(129,140,248,0.45))',
      shadow: '0 10px 28px rgba(168,85,247,0.22)',
      onClick: () => navigate('/staff/login?role=doctor'),
    },
    {
      title: 'Receptionist',
      subtitle: 'Patient registration, token generation, triage & doctor availability',
      icon: Headphones,
      iconClass: 'from-cyan-500/80 to-teal-600/85 border-cyan-300/35 shadow-[0_0_16px_rgba(34,211,238,0.4)]',
      arrowClass: 'bg-cyan-500/20 border-cyan-400/35 text-cyan-200',
      borderGrad: 'linear-gradient(135deg, rgba(34,211,238,0.88), rgba(20,184,166,0.48))',
      shadow: '0 10px 28px rgba(34,211,238,0.22)',
      onClick: () => navigate('/staff/login?role=receptionist'),
    },
    {
      title: 'Admin',
      subtitle: 'Review and approve professional accounts',
      icon: UserCog,
      iconClass: 'from-amber-600/80 to-stone-700/85 border-amber-300/35 shadow-[0_0_16px_rgba(245,158,11,0.34)]',
      arrowClass: 'bg-amber-500/20 border-amber-400/35 text-amber-200',
      borderGrad: 'linear-gradient(135deg, rgba(245,158,11,0.82), rgba(180,83,9,0.45))',
      shadow: '0 10px 28px rgba(245,158,11,0.2)',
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
    <div className="careflow-landing-root relative flex min-h-screen flex-col selection:bg-cyan-500/30 selection:text-cyan-100">
      {/* AMBIENT RADIAL ORBS & SWEEPING LUMINOUS RIBBON WAVES */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-28 left-1/4 h-[520px] w-[520px] rounded-full bg-indigo-600/20 blur-[130px]" />
        <div className="absolute top-1/3 left-[18%] h-[420px] w-[420px] rounded-full bg-cyan-500/12 blur-[120px]" />
        <div className="absolute -top-16 right-[-4%] h-[560px] w-[560px] rounded-full bg-purple-600/25 blur-[140px]" />
        <div className="absolute right-[12%] bottom-[-12%] h-[480px] w-[480px] rounded-full bg-blue-600/20 blur-[130px]" />

        <svg
          className="absolute inset-0 h-full w-full object-cover opacity-80"
          viewBox="0 0 1600 960"
          preserveAspectRatio="xMidYMid slice"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="waveCyanIndigo" x1="0%" y1="0%" x2="100%" y2="85%">
              <stop offset="0%" stopColor="#a855f7" stopOpacity="0" />
              <stop offset="28%" stopColor="#3b82f6" stopOpacity="0.34" />
              <stop offset="56%" stopColor="#00d2ff" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="waveVioletRight" x1="15%" y1="100%" x2="95%" y2="0%">
              <stop offset="0%" stopColor="#00d2ff" stopOpacity="0" />
              <stop offset="45%" stopColor="#4f46e5" stopOpacity="0.26" />
              <stop offset="75%" stopColor="#a855f7" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="ribbonStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a855f7" stopOpacity="0" />
              <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.55" />
              <stop offset="70%" stopColor="#818cf8" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#c084fc" stopOpacity="0" />
            </linearGradient>
            <filter id="waveBlur" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>

          <path
            d="M 180,-80 C 420,90 560,210 1040,180 C 1280,165 1480,80 1680,-40 L 1680,140 C 1420,250 1160,275 880,235 C 550,188 370,70 110,-60 Z"
            fill="url(#waveCyanIndigo)"
            filter="url(#waveBlur)"
          />
          <path
            d="M 240,-50 C 480,120 650,215 1060,192 C 1300,178 1480,95 1660,-15"
            fill="none"
            stroke="url(#ribbonStroke)"
            strokeWidth="1.6"
            opacity="0.85"
          />
          <path
            d="M 290,-55 C 520,105 680,198 1070,178 C 1305,165 1485,85 1650,-22"
            fill="none"
            stroke="url(#ribbonStroke)"
            strokeWidth="0.9"
            opacity="0.55"
          />
          <path
            d="M 195,-45 C 445,138 630,232 1055,208 C 1295,194 1478,110 1665,2"
            fill="none"
            stroke="url(#ribbonStroke)"
            strokeWidth="0.9"
            opacity="0.45"
          />

          <path
            d="M 960,1020 C 1180,820 1320,620 1480,380 C 1545,282 1600,190 1660,120 L 1660,340 C 1560,470 1450,650 1280,860 C 1220,934 1170,985 1120,1020 Z"
            fill="url(#waveVioletRight)"
            filter="url(#waveBlur)"
          />
          <path
            d="M 1080,990 C 1290,790 1425,580 1630,240"
            fill="none"
            stroke="url(#ribbonStroke)"
            strokeWidth="1.4"
            opacity="0.65"
          />
          <path
            d="M 1135,995 C 1330,805 1460,605 1645,290"
            fill="none"
            stroke="url(#ribbonStroke)"
            strokeWidth="0.9"
            opacity="0.45"
          />
          <path
            d="M 1030,985 C 1240,775 1390,555 1615,190"
            fill="none"
            stroke="url(#ribbonStroke)"
            strokeWidth="0.8"
            opacity="0.35"
          />
        </svg>
      </div>

      {/* 1. CLEAN STICKY TOP WEBSITE NAVBAR (Replaces dashboard left rail) */}
      <header className="sticky top-0 z-30 border-b border-slate-700/35 bg-[#050b19]/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
              <svg
                className="h-9 w-9 drop-shadow-[0_0_10px_rgba(34,211,238,0.75)]"
                viewBox="0 0 36 36"
                fill="none"
              >
                <defs>
                  <linearGradient id="logoCrossGrad" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#67e8f9" />
                    <stop offset="0.55" stopColor="#22d3ee" />
                    <stop offset="1" stopColor="#3b82f6" />
                  </linearGradient>
                </defs>
                <path
                  d="M14.5 5.5C14.5 4.11929 15.6193 3 17 3H19C20.3807 3 21.5 4.11929 21.5 5.5V14.5H30.5C31.8807 14.5 33 15.6193 33 17V19C33 20.3807 31.8807 21.5 30.5 21.5H21.5V30.5C21.5 31.8807 20.3807 33 19 33H17C15.6193 33 14.5 31.8807 14.5 30.5V21.5H5.5C4.11929 21.5 3 20.3807 3 19V17C3 15.6193 4.11929 14.5 5.5 14.5H14.5V5.5Z"
                  stroke="url(#logoCrossGrad)"
                  strokeWidth="2.6"
                  fill="rgba(34,211,238,0.12)"
                />
              </svg>
            </div>
            <div className="leading-tight">
              <div className="text-[17px] font-bold tracking-tight text-white">CareFlow</div>
              <div className="hidden text-[11px] font-medium text-slate-400 sm:block">
                Smart Reception &amp; Patient Flow
              </div>
            </div>
          </div>

          <nav className="hidden items-center gap-1 rounded-full border border-slate-700/50 bg-[#091228]/70 px-2 py-1 md:flex" aria-label="Website navigation">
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
                      ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  {navItem.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800/70 hover:text-white"
            >
              Support
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-400/35 bg-rose-500/10 px-3 text-[11px] font-bold tracking-wide text-rose-200 backdrop-blur-md transition hover:border-rose-400/60 hover:bg-rose-500/20 sm:h-10 sm:gap-2 sm:px-3.5 sm:text-xs"
            >
              <span className="h-2 w-2 rounded-full bg-rose-400 animate-pulse" />
              <AlertTriangle className="h-3.5 w-3.5 text-rose-400 sm:hidden" />
              <span className="hidden sm:inline">Emergency 108</span>
              <span className="sm:hidden">108</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/patient/login?redirect=book')}
              className="btn-sheen group inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-cyan-300/40 bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 pl-3 pr-1.5 text-[11.5px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_26px_-8px_rgba(34,211,238,0.58)] transition hover:brightness-110 active:scale-[0.98] sm:h-10 sm:gap-2.5 sm:pl-4 sm:text-xs"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 text-cyan-100" />
              <span className="tracking-wide">Book Now</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white transition-all duration-300 group-hover:scale-105 group-hover:bg-white/25 sm:h-7 sm:w-7">
                <ArrowUpRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  strokeWidth={2.4}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN WEBSITE COLUMN (Hero Above-the-Fold Split + Scrollable Hospital Sections) */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
        <main
          id="hero-top"
          className="flex flex-col items-stretch gap-5 lg:min-h-[calc(100vh-5.5rem)] lg:flex-row lg:gap-8"
        >
        {/* LEFT / CENTER STAGE */}
        <section className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
          {/* 3. HERO HEADER & PROCESS STEPPER */}
          <div className="mt-1 lg:mt-2">
            <p className="mb-1.5 text-[11px] font-semibold tracking-[0.22em] text-slate-300/80 uppercase sm:text-xs">
              GOOD TO SEE YOU BACK,
            </p>
            <h1 className="text-3xl leading-[1.12] font-extrabold tracking-tight sm:text-4xl xl:text-[44px]">
              <span className="text-white">CareFlow </span>
              <span className="hero-gradient-text">Reception</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-300/80 sm:text-[15px]">
              Manage patients, queue, and appointments — all in one place.
            </p>

            <div className="mt-5 flex justify-center">
              <div
                className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-cyan-400/25 bg-[#0a1632]/75 px-3 py-1.5 text-xs font-medium text-slate-300 shadow-[0_0_24px_rgba(56,189,248,0.12)] backdrop-blur-md sm:gap-1.5 sm:px-4"
                role="tablist"
                aria-label="Patient flow steps"
              >
                <span className="mr-1 flex items-center text-cyan-300">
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
                    {idx > 0 && <span className="text-slate-500 select-none">›</span>}
                    <button
                      type="button"
                      onClick={() => triggerStepPulse(s.id)}
                      className={`step-btn rounded-full px-2.5 py-1 ${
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

          {/* 5. CENTRAL RECEPTION ILLUSTRATION STAGE + 3 FLOATING GLASS CARDS */}
          <div className="relative my-1 flex min-h-[320px] w-full flex-1 flex-col justify-center sm:min-h-[350px] lg:min-h-[360px]">
            <div className="relative mx-auto w-full max-w-[760px]">
              {/* Card A: QUEUE BOARD */}
              <div
                onClick={() => setQueueOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setQueueOpen(true)}
                className={`glass-card card-queue float-a mb-3 w-full cursor-pointer rounded-2xl p-4 sm:absolute sm:top-0 sm:left-0 sm:mb-0 sm:w-[272px] sm:p-[18px] md:w-[292px] z-20 ${
                  pulsedIds.has('cardQueue') ? 'pulse-focus' : ''
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/20 text-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.4)]">
                      <Monitor className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[11px] font-bold tracking-wider text-white uppercase">
                      QUEUE BOARD
                    </span>
                  </div>
                  <span className="rounded-full border border-sky-400/30 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-sky-200 uppercase">
                    COUNTER 02
                  </span>
                </div>

                <div className="text-[10px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
                  NOW SERVING
                </div>

                <div className="mt-0.5 mb-3 flex items-baseline gap-3">
                  <span className="neon-token text-3xl leading-none font-extrabold tracking-tight sm:text-[34px]">
                    {activeToken}
                  </span>
                  <span className="truncate text-[13px] font-medium text-slate-100">
                    {activeDoctor}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-700/40 pt-2">
                  <span className="text-[11px] font-medium text-slate-300">{nextTokensText}</span>
                  <span className="rounded-full border border-cyan-400/35 bg-blue-600/30 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200 shadow-[0_0_12px_rgba(56,189,248,0.2)]">
                    Wait ~ {activeWait}
                  </span>
                </div>
              </div>

              {/* Card B: TOKEN ISSUED */}
              <div
                className={`glass-card card-token float-b mb-3 w-full rounded-2xl p-3.5 sm:absolute sm:top-5 sm:right-2 sm:mb-0 sm:w-[270px] sm:p-4 md:w-[286px] z-20 ${
                  pulsedIds.has('cardToken') ? 'pulse-focus' : ''
                }`}
              >
                <span className="absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-[#042f2e] shadow-[0_0_12px_rgba(52,211,153,0.75)]">
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
                <div className="flex items-center gap-3.5 pr-5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 shadow-[0_0_20px_rgba(34,211,238,0.45)]">
                    <QrCode className="h-6 w-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold tracking-[0.14em] text-cyan-300 uppercase">
                      TOKEN ISSUED
                    </div>
                    <div className="mt-0.5 truncate text-sm font-bold text-white">
                      #{activeToken} • Check-In
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-300/80">
                      Receptionist Verified • Queue Assigned
                    </div>
                  </div>
                </div>
              </div>

              {/* Layered SVG Reception Desk Scene */}
              <ReceptionHeroIllustration pulsedIds={pulsedIds} />

              {/* Card C: APPOINTMENT */}
              <div
                className={`glass-card card-appointment float-c mt-2 w-full rounded-2xl p-3.5 sm:absolute sm:right-6 sm:bottom-0 sm:mt-0 sm:w-[308px] sm:p-4 md:w-[330px] z-20 ${
                  pulsedIds.has('cardAppointment') ? 'pulse-focus' : ''
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 shadow-[0_0_20px_rgba(16,185,129,0.45)]">
                    <Calendar className="h-6 w-6 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold tracking-[0.14em] text-teal-300 uppercase">
                        APPOINTMENT
                      </span>
                      <span className="shrink-0 text-xs font-bold text-white">10:30 AM</span>
                    </div>
                    <div className="mt-0.5 truncate text-[15px] font-bold text-white">
                      {activeDoctor}
                    </div>
                    <div className="truncate text-[11px] text-slate-300/80">{activeDept}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 6. BOTTOM CLINICAL TELEMETRY BAR */}
          <div className="flex w-full items-center justify-between gap-3 rounded-2xl border border-cyan-500/20 bg-[#081226]/75 px-4 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:gap-5 sm:px-5 sm:py-3">
            <div className="flex shrink-0 items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-teal-400/40 bg-teal-500/15 text-emerald-300 shadow-[0_0_16px_rgba(20,184,166,0.3)]">
                <HeartPulse className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <div className="text-sm font-bold text-emerald-300 tabular-nums sm:text-[15px]">
                  {bpm} BPM
                </div>
                <div className="text-[9px] font-semibold tracking-[0.14em] text-slate-400 uppercase sm:text-[10px]">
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

            <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-sky-400/30 bg-slate-800/70 px-3 py-1 text-[10px] font-bold tracking-wider text-slate-200 uppercase sm:inline-flex">
              <CheckCircle2 className="h-3.5 w-3.5 text-sky-400" />
              <span>SYNCED</span>
            </div>
          </div>
        </section>

        {/* 7. RIGHT FLOATING ROLE SELECTION PANEL */}
        <aside className="flex w-full shrink-0 flex-col justify-center lg:w-[36%] lg:max-w-[468px]">
          <div className="role-panel flex w-full flex-col justify-between gap-4 p-5 sm:p-6 lg:my-auto">
            {/* Top Row: Mini Brand + Live Queue + Copy Link */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <svg className="h-7 w-7 drop-shadow-[0_0_8px_rgba(34,211,238,0.7)]" viewBox="0 0 36 36" fill="none">
                  <defs>
                    <linearGradient id="panelLogoCrossGrad" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#67e8f9" />
                      <stop offset="0.55" stopColor="#22d3ee" />
                      <stop offset="1" stopColor="#3b82f6" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M14.5 5.5C14.5 4.11929 15.6193 3 17 3H19C20.3807 3 21.5 4.11929 21.5 5.5V14.5H30.5C31.8807 14.5 33 15.6193 33 17V19C33 20.3807 31.8807 21.5 30.5 21.5H21.5V30.5C21.5 31.8807 20.3807 33 19 33H17C15.6193 33 14.5 31.8807 14.5 30.5V21.5H5.5C4.11929 21.5 3 20.3807 3 19V17C3 15.6193 4.11929 14.5 5.5 14.5H14.5V5.5Z"
                    stroke="url(#panelLogoCrossGrad)"
                    strokeWidth="2.8"
                    fill="rgba(34,211,238,0.12)"
                  />
                </svg>
                <span className="text-[15px] font-bold tracking-tight text-white">CareFlow</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQueueOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-100 shadow-[0_0_16px_rgba(99,102,241,0.22)] transition-all hover:border-cyan-400/50 hover:bg-indigo-500/30"
                >
                  <Radio className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Live Queue</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPortalLink}
                  title="Copy portal link"
                  aria-label="Copy portal link"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-600/40 bg-slate-800/55 text-slate-300 transition-all hover:border-cyan-400/50 hover:text-cyan-300"
                >
                  <Link2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Greeting & Heading */}
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-sky-400">Good to see you.</p>
              <h2 className="text-2xl leading-[1.18] font-extrabold tracking-tight text-white sm:text-[28px]">
                Choose how you want
                <br />
                to continue
              </h2>
              <p className="mt-2 text-xs text-slate-300/75 sm:text-[13px]">
                Your personalized hospital experience starts here.
              </p>
            </div>

            {/* Security Banner */}
            <div className="security-banner flex items-center gap-3 rounded-xl px-4 py-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-cyan-300" />
              <span className="text-xs font-semibold text-slate-100">
                Secure access for every member of your care team.
              </span>
            </div>

            {/* 4 Role Cards */}
            <div>
              <div className="mb-2.5 text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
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
                      style={
                        {
                          '--role-border': r.borderGrad,
                          '--role-shadow': r.shadow,
                        } as React.CSSProperties
                      }
                    >
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br text-white ${r.iconClass}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] leading-tight font-bold text-white">
                          {r.title}
                        </div>
                        <div className="mt-1 text-[11px] leading-snug text-slate-300/75">
                          {r.subtitle}
                        </div>
                      </div>
                      <span
                        className={`role-arrow relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border backdrop-blur-md group-hover:border-white/35 ${r.arrowClass}`}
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

            <div className="pt-1 text-center text-[10px] font-semibold tracking-[0.22em] text-slate-400/90 uppercase">
              SMART CARE &nbsp;•&nbsp; BETTER EXPERIENCE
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

      <PublicQueueBoardModal open={queueOpen} onClose={() => setQueueOpen(false)} />
      <HelpSupportModal open={helpOpen} variant="obsidian" onClose={() => setHelpOpen(false)} />
      <EmergencyModal open={emergencyOpen} variant="obsidian" onClose={() => setEmergencyOpen(false)} />
    </div>
  );
};
