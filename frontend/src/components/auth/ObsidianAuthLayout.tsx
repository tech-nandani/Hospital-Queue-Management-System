import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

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
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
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
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        const trailLen = Math.min(240, width * 0.52);
        for (let i = 0; i < trailLen; i += 2) {
          const x1 = headX - i;
          const x2 = x1 - 2;
          if (x1 < 0 || x2 < 0) continue;
          const ratio = 1 - i / trailLen;
          const alpha = Math.pow(ratio, 1.7) * 0.96;
          const r = Math.round(34 + (52 - 34) * ratio);
          const g = 211;
          const b = Math.round(238 + (153 - 238) * ratio);
          ctx.beginPath();
          ctx.moveTo(x1, midY + sampleEcgWave((x1 % cyclePx) / cyclePx) * amp);
          ctx.lineTo(x2, midY + sampleEcgWave((x2 % cyclePx) / cyclePx) * amp);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }

        if (headX <= width) {
          const headY = midY + sampleEcgWave((headX % cyclePx) / cyclePx) * amp;
          const glow = ctx.createRadialGradient(headX, headY, 0, headX, headY, 14);
          glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
          glow.addColorStop(0.32, 'rgba(52, 211, 153, 0.92)');
          glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(headX, headY, 14, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(headX, headY, 2.8, 0, Math.PI * 2);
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
  const isIndigo = accent === 'indigo';

  return (
    <div
      className={`careflow-auth-root relative min-h-screen flex flex-col text-slate-50 ${
        isIndigo ? 'selection:bg-indigo-500/35 selection:text-indigo-50' : 'selection:bg-cyan-400/30 selection:text-cyan-50'
      }`}
    >
      {/* Ambient Background */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="ambient-dot-grid absolute inset-0 opacity-20" />
        <div
          className={`absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full blur-[130px] ${
            isIndigo ? 'bg-blue-600/16' : 'bg-cyan-500/15'
          }`}
        />
        <div
          className={`absolute -top-24 -right-24 w-[540px] h-[540px] rounded-full blur-[140px] ${
            isIndigo ? 'bg-violet-600/20' : 'bg-indigo-600/20'
          }`}
        />
        <div
          className={`absolute bottom-[-120px] left-[28%] w-[520px] h-[420px] rounded-full blur-[140px] ${
            isIndigo ? 'bg-cyan-500/14' : 'bg-violet-600/15'
          }`}
        />
        <svg className="absolute inset-0 w-full h-full opacity-50" viewBox="0 0 1600 960" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="authAmbientArc1" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
              <stop offset="35%" stopColor={isIndigo ? '#3b82f6' : '#22d3ee'} stopOpacity="0.20" />
              <stop offset="68%" stopColor={isIndigo ? '#8b5cf6' : '#6366f1'} stopOpacity="0.16" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
            </linearGradient>
            <filter id="authArcBlur" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
          </defs>
          <path
            d="M-100,820 C280,620 560,420 980,360 C1260,320 1480,190 1700,-30 L1700,95 C1450,315 1210,435 920,470 C520,518 245,715 -100,930 Z"
            fill="url(#authAmbientArc1)"
            filter="url(#authArcBlur)"
          />
        </svg>
      </div>

      {/* Mobile Condensed Telemetry Bar (< lg) */}
      <header
        className={`${
          mobileStrip.sticky ? 'sticky top-0' : 'relative'
        } z-30 lg:hidden w-full bg-[#070f21]/85 backdrop-blur-xl border-b border-slate-800/80 px-4 py-2.5`}
      >
        <div className="max-w-[520px] mx-auto flex items-center justify-between gap-2 text-[11.5px]">
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="font-extrabold text-white tracking-tight shrink-0">{mobileStrip.leftCode}</span>
            <span className="text-slate-600">&bull;</span>
            <span className="text-cyan-200 font-medium truncate">{mobileStrip.middleText}</span>
            <span className="text-slate-600">&bull;</span>
            <span className="text-slate-400 shrink-0">{mobileStrip.rightText}</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold tracking-wider uppercase shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 dot-pulse" />
            {mobileStrip.badgeLabel}
          </span>
        </div>
      </header>

      {/* Main Split-Screen Grid */}
      <main className="relative z-10 flex-1 w-full grid grid-cols-1 lg:grid-cols-12 lg:min-h-screen">
        {/* Left Auth Form Column */}
        <section className={`${leftColClassName} flex items-center justify-center px-3.5 sm:px-6 pt-7 pb-14 lg:py-8`}>
          {children}
        </section>

        {/* Right Telemetry Showcase Column */}
        <aside
          className={`hidden lg:flex ${rightColClassName} ${
            stickyRight ? 'lg:sticky lg:top-0 lg:h-screen' : ''
          } flex-col justify-between px-9 xl:px-14 py-8 border-l border-slate-800/70 ${
            isIndigo
              ? 'bg-gradient-to-br from-[#071229]/62 via-[#060f22]/40 to-[#0f163b]/55'
              : 'bg-gradient-to-br from-[#08132b]/55 via-[#071024]/35 to-[#0d193a]/50'
          } relative`}
        >
          {/* Top Brand + Synced Pill */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shadow-[0_0_20px_rgba(52,211,153,0.25)]">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19.5 12.572 12 20l-7.5-7.428A5 5 0 1 1 12 6.006a5 5 0 1 1 7.5 6.572" />
                  <path d="M7.5 12h2l1.2-2.4 2.1 4.8 1.2-2.4h2.5" />
                </svg>
              </div>
              <div className="leading-tight">
                <div className="text-xs font-extrabold tracking-[0.16em] text-white uppercase">
                  CAREFLOW SMART OPD
                </div>
                <div className="text-[10.5px] font-semibold tracking-[0.14em] text-slate-400 uppercase mt-0.5">
                  {rightHeaderSubtitle}
                </div>
              </div>
            </div>

            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold tracking-[0.14em] uppercase">
              <span className="w-2 h-2 rounded-full bg-emerald-400 dot-pulse" />
              SYNCED
            </span>
          </div>

          {/* Center Telemetry Stack */}
          <div className="w-full max-w-[650px] mx-auto my-auto py-6 space-y-5">
            <div className="space-y-2.5">
              {rightEyebrow && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10.5px] font-bold tracking-[0.16em] uppercase ${
                    isIndigo
                      ? 'bg-indigo-500/12 border-indigo-400/28 text-indigo-200'
                      : 'bg-cyan-400/10 border-cyan-400/25 text-cyan-300'
                  }`}
                >
                  {isIndigo && <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />}
                  {rightEyebrow}
                </span>
              )}
              <h2 className="text-3xl xl:text-[37px] font-extrabold tracking-tight text-white leading-[1.15] max-w-[540px]">
                {rightHeadline}
              </h2>
              <p className="text-[14px] text-slate-400 leading-relaxed max-w-[530px]">
                {rightSubtitle}
              </p>
            </div>

            {/* ECG Card */}
            <div className={`telemetry-card rounded-2xl p-5 ${activeHighlight === 'ecg' ? 'is-pulsed' : ''}`}>
              <div className="flex items-center justify-between gap-3 mb-3.5">
                <div className="flex items-center gap-2 text-[11.5px] font-bold tracking-[0.10em] text-slate-300 uppercase">
                  <svg className="w-4 h-4 text-emerald-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                  </svg>
                  <span className="text-emerald-300 tabular-nums font-extrabold">
                    {BPM_PATTERN[bpmIdx]} BPM
                  </span>
                  <span className="text-slate-500">&bull;</span>
                  <span>SMART CLINICAL TELEMETRY</span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold tracking-[0.12em] uppercase shrink-0">
                  ML ACTIVE
                </span>
              </div>

              <div
                ref={canvasWrapRef}
                className="w-full h-[96px] rounded-xl bg-[#050c1d]/85 border border-slate-800/80 overflow-hidden"
              >
                <canvas ref={canvasRef} className="w-full h-full block" />
              </div>
            </div>

            {/* Two Side-by-Side Glass Telemetry Cards */}
            <div className="grid grid-cols-2 gap-4">
              {/* Card 1 */}
              <div
                className={`telemetry-card rounded-2xl p-5 flex flex-col justify-between gap-2.5 ${
                  activeHighlight === 'card1' ? 'is-pulsed' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10.5px] font-bold tracking-[0.14em] uppercase ${
                      card1.eyebrowClassName || 'text-cyan-300'
                    }`}
                  >
                    {card1.eyebrow}
                  </span>
                  <span className="shrink-0">{card1.rightIcon}</span>
                </div>
                <div
                  key={card1.headingBumpKey ?? 'static'}
                  className={`text-3xl font-extrabold tracking-tight leading-none origin-left ${
                    card1.headingBumpKey ? 'token-bump' : ''
                  }`}
                >
                  {card1.heading}
                </div>
                <div className="text-[12.5px] text-slate-300/85 truncate">{card1.subline}</div>
                {card1.metaPills && card1.metaPills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {card1.metaPills.map((pill) => (
                      <span
                        key={pill.label}
                        className={
                          pill.className ||
                          'px-2 py-0.5 rounded-full bg-cyan-400/12 border border-cyan-400/30 text-[10.5px] font-semibold text-cyan-200'
                        }
                      >
                        {pill.label}
                      </span>
                    ))}
                  </div>
                )}
                <div className="pt-2 mt-0.5 border-t border-slate-700/50 text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  {card1.footer}
                </div>
              </div>

              {/* Card 2 */}
              <div
                className={`telemetry-card rounded-2xl p-5 flex flex-col justify-between gap-2.5 ${
                  activeHighlight === 'card2' ? 'is-pulsed' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10.5px] font-bold tracking-[0.14em] uppercase ${
                      card2.eyebrowClassName || 'text-sky-300'
                    }`}
                  >
                    {card2.eyebrow}
                  </span>
                  <span className="shrink-0">{card2.rightIcon}</span>
                </div>
                <div>
                  <div className="text-xl font-bold tracking-tight text-white leading-snug truncate">
                    {card2.title}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-emerald-300">
                    {card2.featureLine}
                  </div>
                </div>
                <div className="pt-2 mt-0.5 border-t border-slate-700/50 text-[11px] font-medium text-emerald-300/90 flex items-center gap-1.5 truncate">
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
                className="flex items-center justify-between gap-1 p-1.5 rounded-2xl bg-[#0a152e]/75 backdrop-blur-xl border border-slate-700/60"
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
                        className={`flex-1 px-2.5 py-2 rounded-xl border text-[10.5px] font-bold tracking-[0.09em] uppercase transition whitespace-nowrap ${
                          active
                            ? isIndigo
                              ? 'bg-indigo-500/20 border-indigo-400/45 text-white shadow-[0_0_16px_rgba(99,102,241,0.28)]'
                              : 'bg-cyan-400/15 border-cyan-400/40 text-white shadow-[0_0_16px_rgba(34,211,238,0.24)]'
                            : 'border-transparent text-slate-400 hover:text-white'
                        }`}
                      >
                        {step.label}
                      </button>
                      {idx < flowSteps.length - 1 && (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {showStepCaption && currentStep?.caption && (
                <p className="text-[12px] text-slate-400 text-center">{currentStep.caption}</p>
              )}
            </div>

            {/* Optional Onboarding / Clinical Perk Chips */}
            {perkChips && perkChips.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {perkChips.map((chip) => (
                  <span
                    key={chip.label}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.03] border border-slate-700/55 text-[11.5px] font-medium text-slate-300"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${chip.dotClassName}`} />
                    {chip.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Bar */}
          <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-800/70 text-[12px] text-slate-400">
            <div className="inline-flex items-center gap-2">
              <svg className="w-4 h-4 text-emerald-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>Role-Based JWT Security &bull; ML Queue Prediction</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-md bg-white/[0.04] border border-slate-700/70 text-[11px] font-mono text-slate-400">
              v2.1
            </span>
          </div>
        </aside>
      </main>
    </div>
  );
};
