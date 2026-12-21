import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { ThemeToggleButton } from '../common/ThemeToggleButton';

export interface TelemetryFlowStep {
  id: string;
  label: string;
  caption?: string;
  highlightTarget?: 'ecg' | 'card1' | 'card2' | null;
}

export interface TelemetryCard1Config {
  eyebrow: string;
  eyebrowClassName?: string;
  rightIcon: React.ReactNode;
  heading: React.ReactNode;
  headingBumpKey?: string | number;
  subline: React.ReactNode;
  metaPills?: Array<{ label: string; className?: string }>;
  footer: React.ReactNode;
}

export interface TelemetryCard2Config {
  eyebrow: string;
  eyebrowClassName?: string;
  rightIcon: React.ReactNode;
  title: React.ReactNode;
  featureLine: React.ReactNode;
  footer: React.ReactNode;
}

export interface ObsidianAuthLayoutProps {
  children: React.ReactNode;
  accent?: 'cyan' | 'indigo';
  leftColClassName?: string;
  rightColClassName?: string;
  stickyRight?: boolean;
  mobileStrip: {
    leftCode: string;
    middleText: string;
    rightText: string;
    badgeLabel: string;
    sticky?: boolean;
  };
  rightHeaderSubtitle: string;
  rightEyebrow?: string;
  rightHeadline: React.ReactNode;
  rightSubtitle: string;
  card1: TelemetryCard1Config;
  card2: TelemetryCard2Config;
  flowSteps?: TelemetryFlowStep[];
  defaultStepIndex?: number;
  controlledStepIndex?: number;
  showStepCaption?: boolean;
  perkChips?: Array<{ label: string; dotClassName: string }>;
  externalPulseTarget?: 'ecg' | 'card1' | 'card2' | null;
}

const DEFAULT_FLOW_STEPS: TelemetryFlowStep[] = [
  {
    id: 'patient',
    label: 'PATIENT',
    caption: 'Sign in securely to book slots, view queue status, or consult AI Care.',
    highlightTarget: null,
  },
  {
    id: 'reception',
    label: 'RECEPTION',
    caption: 'Instant QR verification and vitals triage synced with front-desk telemetry.',
    highlightTarget: 'ecg',
  },
  {
    id: 'queue',
    label: 'LIVE QUEUE',
    caption: 'Token #A-104 is tracked in real time with ML wait-time predictions.',
    highlightTarget: 'card1',
  },
  {
    id: 'doctor',
    label: 'DOCTOR CARE',
    caption: 'Assigned directly to Dr. Vikram Sen (Cardiology & OPD) for consultation.',
    highlightTarget: 'card2',
  },
];

const BPM_PATTERN = [72, 73, 72, 71, 72, 72, 73, 71];

function sampleEcgWave(t: number): number {
  const x = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
  if (x >= 0.14 && x < 0.22) {
    return -0.14 * Math.sin(((x - 0.14) / 0.08) * Math.PI);
  }
  if (x >= 0.27 && x < 0.295) {
    return 0.16 * ((x - 0.27) / 0.025);
  }
  if (x >= 0.295 && x < 0.335) {
    return 0.16 - 1.12 * Math.sin(((x - 0.295) / 0.04) * Math.PI);
  }
  if (x >= 0.335 && x < 0.37) {
    return 0.24 * Math.sin(((x - 0.335) / 0.035) * Math.PI);
  }
  if (x >= 0.48 && x < 0.62) {
    return -0.25 * Math.sin(((x - 0.48) / 0.14) * Math.PI);
  }
  return 0;
}

export const ObsidianAuthLayout: React.FC<ObsidianAuthLayoutProps> = ({
  children,
  accent = 'cyan',
  leftColClassName = 'lg:col-span-6 xl:col-span-5',
  rightColClassName = 'lg:col-span-6 xl:col-span-7',
  stickyRight = true,
  mobileStrip,
  rightHeaderSubtitle,
  rightEyebrow,
  rightHeadline,
  rightSubtitle,
  card1,
  card2,
  flowSteps = DEFAULT_FLOW_STEPS,
  defaultStepIndex = 2,
  controlledStepIndex,
  showStepCaption = false,
  perkChips,
  externalPulseTarget = null,
}) => {
  const [internalStep, setInternalStep] = useState(defaultStepIndex);
  const [cyclePaused, setCyclePaused] = useState(false);
  const [bpmIdx, setBpmIdx] = useState(0);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { isDark } = useTheme();
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  useEffect(() => {
    if (typeof controlledStepIndex === 'number') {
      setInternalStep(controlledStepIndex);
    }
  }, [controlledStepIndex]);

  useEffect(() => {
    if (cyclePaused) return;
    const timer = window.setInterval(() => {
      setInternalStep((prev) => (prev + 1) % flowSteps.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [cyclePaused, flowSteps.length]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBpmIdx((prev) => (prev + 1) % BPM_PATTERN.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const wrap = canvasWrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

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

    const resize = () => {
      if (!wrap || !canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = wrap.getBoundingClientRect();
      width = rect.width || 560;
      height = rect.height || 96;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawGrid = () => {
      if (!ctx) return;
      ctx.strokeStyle = isDarkRef.current ? 'rgba(148, 179, 198, 0.08)' : 'rgba(15, 41, 66, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const step = 22;
      for (let x = step; x < width; x += step) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let y = step; y < height; y += step) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();
    };

    const renderFrame = () => {
      if (!ctx) return;
      if (width > 0 && height > 0) {
        const dark = isDarkRef.current;
        ctx.clearRect(0, 0, width, height);
        drawGrid();

        const midY = height * 0.54;
        const amp = height * 0.39;
        const cyclePx = Math.max(145, Math.min(200, width * 0.33));

        ctx.beginPath();
        for (let x = 0; x <= width; x += 2) {
          const y = midY + sampleEcgWave((x % cyclePx) / cyclePx) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = dark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(15, 118, 110, 0.16)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        const trailLen = Math.min(240, width * 0.52);
        for (let i = 0; i < trailLen; i += 2) {
          const x1 = headX - i;
          const x2 = x1 - 2;
          if (x1 < 0 || x2 < 0) continue;
          const ratio = 1 - i / trailLen;
          const alpha = Math.pow(ratio, 1.7) * 0.96;
          ctx.beginPath();
          ctx.moveTo(x1, midY + sampleEcgWave((x1 % cyclePx) / cyclePx) * amp);
          ctx.lineTo(x2, midY + sampleEcgWave((x2 % cyclePx) / cyclePx) * amp);
          ctx.strokeStyle = dark
            ? `rgba(45, 212, 191, ${alpha.toFixed(3)})`
            : `rgba(15, 118, 110, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }

        if (headX <= width) {
          const headY = midY + sampleEcgWave((headX % cyclePx) / cyclePx) * amp;
          const glow = ctx.createRadialGradient(headX, headY, 0, headX, headY, 13);
          glow.addColorStop(0, dark ? 'rgba(255, 255, 255, 1)' : 'rgba(15, 118, 110, 1)');
          glow.addColorStop(0.35, dark ? 'rgba(45, 212, 191, 0.85)' : 'rgba(20, 184, 166, 0.65)');
          glow.addColorStop(1, 'rgba(15, 118, 110, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(headX, headY, 13, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = dark ? '#ffffff' : '#0F766E';
          ctx.beginPath();
          ctx.arc(headX, headY, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        headX = headX > width + 24 ? 0 : headX + 1.9;
      }
      rafId = window.requestAnimationFrame(renderFrame);
    };

    resize();
    let observer: ResizeObserver | null = null;
    if (typeof window.ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(resize);
      observer.observe(wrap);
    } else {
      window.addEventListener('resize', resize);
    }
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', resize);
    };
  }, []);

  const currentStep = flowSteps[internalStep] ?? flowSteps[0];
  const activeHighlight = externalPulseTarget ?? currentStep?.highlightTarget ?? null;
  const isNavyAccent = accent === 'indigo';

  return (
    <div className="careflow-auth-root relative flex min-h-screen flex-col selection:bg-[#0F766E]/20">
      {/* Ambient Architectural Clinical Grid */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ambient-dot-grid absolute inset-0 opacity-45 dark:opacity-20" />
        <div className="absolute -top-32 -left-24 h-[420px] w-[420px] rounded-full bg-teal-500/[0.06] blur-[120px]" />
        <div className="absolute -right-24 -top-24 h-[460px] w-[460px] rounded-full bg-sky-700/[0.05] blur-[120px]" />
      </div>

      {/* Mobile Condensed Telemetry Bar (< lg) */}
      <header
        className={`${
          mobileStrip.sticky ? 'sticky top-0' : 'relative'
        } glass-header z-30 w-full px-4 py-2.5 lg:hidden`}
      >
        <div className="mx-auto flex max-w-[520px] items-center justify-between gap-2 text-[11.5px]">
          <div className="flex min-w-0 items-center gap-2 truncate">
            <span className="shrink-0 font-extrabold tracking-tight text-[#0F2438] dark:text-white">
              {mobileStrip.leftCode}
            </span>
            <span className="text-slate-400">&bull;</span>
            <span className="truncate font-semibold text-[#0F766E] dark:text-teal-300">
              {mobileStrip.middleText}
            </span>
            <span className="text-slate-400">&bull;</span>
            <span className="shrink-0 text-[#5A7288] dark:text-slate-400">{mobileStrip.rightText}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-800 uppercase dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {mobileStrip.badgeLabel}
            </span>
            <ThemeToggleButton compact />
          </div>
        </div>
      </header>

      {/* Main Split-Screen Grid */}
      <main className="relative z-10 grid w-full flex-1 grid-cols-1 lg:min-h-screen lg:grid-cols-12">
        {/* Left Auth Form Column */}
        <section className={`${leftColClassName} flex items-center justify-center px-3.5 pt-7 pb-14 sm:px-6 lg:py-8`}>
          {children}
        </section>

        {/* Right Telemetry Showcase Column */}
        <aside
          className={`hidden lg:flex ${rightColClassName} ${
            stickyRight ? 'lg:sticky lg:top-0 lg:h-screen' : ''
          } relative flex-col justify-between border-l border-[#D8E2E9] bg-[#EAF1F4]/65 px-9 py-8 xl:px-14 dark:border-slate-800/80 dark:bg-[#0D1723]/75`}
        >
          {/* Top Brand + Synced Pill + Theme Toggle */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19.5 12.572 12 20l-7.5-7.428A5 5 0 1 1 12 6.006a5 5 0 1 1 7.5 6.572" />
                  <path d="M7.5 12h2l1.2-2.4 2.1 4.8 1.2-2.4h2.5" />
                </svg>
              </div>
              <div className="leading-tight">
                <div className="text-xs font-extrabold tracking-[0.16em] text-[#0F2438] uppercase dark:text-white">
                  CAREFLOW SMART OPD
                </div>
                <div className="mt-0.5 text-[10.5px] font-semibold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
                  {rightHeaderSubtitle}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.14em] text-emerald-800 uppercase dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                <span className="dot-pulse h-2 w-2 rounded-full bg-emerald-500" />
                SYNCED
              </span>
              <ThemeToggleButton />
            </div>
          </div>

          {/* Center Telemetry Stack */}
          <div className="mx-auto my-auto w-full max-w-[650px] space-y-5 py-6">
            <div className="space-y-2.5">
              {rightEyebrow && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10.5px] font-bold tracking-[0.16em] uppercase ${
                    isNavyAccent
                      ? 'border-[#0F2942]/25 bg-[#0F2942]/10 text-[#0F2942] dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200'
                      : 'border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200'
                  }`}
                >
                  {isNavyAccent && <span className="h-1.5 w-1.5 rounded-full bg-[#0F2942] dark:bg-sky-400" />}
                  {rightEyebrow}
                </span>
              )}
              <h2 className="max-w-[540px] text-3xl leading-[1.15] font-extrabold tracking-tight text-[#0F2438] xl:text-[37px] dark:text-white">
                {rightHeadline}
              </h2>
              <p className="max-w-[530px] text-[14px] leading-relaxed text-[#5A7288] dark:text-slate-400">
                {rightSubtitle}
              </p>
            </div>

            {/* ECG Card */}
            <div className={`telemetry-card rounded-2xl p-5 ${activeHighlight === 'ecg' ? 'is-pulsed' : ''}`}>
              <div className="mb-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[11.5px] font-bold tracking-[0.10em] text-[#334E68] uppercase dark:text-slate-300">
                  <svg className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                  </svg>
                  <span className="font-extrabold text-[#047857] tabular-nums dark:text-emerald-300">
                    {BPM_PATTERN[bpmIdx]} BPM
                  </span>
                  <span className="text-slate-400">&bull;</span>
                  <span>SMART CLINICAL TELEMETRY</span>
                </div>
                <span className="shrink-0 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] text-emerald-800 uppercase dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  ML ACTIVE
                </span>
              </div>

              <div
                ref={canvasWrapRef}
                className="h-[96px] w-full overflow-hidden rounded-xl border border-[#D8E2E9] bg-[#F6F9FB] dark:border-slate-800/80 dark:bg-[#0B141F]"
              >
                <canvas ref={canvasRef} className="block h-full w-full" />
              </div>
            </div>

            {/* Two Side-by-Side Clinical Cards */}
            <div className="grid grid-cols-2 gap-4">
              {/* Card 1 */}
              <div
                className={`telemetry-card flex flex-col justify-between gap-2.5 rounded-2xl p-5 ${
                  activeHighlight === 'card1' ? 'is-pulsed' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10.5px] font-bold tracking-[0.14em] uppercase ${
                      card1.eyebrowClassName || 'text-[#0F766E] dark:text-teal-300'
                    }`}
                  >
                    {card1.eyebrow}
                  </span>
                  <span className="shrink-0">{card1.rightIcon}</span>
                </div>
                <div
                  key={card1.headingBumpKey ?? 'static'}
                  className={`origin-left text-3xl leading-none font-extrabold tracking-tight ${
                    card1.headingBumpKey ? 'token-bump' : ''
                  }`}
                >
                  {card1.heading}
                </div>
                <div className="truncate text-[12.5px] text-[#334E68] dark:text-slate-300/90">{card1.subline}</div>
                {card1.metaPills && card1.metaPills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {card1.metaPills.map((pill) => (
                      <span
                        key={pill.label}
                        className={
                          pill.className ||
                          'rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200'
                        }
                      >
                        {pill.label}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-0.5 flex items-center gap-1.5 border-t border-[#D8E2E9] pt-2 text-[11px] font-medium text-[#5A7288] dark:border-slate-700/50 dark:text-slate-400">
                  {card1.footer}
                </div>
              </div>

              {/* Card 2 */}
              <div
                className={`telemetry-card flex flex-col justify-between gap-2.5 rounded-2xl p-5 ${
                  activeHighlight === 'card2' ? 'is-pulsed' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10.5px] font-bold tracking-[0.14em] uppercase ${
                      card2.eyebrowClassName || 'text-[#0F2942] dark:text-sky-300'
                    }`}
                  >
                    {card2.eyebrow}
                  </span>
                  <span className="shrink-0">{card2.rightIcon}</span>
                </div>
                <div>
                  <div className="truncate text-xl leading-snug font-bold tracking-tight text-[#0F2438] dark:text-white">
                    {card2.title}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-emerald-700 dark:text-emerald-300">
                    {card2.featureLine}
                  </div>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 truncate border-t border-[#D8E2E9] pt-2 text-[11px] font-medium text-emerald-700 dark:border-slate-700/50 dark:text-emerald-300/90">
                  {card2.footer}
                </div>
              </div>
            </div>

            {/* Interactive 4-Step Flow Capsule Bar */}
            <div
              onMouseEnter={() => setCyclePaused(true)}
              onMouseLeave={() => setCyclePaused(false)}
              className="space-y-2"
            >
              <div
                className="flex items-center justify-between gap-1 rounded-2xl border border-[#D8E2E9] bg-white p-1.5 shadow-xs dark:border-slate-700/60 dark:bg-[#13202F]"
                role="tablist"
                aria-label="Workflow stages"
              >
                {flowSteps.map((step, idx) => {
                  const active = idx === internalStep;
                  return (
                    <React.Fragment key={step.id}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setCyclePaused(true);
                          setInternalStep(idx);
                        }}
                        className={`flex-1 whitespace-nowrap rounded-xl border px-2.5 py-2 text-[10.5px] font-bold tracking-[0.09em] uppercase transition ${
                          active
                            ? isNavyAccent
                              ? 'border-[#0F2942] bg-[#0F2942] text-white dark:border-teal-400/50 dark:bg-[#0D9488]'
                              : 'border-[#0F766E] bg-[#0F766E] text-white dark:border-teal-400/50 dark:bg-[#0D9488]'
                            : 'border-transparent text-[#5A7288] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {step.label}
                      </button>
                      {idx < flowSteps.length - 1 && (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-600" aria-hidden="true" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {showStepCaption && currentStep?.caption && (
                <p className="text-center text-[12px] text-[#5A7288] dark:text-slate-400">{currentStep.caption}</p>
              )}
            </div>

            {perkChips && perkChips.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {perkChips.map((chip) => (
                  <span
                    key={chip.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D8E2E9] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#334E68] shadow-2xs dark:border-slate-700/60 dark:bg-[#13202F] dark:text-slate-300"
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${chip.dotClassName}`} />
                    {chip.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Bar */}
          <div className="flex items-center justify-between gap-4 border-t border-[#D8E2E9] pt-4 text-[12px] text-[#5A7288] dark:border-slate-800/70 dark:text-slate-400">
            <div className="inline-flex items-center gap-2">
              <svg className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>Role-Based JWT Security &bull; ML Queue Prediction</span>
            </div>
            <span className="rounded-md border border-[#D8E2E9] bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#5A7288] dark:border-slate-700/70 dark:bg-[#13202F] dark:text-slate-400">
              v2.1
            </span>
          </div>
        </aside>
      </main>
    </div>
  );
};
