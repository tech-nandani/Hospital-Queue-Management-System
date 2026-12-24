import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Headphones,
  HeartPulse,
  Layers,
  Link2,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  UserCog,
  Users,
  Volume2,
  VolumeX,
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

interface HeroVideoChapter {
  id: number;
  label: string;
  step: FlowStep;
  seekSec: number;
  cards: string[];
  syncRolesPanel?: boolean;
}

const HERO_VIDEO_CHAPTERS: HeroVideoChapter[] = [
  { id: 1, label: '01 • Outpatient System', step: 'patient', seekSec: 0.4, cards: ['cardToken'] },
  { id: 2, label: '02 • AI Triage & Token', step: 'patient', seekSec: 3.4, cards: ['cardToken'] },
  { id: 3, label: '03 • Reception Desk', step: 'receptionist', seekSec: 7.8, cards: ['cardToken', 'cardQueue'] },
  { id: 4, label: '04 • Vitals & Live Queue', step: 'queue', seekSec: 12.2, cards: ['cardQueue'] },
  { id: 5, label: '05 • Doctor Consult & e-Rx', step: 'doctor', seekSec: 14.0, cards: ['cardAppointment'] },
  { id: 6, label: '06 • Unified Portals', step: 'doctor', seekSec: 17.0, cards: ['cardQueue', 'cardAppointment'], syncRolesPanel: true },
];

const STEP_TO_VIDEO_CHAPTER: Record<FlowStep, HeroVideoChapter> = {
  patient: HERO_VIDEO_CHAPTERS[1],
  receptionist: HERO_VIDEO_CHAPTERS[2],
  queue: HERO_VIDEO_CHAPTERS[3],
  doctor: HERO_VIDEO_CHAPTERS[4],
};

function getChapterForTime(sec: number): HeroVideoChapter {
  if (sec < 2.8) return HERO_VIDEO_CHAPTERS[0];
  if (sec < 6.8) return HERO_VIDEO_CHAPTERS[1];
  if (sec < 11.8) return HERO_VIDEO_CHAPTERS[2];
  if (sec < 13.7) return HERO_VIDEO_CHAPTERS[3];
  if (sec < 16.4) return HERO_VIDEO_CHAPTERS[4];
  return HERO_VIDEO_CHAPTERS[5];
}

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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoChapterRef = useRef<HeroVideoChapter>(HERO_VIDEO_CHAPTERS[0]);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoMuted, setVideoMuted] = useState(true);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoChapter, setVideoChapter] = useState<HeroVideoChapter>(HERO_VIDEO_CHAPTERS[0]);
  const [loopVeilActive, setLoopVeilActive] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [showVectorFallback, setShowVectorFallback] = useState(false);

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

    // Synchronize the hero reel directly to the clicked workflow phase
    const targetChapter = STEP_TO_VIDEO_CHAPTER[step];
    videoChapterRef.current = targetChapter;
    setVideoChapter(targetChapter);
    const vid = videoRef.current;
    if (vid && !videoFailed && !showVectorFallback) {
      try {
        vid.currentTime = targetChapter.seekSec;
        if (vid.paused && typeof vid.play === 'function') {
          vid.play()?.catch?.(() => undefined);
          setVideoPlaying(true);
        }
      } catch {
        // Ignore seek restrictions before metadata load
      }
    }
  };

  const handleVideoTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const dur = vid.duration && Number.isFinite(vid.duration) ? vid.duration : 20;
    const cur = vid.currentTime || 0;
    setVideoProgress(Math.min(100, Math.max(0, (cur / dur) * 100)));

    // Smooth cross-dissolve curtain over the 20s -> 0s loop seam
    const nearSeam = cur >= dur - 0.42 || (cur > 0 && cur <= 0.28);
    setLoopVeilActive(nearSeam);

    const matched = getChapterForTime(cur);
    if (matched.id !== videoChapterRef.current.id) {
      videoChapterRef.current = matched;
      setVideoChapter(matched);
      setActiveStep(matched.step);
    }
  };

  const handleToggleVideoPlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play()?.catch?.(() => undefined);
      setVideoPlaying(true);
    } else {
      vid.pause();
      setVideoPlaying(false);
    }
  };

  const handleToggleVideoMute = () => {
    const vid = videoRef.current;
    const nextMuted = !videoMuted;
    setVideoMuted(nextMuted);
    if (vid) {
      vid.muted = nextMuted;
    }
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
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <CareFlowCrossLogo uid="landing_hdr" className="h-8 w-8 sm:h-9 sm:w-9" />
            <div className="leading-tight">
              <div className="whitespace-nowrap text-[15px] font-extrabold tracking-tight text-[#0F2438] sm:text-[17px] dark:text-white">
                CareFlow
              </div>
              <div className="hidden whitespace-nowrap text-[11px] font-medium text-[#5A7288] xl:block dark:text-slate-400">
                Smart Reception &amp; Patient Flow
              </div>
            </div>
          </div>

          <nav
            className="hidden items-center gap-1 whitespace-nowrap rounded-full border border-[#D8E2E9] bg-[#EEF3F6]/90 px-2 py-1 lg:flex dark:border-slate-700/70 dark:bg-[#0F1B28]/85"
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <ThemeToggleButton className="max-sm:h-8 max-sm:w-8 max-sm:px-0" />

            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-2.5 text-[10.5px] font-bold tracking-wide text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 sm:h-10 sm:gap-2 sm:px-3.5 sm:text-xs dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:border-rose-400/60 dark:hover:bg-rose-500/25"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse sm:h-2 sm:w-2 dark:bg-rose-400" />
              <AlertTriangle className="h-3 w-3 text-rose-600 sm:hidden dark:text-rose-400" />
              <span className="hidden sm:inline">Emergency 108</span>
              <span className="sm:hidden">108</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/patient/login?redirect=book')}
              className="btn-sheen group inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0F766E] pl-2.5 pr-1 text-[11px] font-bold text-white shadow-sm transition hover:bg-[#115E59] active:scale-[0.98] sm:h-10 sm:gap-2.5 sm:pl-4 sm:pr-1.5 sm:text-xs dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
            >
              <Calendar className="hidden h-3.5 w-3.5 shrink-0 text-teal-100 sm:block" />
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
      <div className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-3.5 py-3 sm:px-6 lg:px-8 lg:py-4">
        <main
          id="hero-top"
          className="flex flex-col items-stretch gap-5 lg:min-h-[calc(100vh-5rem)] lg:flex-row lg:gap-8"
        >
          {/* LEFT / CENTER STAGE */}
          <section className="flex min-w-0 flex-1 flex-col justify-between gap-2">
            <div>
              <p className="mb-1 text-[10.5px] font-bold tracking-[0.22em] text-[#0F766E] uppercase sm:text-xs dark:text-teal-300">
                HOSPITAL OUTPATIENT SYSTEM
              </p>
              <h1 className="text-[28px] leading-[1.12] font-extrabold tracking-tight sm:text-4xl xl:text-[42px]">
                <span className="text-[#0F2438] dark:text-white">CareFlow </span>
                <span className="hero-gradient-text">Reception</span>
              </h1>
              <p className="mt-1.5 max-w-xl text-xs text-[#334E68] sm:text-sm dark:text-slate-300">
                Manage patients, live OPD queue, vitals triage, and consultations — cleanly unified for every clinical team.
              </p>

              <div className="mt-3 flex justify-center">
                <div
                  className="no-scrollbar inline-flex max-w-full flex-nowrap items-center justify-center gap-0.5 overflow-x-auto rounded-full border border-[#D8E2E9] bg-white px-2 py-1 text-[11px] font-medium shadow-xs sm:gap-1.5 sm:px-4 sm:py-1.5 sm:text-xs dark:border-slate-700/75 dark:bg-[#13202F]"
                  role="tablist"
                  aria-label="Patient flow steps"
                >
                  <span className="mr-0.5 hidden items-center text-[#0F766E] sm:flex dark:text-teal-300">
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
                        className={`step-btn shrink-0 rounded-full px-2 py-0.5 font-semibold sm:px-2.5 sm:py-1 ${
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

            {/* CENTRAL HERO MOTION SHOWCASE STAGE */}
            <div className="my-1 flex w-full flex-1 flex-col justify-center">
              {!videoFailed && !showVectorFallback ? (
                <div className="hero-video-stage group relative mx-auto aspect-video w-full max-w-[680px] overflow-hidden rounded-2xl xl:max-w-[760px]">
                  <video
                    ref={videoRef}
                    src="/videos/careflow-hero.mp4"
                    autoPlay
                    muted={videoMuted}
                    loop
                    playsInline
                    preload="metadata"
                    aria-label="CareFlow Hospital Outpatient Platform Showcase Video"
                    onTimeUpdate={handleVideoTimeUpdate}
                    onPlay={() => setVideoPlaying(true)}
                    onPause={() => setVideoPlaying(false)}
                    onError={() => setVideoFailed(true)}
                    className="block h-full w-full object-cover dark:brightness-[0.94] dark:contrast-[1.03]"
                  />

                  {/* Smooth seamless seam-smoothing loop curtain */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
                      loopVeilActive ? 'opacity-90' : 'opacity-0'
                    }`}
                    style={{ background: 'var(--cf-canvas)' }}
                  />

                  {/* Top-left subtle live synced chapter pill */}
                  <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 rounded-full border border-[#D8E2E9]/90 bg-white/85 px-2.5 py-1 text-[10px] font-bold text-[#0F2438] shadow-xs backdrop-blur-md transition-opacity duration-200 dark:border-slate-700/80 dark:bg-[#0B131C]/80 dark:text-slate-100">
                    <span className="dot-live h-1.5 w-1.5 rounded-full bg-[#0F766E] dark:bg-teal-400" />
                    <span>{videoChapter.label}</span>
                  </div>

                  {/* Top-right compact playback & stage controls */}
                  <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleVideoPlay}
                      aria-label={videoPlaying ? 'Pause hero video' : 'Play hero video'}
                      title={videoPlaying ? 'Pause video' : 'Play video'}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D8E2E9]/90 bg-white/85 text-[#0F2438] shadow-xs backdrop-blur-md transition hover:border-[#0F766E]/50 hover:text-[#0F766E] dark:border-slate-700/80 dark:bg-[#0B131C]/80 dark:text-slate-200 dark:hover:border-teal-400/50 dark:hover:text-teal-300"
                    >
                      {videoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleVideoMute}
                      aria-label={videoMuted ? 'Unmute hero video sound' : 'Mute hero video sound'}
                      title={videoMuted ? 'Unmute sound effects' : 'Mute sound'}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D8E2E9]/90 bg-white/85 text-[#0F2438] shadow-xs backdrop-blur-md transition hover:border-[#0F766E]/50 hover:text-[#0F766E] dark:border-slate-700/80 dark:bg-[#0B131C]/80 dark:text-slate-200 dark:hover:border-teal-400/50 dark:hover:text-teal-300"
                    >
                      {videoMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowVectorFallback(true)}
                      title="Switch to interactive vector diagram"
                      className="hidden items-center gap-1 rounded-full border border-[#D8E2E9]/90 bg-white/85 px-2.5 py-1 text-[10px] font-bold text-[#334E68] shadow-xs backdrop-blur-md transition hover:border-[#0F766E]/50 hover:text-[#0F766E] sm:inline-flex dark:border-slate-700/80 dark:bg-[#0B131C]/80 dark:text-slate-200 dark:hover:border-teal-400/50 dark:hover:text-teal-300"
                    >
                      <Layers className="h-3 w-3" />
                      <span>3D Scene</span>
                    </button>
                  </div>

                  {/* Subtle synced progress scrub indicator along bottom rim */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2.5px] bg-slate-900/10 dark:bg-white/10"
                  >
                    <div
                      className="h-full bg-[#0F766E] transition-[width] duration-200 ease-linear dark:bg-teal-400"
                      style={{ width: `${videoProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="relative mx-auto w-full max-w-[740px]">
                  <div className="flex justify-end pb-1">
                    <button
                      type="button"
                      onClick={() => {
                        setVideoFailed(false);
                        setShowVectorFallback(false);
                        videoChapterRef.current = HERO_VIDEO_CHAPTERS[0];
                        setVideoChapter(HERO_VIDEO_CHAPTERS[0]);
                        setActiveStep('patient');
                        setVideoProgress(0);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/30 bg-[#0F766E]/10 px-3 py-1 text-[11px] font-bold text-[#0F766E] transition hover:bg-[#0F766E]/18 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Play Motion Video</span>
                    </button>
                  </div>
                  <ReceptionHeroIllustration pulsedIds={pulsedIds} />
                </div>
              )}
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
            <div
              className={`role-panel flex w-full flex-col justify-between gap-4 p-5 sm:p-6 lg:my-auto ${
                videoChapter.syncRolesPanel ? 'is-video-synced' : ''
              }`}
            >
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
