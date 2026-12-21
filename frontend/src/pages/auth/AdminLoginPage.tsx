import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Monitor,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { HOSPITAL_DEPARTMENTS } from '../../types/careflow';
import { verificationService } from '../../services/verificationService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';

interface AdminModuleSpec {
  id: string;
  label: string;
  target: 'verification' | 'kpi' | 'guard' | 'ml';
  highlightCls: 'is-highlighted' | 'is-highlighted-emerald';
  caption: string;
}

const ADMIN_MODULES: AdminModuleSpec[] = [
  {
    id: 'verification',
    label: 'VERIFICATION',
    target: 'verification',
    highlightCls: 'is-highlighted',
    caption: 'Inspect medical licenses, degree proofs, and approve staff accounts via /admin.',
  },
  {
    id: 'kpi',
    label: 'QUEUE SLA',
    target: 'kpi',
    highlightCls: 'is-highlighted-emerald',
    caption: `Live operational coverage: 18 staff on duty across ${HOSPITAL_DEPARTMENTS.length} departments at 98% dispatch SLA.`,
  },
  {
    id: 'guard',
    label: 'AUDIT GUARD',
    target: 'guard',
    highlightCls: 'is-highlighted-emerald',
    caption: 'Role-based SimpleJWT security active with Counters 01-04 continuously audited.',
  },
  {
    id: 'ml',
    label: 'AI ML CONSOLE',
    target: 'ml',
    highlightCls: 'is-highlighted',
    caption: 'Monitor scikit-learn triage intent accuracy, wait-time MAE, and trigger retraining.',
  },
];

function sampleAuditWave(x: number, width: number): number {
  const nx = x / Math.max(220, width);
  const base = Math.sin(nx * Math.PI * 6) * 0.22 + Math.sin(nx * Math.PI * 13 + 1.1) * 0.14;
  const cycle = (x % 150) / 150;
  let spike = 0;
  if (cycle > 0.42 && cycle < 0.48) {
    spike = -0.58 * Math.sin(((cycle - 0.42) / 0.06) * Math.PI);
  } else if (cycle >= 0.48 && cycle < 0.53) {
    spike = 0.28 * Math.sin(((cycle - 0.48) / 0.05) * Math.PI);
  }
  return base + spike;
}

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginAdmin } = useAuth();
  const { showToast, callOrCopyNumber, emailOrCopy } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [invalidFields, setInvalidFields] = useState<{ email?: boolean; password?: boolean }>({});
  const [demoFlash, setDemoFlash] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [activeModIdx, setActiveModIdx] = useState(0);
  const [cyclePaused, setCyclePaused] = useState(false);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { isDark } = useTheme();
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const pendingApprovalsCount = verificationService.getByStatus('pending').length;
  const activeDeptCount = HOSPITAL_DEPARTMENTS.length;

  useEffect(() => {
    if (cyclePaused) return;
    const timer = window.setInterval(() => {
      setActiveModIdx((prev) => (prev + 1) % ADMIN_MODULES.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [cyclePaused]);

  useEffect(() => {
    if (!securityModalOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSecurityModalOpen(false);
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [securityModalOpen]);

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

    let width = 560;
    let height = 58;
    let headX = 0;
    let rafId = 0;

    const resize = () => {
      if (!wrap || !canvas || !ctx) return;
      const rect = wrap.getBoundingClientRect();
      width = Math.floor(rect.width) || 560;
      height = Math.floor(rect.height) || 58;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawGrid = () => {
      if (!ctx) return;
      ctx.strokeStyle = isDarkRef.current ? 'rgba(148, 179, 198, 0.08)' : 'rgba(15, 41, 66, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 20; x < width; x += 20) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      ctx.moveTo(0, Math.floor(height / 2) + 0.5);
      ctx.lineTo(width, Math.floor(height / 2) + 0.5);
      ctx.stroke();
    };

    const renderFrame = () => {
      if (!ctx) return;
      if (width > 0 && height > 0) {
        const dark = isDarkRef.current;
        ctx.clearRect(0, 0, width, height);
        drawGrid();

        const midY = height * 0.55;
        const amp = height * 0.36;

        ctx.beginPath();
        for (let x = 0; x <= width; x += 2) {
          const y = midY + sampleAuditWave(x, width) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = dark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(15, 118, 110, 0.18)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        const trail = Math.min(240, width * 0.48);
        for (let i = 0; i < trail; i += 2) {
          const x1 = headX - i;
          const x2 = x1 - 2;
          if (x1 < 0 || x2 < 0) continue;
          const ratio = 1 - i / trail;
          const alpha = Math.pow(ratio, 1.65) * 0.94;
          const color =
            ratio > 0.68
              ? `rgba(${dark ? '251, 191, 36' : '180, 83, 9'}, ${alpha.toFixed(3)})`
              : ratio > 0.32
                ? `rgba(${dark ? '52, 211, 153' : '5, 150, 105'}, ${alpha.toFixed(3)})`
                : `rgba(${dark ? '45, 212, 191' : '15, 118, 110'}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(x1, midY + sampleAuditWave(x1, width) * amp);
          ctx.lineTo(x2, midY + sampleAuditWave(x2, width) * amp);
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.1;
          ctx.stroke();
        }

        if (headX <= width) {
          const hy = midY + sampleAuditWave(headX, width) * amp;
          const glow = ctx.createRadialGradient(headX, hy, 0, headX, hy, 11);
          glow.addColorStop(0, dark ? 'rgba(255, 255, 255, 1)' : 'rgba(180, 83, 9, 1)');
          glow.addColorStop(0.35, 'rgba(217, 119, 6, 0.72)');
          glow.addColorStop(1, 'rgba(15, 118, 110, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(headX, hy, 11, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = dark ? '#ffffff' : '#B45309';
          ctx.beginPath();
          ctx.arc(headX, hy, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        headX = headX > width + 24 ? 0 : headX + 1.6;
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

  const fillAdminDemo = () => {
    setEmail('admin@hospital.com');
    setPassword('admin123');
    setInvalidFields({});
    setErrorMsg('');
    setDemoFlash(true);
    window.setTimeout(() => setDemoFlash(false), 800);
    showToast('Admin demo credentials filled (admin@hospital.com).', 'info');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInvalidFields({});

    if (!email.trim()) {
      setInvalidFields({ email: true });
      setErrorMsg('Please enter admin email.');
      return;
    }
    if (!password) {
      setInvalidFields({ password: true });
      setErrorMsg('Please enter password.');
      return;
    }

    const valid = loginAdmin(email, password);
    if (!valid) {
      setInvalidFields({ password: true });
      setErrorMsg('Invalid admin credentials.');
      showToast('Invalid admin credentials.', 'error');
      return;
    }

    showToast('Welcome to CareFlow Admin Command', 'success');
    navigate('/admin', { replace: true });
  };

  const activeModule = ADMIN_MODULES[activeModIdx] ?? ADMIN_MODULES[0];
  const cardHighlightCls = (target: AdminModuleSpec['target']) =>
    activeModule.target === target ? activeModule.highlightCls : '';

  return (
    <div className="careflow-admin-root relative flex min-h-screen flex-col font-sans antialiased selection:bg-[#0F766E]/20">
      {/* Calm Clinical Governance Ambient Grid */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ambient-dot-grid absolute inset-0 opacity-45 dark:opacity-20" />
        <div className="absolute -top-36 -left-24 h-[440px] w-[440px] rounded-full bg-amber-500/[0.06] blur-[130px]" />
        <div className="absolute -top-28 -right-24 h-[480px] w-[480px] rounded-full bg-teal-500/[0.06] blur-[130px]" />
      </div>

      {/* Mobile Sticky Control Center Bar (< lg) */}
      <header className="glass-header sticky top-0 z-30 w-full px-4 py-2.5 lg:hidden">
        <div className="mx-auto flex max-w-[448px] items-center justify-between gap-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-1.5 truncate">
            <span className="shrink-0 font-extrabold text-[#0F2438] dark:text-white">18</span>
            <span className="shrink-0 text-[#5A7288] dark:text-slate-400">Staff</span>
            <span className="text-slate-400">&bull;</span>
            <span className="shrink-0 font-extrabold text-emerald-700 dark:text-emerald-300">{activeDeptCount}</span>
            <span className="shrink-0 text-[#5A7288] dark:text-slate-400">Depts</span>
            <span className="text-slate-400">&bull;</span>
            <span className="shrink-0 font-extrabold text-[#0F766E] dark:text-teal-300">98%</span>
            <span className="truncate text-[#5A7288] dark:text-slate-400">SLA</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[9.5px] font-bold tracking-wider text-emerald-800 uppercase dark:border-emerald-400/30 dark:bg-emerald-500/12 dark:text-emerald-300">
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-emerald-500" />
              SYSTEM SECURE
            </span>
            <ThemeToggleButton compact />
          </div>
        </div>
      </header>

      {/* Main 12-Column Split Grid */}
      <main className="relative z-10 grid w-full flex-1 grid-cols-1 lg:min-h-screen lg:grid-cols-12">
        {/* Left Column — Admin Sign-In Card */}
        <section className="flex items-center justify-center px-4 pt-8 pb-16 sm:px-6 lg:col-span-5 lg:py-10 xl:col-span-5">
          <div className="admin-auth-card view-enter w-full max-w-[440px] p-6 sm:p-8">
            <div className="relative z-10">
              {/* Top Row */}
              <div className="mb-7 flex items-center justify-between gap-3">
                <Link
                  to="/"
                  className="group inline-flex items-center gap-1.5 rounded-full border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-1.5 text-xs font-medium text-[#334E68] transition hover:border-amber-500/50 hover:text-[#0F2438] dark:border-slate-700/75 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-amber-400/45 dark:hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                  <span>Roles</span>
                </Link>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-bold tracking-[0.13em] text-amber-800 uppercase dark:border-amber-400/38 dark:bg-amber-500/15 dark:text-amber-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                  ADMIN PORTAL
                </span>
              </div>

              {/* Header Row */}
              <div className="mb-6 flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-400/38 dark:bg-amber-500/15 dark:text-amber-300">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-extrabold tracking-[0.18em] text-amber-700 uppercase dark:text-amber-300">
                    CAREFLOW
                  </div>
                  <h1 className="mt-0.5 text-[22px] leading-tight font-extrabold tracking-tight text-[#0F2438] sm:text-[24px] dark:text-white">
                    Welcome back, Admin
                  </h1>
                </div>
              </div>

              {/* Collapsible Error Alert */}
              <div className={`collapsible-wrap mb-4 ${errorMsg ? '' : 'is-collapsed'}`} role="alert" aria-live="polite">
                <div className="collapsible-inner">
                  <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div className="min-w-0 flex-1 text-xs leading-relaxed">
                      <p className="font-semibold text-rose-900 dark:text-rose-100">Access denied</p>
                      <p className="mt-0.5 break-words opacity-90">{errorMsg}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setErrorMsg('')}
                      aria-label="Dismiss alert"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-75 transition hover:bg-rose-200/60 hover:opacity-100 dark:hover:bg-white/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Admin Sign-In Form */}
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="adminEmailInput" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                    Admin Email
                  </label>
                  <div
                    className={`input-shell flex items-center gap-2.5 px-3 ${
                      invalidFields.email ? 'is-invalid' : demoFlash ? 'is-valid' : ''
                    }`}
                  >
                    <Mail className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                    <input
                      id="adminEmailInput"
                      type="email"
                      autoComplete="username"
                      placeholder="admin@hospital.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setInvalidFields((p) => ({ ...p, email: false }));
                        if (errorMsg) setErrorMsg('');
                      }}
                      className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                    />
                    {email.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEmail('')}
                        aria-label="Clear admin email"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="adminPasswordInput" className="block text-xs font-medium text-[#334E68] dark:text-slate-200">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setSecurityModalOpen(true)}
                      className="text-[11px] font-medium text-[#5A7288] transition hover:text-amber-700 dark:text-slate-400 dark:hover:text-amber-300"
                    >
                      Locked out?
                    </button>
                  </div>
                  <div
                    className={`input-shell flex items-center gap-1.5 px-3 ${
                      invalidFields.password ? 'is-invalid' : demoFlash ? 'is-valid' : ''
                    }`}
                  >
                    <Lock className="mr-0.5 h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                    <input
                      id="adminPasswordInput"
                      type={showPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter admin password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setInvalidFields((p) => ({ ...p, password: false }));
                        if (errorMsg) setErrorMsg('');
                      }}
                      className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                    />
                    {password.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPassword('')}
                        aria-label="Clear password"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      aria-pressed={showPass}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Primary CTA */}
                <button
                  type="submit"
                  className="cta-admin mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white focus:ring-2 focus:ring-amber-500/45 focus:outline-none"
                >
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>Access Admin Console</span>
                </button>

                {/* Demo Helper Button */}
                <button
                  type="button"
                  onClick={fillAdminDemo}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 active:scale-[0.99] dark:border-amber-400/28 dark:bg-amber-500/[0.08] dark:text-amber-200 dark:hover:border-amber-300/55 dark:hover:bg-amber-500/[0.15]"
                >
                  <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
                  <span>Fill Admin Demo (admin@hospital.com)</span>
                </button>
              </form>

              {/* Security Footer */}
              <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-[#D8E2E9] pt-4 text-[11.5px] text-[#5A7288] dark:border-slate-800/80 dark:text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Protected administrator access &bull; 256-Bit Secure</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column — Hospital Control Center Showcase */}
        <aside className="relative hidden flex-col justify-between border-l border-[#D8E2E9] bg-[#EAF1F4]/65 px-10 py-8 lg:col-span-7 lg:flex xl:col-span-7 xl:px-16 dark:border-slate-800/80 dark:bg-[#0D1723]/75">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300">
                <Monitor className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <div className="text-xs font-extrabold tracking-[0.14em] text-[#0F2438] uppercase dark:text-white">
                  HOSPITAL CONTROL CENTER
                </div>
                <div className="mt-0.5 text-[11px] font-medium tracking-[0.09em] text-[#5A7288] uppercase dark:text-slate-400">
                  LIVE GOVERNANCE &amp; AUDIT
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.14em] text-emerald-800 uppercase dark:border-emerald-400/32 dark:bg-emerald-500/12 dark:text-emerald-300">
                <span className="dot-pulse h-2 w-2 rounded-full bg-emerald-500" />
                SYSTEM SECURE
              </span>
              <ThemeToggleButton />
            </div>
          </div>

          {/* Center Command Showcase */}
          <div className="mx-auto my-auto w-full max-w-[660px] space-y-4 py-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[10px] font-bold tracking-[0.15em] text-amber-800 uppercase dark:border-amber-400/28 dark:bg-amber-500/12 dark:text-amber-200">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                GOVERNANCE &amp; COMPLIANCE
              </span>
              <h2 className="text-3xl leading-[1.14] font-extrabold tracking-tight text-[#0F2438] xl:text-[37px] dark:text-white">
                Hospital oversight,{' '}
                <span className="text-[#0F766E] dark:text-teal-300">
                  secured end to end.
                </span>
              </h2>
              <p className="max-w-[540px] text-[13.5px] leading-relaxed text-[#5A7288] dark:text-slate-400">
                Verify incoming physician and desk credentials, supervise live OPD dispatch across all{' '}
                {activeDeptCount} departments, and audit triage ML models from one restricted console.
              </p>
            </div>

            {/* 3-Column Hospital KPI Strip */}
            <div className={`command-card grid grid-cols-3 divide-x divide-[#D8E2E9] rounded-2xl p-5 dark:divide-slate-700/50 ${cardHighlightCls('kpi')}`}>
              <div className="pr-4">
                <div className="text-[10px] font-bold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
                  STAFF ON DUTY
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl leading-none font-extrabold tracking-tight text-[#0F2438] tabular-nums xl:text-[34px] dark:text-white">
                    18
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Active
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] text-[#5A7288] dark:text-slate-400">Doctors, Nurses &amp; Desk</div>
              </div>

              <div className="px-5">
                <div className="text-[10px] font-bold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
                  ACTIVE DEPARTMENTS
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl leading-none font-extrabold tracking-tight text-[#047857] tabular-nums xl:text-[34px] dark:text-emerald-300">
                    {activeDeptCount}
                  </span>
                  <span className="text-[10.5px] font-semibold text-[#5A7288] dark:text-slate-400">
                    / {activeDeptCount} online
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] text-[#5A7288] dark:text-slate-400">OPD &amp; Emergency 24/7</div>
              </div>

              <div className="pl-5">
                <div className="text-[10px] font-bold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
                  DISPATCH SLA
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl leading-none font-extrabold tracking-tight text-[#0F766E] tabular-nums xl:text-[34px] dark:text-teal-300">
                    98%
                  </span>
                  <span className="text-[10.5px] font-semibold text-[#0F766E] dark:text-teal-200">+1.2%</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE5EC] dark:bg-slate-800/90" aria-hidden="true">
                  <div className="h-full w-[98%] rounded-full bg-[#0F766E] dark:bg-teal-400" />
                </div>
              </div>
            </div>

            {/* 2-Column Governance Cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className={`command-card flex flex-col justify-between gap-3 rounded-2xl p-5 ${cardHighlightCls('verification')}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold tracking-[0.14em] text-amber-700 uppercase dark:text-amber-300">
                    STAFF VERIFICATION
                  </span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/12 dark:text-amber-300">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                </div>
                <div>
                  <h3 className="text-[16px] leading-snug font-bold tracking-tight text-[#0F2438] dark:text-white">
                    License &amp; Credential Review
                  </h3>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#5A7288] dark:text-slate-400">
                    Approve or reject Doctor &amp; Receptionist registrations
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#D8E2E9] pt-2.5 text-[11px] dark:border-slate-700/50">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200">
                    <span className="dot-pulse-amber h-1.5 w-1.5 rounded-full bg-amber-500" />
                    {pendingApprovalsCount} Pending Approval{pendingApprovalsCount === 1 ? '' : 's'}
                  </span>
                  <span className="font-mono text-[10.5px] text-[#5A7288] dark:text-slate-500">3 Docs/ea</span>
                </div>
              </div>

              <div className={`command-card flex flex-col justify-between gap-3 rounded-2xl p-5 ${cardHighlightCls('guard')}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold tracking-[0.14em] text-emerald-700 uppercase dark:text-emerald-300">
                    ROLE-BASED GUARD
                  </span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/12 dark:text-emerald-300">
                    <ShieldAlert className="h-4 w-4" />
                  </span>
                </div>
                <div>
                  <h3 className="text-[16px] leading-snug font-bold tracking-tight text-[#0F2438] dark:text-white">
                    256-Bit SSL &bull; Audit Active
                  </h3>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-[#5A7288] dark:text-slate-400">
                    <Users className="h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-teal-300" />
                    <span>Counters 01&ndash;04 Monitored</span>
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#D8E2E9] pt-2.5 text-[11px] dark:border-slate-700/50">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    SimpleJWT Enforced
                  </span>
                  <span className="font-mono text-[10.5px] text-[#5A7288] dark:text-slate-500">30m / 7d</span>
                </div>
              </div>
            </div>

            {/* AI ML & Audit Telemetry Strip */}
            <div className={`command-card rounded-2xl p-4 ${cardHighlightCls('ml')}`}>
              <div className="mb-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.11em] text-[#334E68] uppercase dark:text-slate-300">
                  <Activity className="h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-teal-300" />
                  <span>AI ML &amp; AUDIT TELEMETRY</span>
                </div>
                <div className="flex items-center gap-2 text-[10.5px] font-semibold">
                  <span className="rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2 py-0.5 text-[#0F766E] tabular-nums dark:border-teal-400/30 dark:bg-teal-500/12 dark:text-teal-200">
                    Triage 94.6%
                  </span>
                  <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-emerald-800 tabular-nums dark:border-emerald-400/30 dark:bg-emerald-500/12 dark:text-emerald-200">
                    MAE 2.3m
                  </span>
                </div>
              </div>

              <div
                ref={canvasWrapRef}
                className="h-[58px] w-full overflow-hidden rounded-xl border border-[#D8E2E9] bg-[#F6F9FB] dark:border-slate-800/80 dark:bg-[#0B141F]"
              >
                <canvas ref={canvasRef} className="block h-full w-full" />
              </div>
            </div>

            {/* Interactive 4-Module Switcher Bar */}
            <div
              onMouseEnter={() => setCyclePaused(true)}
              onMouseLeave={() => setCyclePaused(false)}
              className="space-y-1.5"
            >
              <div
                className="flex items-center justify-between gap-1 rounded-2xl border border-[#D8E2E9] bg-white p-1.5 shadow-xs dark:border-slate-700/60 dark:bg-[#13202F]"
                role="tablist"
                aria-label="Admin console modules"
              >
                {ADMIN_MODULES.map((mod, idx) => {
                  const active = idx === activeModIdx;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setCyclePaused(true);
                        setActiveModIdx(idx);
                      }}
                      className={`flex-1 whitespace-nowrap rounded-xl border px-2 py-2 text-[10px] font-bold tracking-[0.09em] uppercase transition ${
                        active
                          ? 'border-[#0F2942] bg-[#0F2942] text-white dark:border-amber-400/45 dark:bg-amber-500/20 dark:text-amber-200'
                          : 'border-transparent text-[#5A7288] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-white'
                      }`}
                    >
                      {mod.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-center text-[11.5px] text-[#5A7288] dark:text-slate-400">{activeModule.caption}</p>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="flex items-center justify-between gap-4 border-t border-[#D8E2E9] pt-4 text-[11px] font-bold tracking-[0.13em] uppercase dark:border-slate-800/75">
            <div className="inline-flex items-center gap-2 text-[#334E68] dark:text-slate-300">
              <Activity className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>ADMINISTRATIVE CONTROL CONSOLE</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] tracking-[0.14em] text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/[0.08] dark:text-amber-200/90">
              <Lock className="h-3 w-3 text-amber-700 dark:text-amber-300" />
              SYSTEM RESTRICTED
            </span>
          </div>
        </aside>
      </main>

      {/* Modal: Admin Lockout / Security Desk Recovery */}
      {securityModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSecurityModalOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="secHelpTitle"
        >
          <div className="glass-modal modal-pop w-full max-w-[410px] rounded-3xl p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold tracking-[0.16em] text-amber-700 uppercase dark:text-amber-300">
                  RESTRICTED ACCESS
                </span>
                <h2 id="secHelpTitle" className="mt-0.5 text-lg font-bold text-[#0F2438] dark:text-white">
                  Administrator Recovery
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition hover:bg-[#E1EAF0] hover:text-[#0F2438] dark:border-slate-700/60 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-[#5A7288] dark:text-slate-400">
              Self-service password resets are disabled for root hospital administrators. Verify your
              identity with Systems Security or use the Django management console to rotate
              credentials.
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] px-3.5 py-2.5 dark:border-slate-700/70 dark:bg-[#0D1621]">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold tracking-wider text-[#5A7288] uppercase dark:text-slate-400">
                    Security Desk Email
                  </div>
                  <div className="truncate font-semibold text-[#0F2438] dark:text-white">support@hqm-health.org</div>
                </div>
                <button
                  type="button"
                  onClick={() => emailOrCopy('support@hqm-health.org')}
                  className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                >
                  Copy
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] px-3.5 py-2.5 dark:border-slate-700/70 dark:bg-[#0D1621]">
                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-[#5A7288] uppercase dark:text-slate-400">
                    24/7 IT Hotline
                  </div>
                  <div className="font-semibold text-[#0F2438] dark:text-white">1800-419-7890</div>
                </div>
                <button
                  type="button"
                  onClick={() => callOrCopyNumber('1800-419-7890', 'IT Security Hotline')}
                  className="shrink-0 rounded-lg border border-[#0F766E]/30 bg-[#0F766E]/10 px-2.5 py-1 font-semibold text-[#0F766E] transition hover:bg-[#0F766E] hover:text-white dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                >
                  Copy
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSecurityModalOpen(false)}
              className="mt-5 h-10 w-full rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] text-xs font-semibold text-[#0F2438] transition hover:bg-[#E1EAF0] dark:border-slate-600/60 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/10"
            >
              Back to Admin Sign In
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
