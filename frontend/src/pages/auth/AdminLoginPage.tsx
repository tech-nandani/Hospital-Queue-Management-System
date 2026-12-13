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
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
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
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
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
              ? `rgba(251, 191, 36, ${alpha.toFixed(3)})`
              : ratio > 0.32
                ? `rgba(52, 211, 153, ${alpha.toFixed(3)})`
                : `rgba(34, 211, 238, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(x1, midY + sampleAuditWave(x1, width) * amp);
          ctx.lineTo(x2, midY + sampleAuditWave(x2, width) * amp);
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.1;
          ctx.stroke();
        }

        if (headX <= width) {
          const hy = midY + sampleAuditWave(headX, width) * amp;
          const glow = ctx.createRadialGradient(headX, hy, 0, headX, hy, 12);
          glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
          glow.addColorStop(0.35, 'rgba(251, 191, 36, 0.90)');
          glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(headX, hy, 12, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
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
    <div className="careflow-admin-root relative min-h-screen flex flex-col font-sans text-slate-50 antialiased selection:bg-amber-500/30 selection:text-amber-100">
      {/* Ambient Background Layer */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="ambient-dot-grid absolute inset-0 opacity-20" />
        <div className="absolute -top-36 -left-24 w-[460px] h-[460px] rounded-full bg-amber-500/12 blur-[140px]" />
        <div className="absolute -top-28 -right-24 w-[580px] h-[560px] rounded-full bg-cyan-500/16 blur-[145px]" />
        <div className="absolute bottom-[-130px] right-[26%] w-[520px] h-[420px] rounded-full bg-emerald-500/12 blur-[145px]" />

        <svg className="absolute inset-0 w-full h-full opacity-50" viewBox="0 0 1600 960" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="adminWaveA" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0" />
              <stop offset="32%" stopColor="#f59e0b" stopOpacity="0.14" />
              <stop offset="66%" stopColor="#06b6d4" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="adminWaveB" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
              <stop offset="52%" stopColor="#1d4ed8" stopOpacity="0.14" />
              <stop offset="86%" stopColor="#f59e0b" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </linearGradient>
            <filter id="adminWaveBlur" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
          </defs>
          <path
            d="M-120,840 C260,645 550,425 990,360 C1280,318 1495,180 1720,-40 L1720,88 C1465,308 1215,432 925,472 C520,526 245,724 -120,940 Z"
            fill="url(#adminWaveA)"
            filter="url(#adminWaveBlur)"
          />
          <path
            d="M-80,150 C310,285 645,215 1045,395 C1315,515 1510,645 1720,825 L1720,925 C1470,735 1260,600 990,485 C610,322 290,378 -80,242 Z"
            fill="url(#adminWaveB)"
            filter="url(#adminWaveBlur)"
          />
        </svg>
      </div>

      {/* Mobile Sticky Control Center Bar (< lg) */}
      <header className="sticky top-0 z-30 lg:hidden w-full bg-[#060e20]/88 backdrop-blur-xl border-b border-amber-400/20 px-4 py-2.5">
        <div className="max-w-[448px] mx-auto flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="font-extrabold text-white shrink-0">18</span>
            <span className="text-slate-400 shrink-0">Staff</span>
            <span className="text-slate-600">&bull;</span>
            <span className="font-extrabold text-emerald-300 shrink-0">{activeDeptCount}</span>
            <span className="text-slate-400 shrink-0">Depts</span>
            <span className="text-slate-600">&bull;</span>
            <span className="font-extrabold text-cyan-300 shrink-0">98%</span>
            <span className="text-slate-400 truncate">SLA</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/30 text-emerald-300 text-[9.5px] font-bold tracking-wider uppercase shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 dot-pulse" />
            SYSTEM SECURE
          </span>
        </div>
      </header>

      {/* Main 12-Column Split Grid */}
      <main className="relative z-10 flex-1 w-full grid grid-cols-1 lg:grid-cols-12 lg:min-h-screen">
        {/* Left Column — Frosted Glass Admin Sign-In Card */}
        <section className="lg:col-span-5 xl:col-span-5 flex items-center justify-center px-4 sm:px-6 pt-8 pb-16 lg:py-10">
          <div className="admin-auth-card w-full max-w-[440px] p-6 sm:p-8 view-enter">
            {/* Top Amber-to-Cyan Shimmer & Corner Blurs */}
            <div
              className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/85 to-cyan-300/65 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -top-24 -right-24 w-56 h-56 rounded-full bg-amber-500/[0.08] blur-3xl pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -bottom-24 -left-24 w-56 h-56 rounded-full bg-cyan-400/[0.06] blur-3xl pointer-events-none"
              aria-hidden="true"
            />

            <div className="relative z-10">
              {/* Top Row */}
              <div className="flex items-center justify-between gap-3 mb-7">
                <Link
                  to="/"
                  className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/75 hover:border-amber-400/45 text-xs font-medium text-slate-300 hover:text-white transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                  <span>Roles</span>
                </Link>

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/15 text-amber-200 border border-amber-400/38 text-[10px] font-bold tracking-[0.13em] uppercase shadow-[0_0_18px_rgba(245,158,11,0.22)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)]" />
                  ADMIN PORTAL
                </span>
              </div>

              {/* Header Row */}
              <div className="flex items-center gap-3.5 mb-6">
                <div className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center bg-gradient-to-br from-amber-500/25 via-orange-500/15 to-cyan-500/20 border border-amber-400/38 text-amber-300 shadow-[0_0_26px_rgba(245,158,11,0.26)]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-extrabold tracking-[0.18em] text-amber-300 uppercase">
                    CAREFLOW
                  </div>
                  <h1 className="text-[22px] sm:text-[24px] font-extrabold tracking-tight text-white leading-tight mt-0.5">
                    Welcome back, Admin
                  </h1>
                </div>
              </div>

              {/* Collapsible Error Alert */}
              <div className={`collapsible-wrap mb-4 ${errorMsg ? '' : 'is-collapsed'}`} role="alert" aria-live="polite">
                <div className="collapsible-inner">
                  <div className="rounded-xl px-3.5 py-2.5 bg-rose-500/10 border border-rose-500/35 flex items-start gap-2.5 text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 text-xs leading-relaxed">
                      <p className="font-semibold text-rose-100">Access denied</p>
                      <p className="opacity-90 mt-0.5 break-words">{errorMsg}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setErrorMsg('')}
                      aria-label="Dismiss alert"
                      className="w-6 h-6 rounded-md shrink-0 flex items-center justify-center opacity-75 hover:opacity-100 hover:bg-white/10 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Admin Sign-In Form */}
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {/* Admin Email */}
                <div>
                  <label htmlFor="adminEmailInput" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Admin Email
                  </label>
                  <div
                    className={`input-shell flex items-center gap-2.5 px-3 ${
                      invalidFields.email ? 'is-invalid' : demoFlash ? 'is-demo-flash' : ''
                    }`}
                  >
                    <Mail className="w-4 h-4 text-slate-500 shrink-0" />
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
                      className="flex-1 min-w-0 bg-transparent border-0 text-[13.5px] text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                    {email.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEmail('')}
                        aria-label="Clear admin email"
                        className="flex w-6 h-6 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="adminPasswordInput" className="block text-xs font-medium text-slate-200">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setSecurityModalOpen(true)}
                      className="text-[11px] font-medium text-slate-400 hover:text-amber-300 transition"
                    >
                      Locked out?
                    </button>
                  </div>
                  <div
                    className={`input-shell flex items-center gap-1.5 px-3 ${
                      invalidFields.password ? 'is-invalid' : demoFlash ? 'is-demo-flash' : ''
                    }`}
                  >
                    <Lock className="w-4 h-4 text-slate-500 shrink-0 mr-0.5" />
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
                      className="flex-1 min-w-0 bg-transparent border-0 text-[13.5px] text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                    {password.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPassword('')}
                        aria-label="Clear password"
                        className="flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      aria-pressed={showPass}
                      className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Primary CTA */}
                <button
                  type="submit"
                  className="cta-admin w-full h-12 rounded-xl text-sm font-bold text-slate-950 flex items-center justify-center gap-2 mt-2 focus:outline-none focus:ring-2 focus:ring-amber-400/55"
                >
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Access Admin Console</span>
                </button>

                {/* Demo Helper Button */}
                <button
                  type="button"
                  onClick={fillAdminDemo}
                  className="w-full h-11 rounded-xl bg-amber-500/[0.08] hover:bg-amber-500/[0.15] active:scale-[0.99] border border-amber-400/28 hover:border-amber-300/55 text-xs font-semibold text-amber-200 hover:text-amber-100 flex items-center justify-center gap-2 transition"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>Fill Admin Demo (admin@hospital.com)</span>
                </button>
              </form>

              {/* Security Footer */}
              <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-center gap-1.5 text-[11.5px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Protected administrator access &bull; 256-Bit Secure</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column — Hospital Control Center Showcase */}
        <aside className="hidden lg:flex lg:col-span-7 xl:col-span-7 flex-col justify-between px-10 xl:px-16 py-8 border-l border-slate-400/[0.12] bg-gradient-to-br from-[#061228]/65 via-[#060f22]/40 to-[#072132]/52 relative">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/12 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shadow-[0_0_22px_rgba(34,211,238,0.22)]">
                <Monitor className="w-5 h-5" />
              </div>
              <div className="leading-tight">
                <div className="text-xs font-extrabold tracking-[0.14em] text-white uppercase">
                  HOSPITAL CONTROL CENTER
                </div>
                <div className="text-[11px] font-medium tracking-[0.09em] text-slate-400 uppercase mt-0.5">
                  LIVE GOVERNANCE &amp; AUDIT
                </div>
              </div>
            </div>

            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/12 border border-emerald-400/32 text-emerald-300 text-[11px] font-bold tracking-[0.14em] uppercase shadow-[0_0_20px_rgba(16,185,129,0.18)]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 dot-pulse" />
              SYSTEM SECURE
            </span>
          </div>

          {/* Center Command Showcase */}
          <div className="w-full max-w-[660px] mx-auto my-auto py-6 space-y-4">
            {/* Editorial Intro */}
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/12 border border-amber-400/28 text-amber-200 text-[10px] font-bold tracking-[0.15em] uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                GOVERNANCE &amp; COMPLIANCE
              </span>
              <h2 className="text-3xl xl:text-[37px] font-extrabold tracking-tight text-white leading-[1.14]">
                Hospital oversight,{' '}
                <span className="bg-gradient-to-r from-amber-200 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                  secured end to end.
                </span>
              </h2>
              <p className="text-[13.5px] text-slate-400 leading-relaxed max-w-[540px]">
                Verify incoming physician and desk credentials, supervise live OPD dispatch across all{' '}
                {activeDeptCount} departments, and audit triage ML models from one restricted console.
              </p>
            </div>

            {/* 3-Column Hospital KPI Strip */}
            <div className={`command-card rounded-2xl p-5 grid grid-cols-3 divide-x divide-slate-700/50 ${cardHighlightCls('kpi')}`}>
              <div className="pr-4">
                <div className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                  STAFF ON DUTY
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl xl:text-[34px] font-extrabold text-white tracking-tight tabular-nums leading-none">
                    18
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Active
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1.5">Doctors, Nurses &amp; Desk</div>
              </div>

              <div className="px-5">
                <div className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                  ACTIVE DEPARTMENTS
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl xl:text-[34px] font-extrabold text-emerald-300 glow-emerald tracking-tight tabular-nums leading-none">
                    {activeDeptCount}
                  </span>
                  <span className="text-[10.5px] font-semibold text-slate-400">
                    / {activeDeptCount} online
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1.5">OPD &amp; Emergency 24/7</div>
              </div>

              <div className="pl-5">
                <div className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                  DISPATCH SLA
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl xl:text-[34px] font-extrabold text-sky-300 glow-cyan tracking-tight tabular-nums leading-none">
                    98%
                  </span>
                  <span className="text-[10.5px] font-semibold text-cyan-200">+1.2%</span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden" aria-hidden="true">
                  <div className="h-full w-[98%] rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" />
                </div>
              </div>
            </div>

            {/* 2-Column Governance Cards */}
            <div className="grid grid-cols-2 gap-4">
              {/* STAFF VERIFICATION */}
              <div className={`command-card rounded-2xl p-5 flex flex-col justify-between gap-3 ${cardHighlightCls('verification')}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold tracking-[0.14em] text-amber-300 uppercase">
                    STAFF VERIFICATION
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-amber-500/12 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-white tracking-tight leading-snug">
                    License &amp; Credential Review
                  </h3>
                  <p className="text-[12px] text-slate-400 mt-1 leading-relaxed">
                    Approve or reject Doctor &amp; Receptionist registrations
                  </p>
                </div>
                <div className="pt-2.5 border-t border-slate-700/50 flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 dot-pulse-amber" />
                    {pendingApprovalsCount} Pending Approval{pendingApprovalsCount === 1 ? '' : 's'}
                  </span>
                  <span className="text-slate-500 font-mono text-[10.5px]">3 Docs/ea</span>
                </div>
              </div>

              {/* ROLE-BASED GUARD */}
              <div className={`command-card rounded-2xl p-5 flex flex-col justify-between gap-3 ${cardHighlightCls('guard')}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold tracking-[0.14em] text-emerald-300 uppercase">
                    ROLE-BASED GUARD
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-4 h-4" />
                  </span>
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-white tracking-tight leading-snug">
                    256-Bit SSL &bull; Audit Active
                  </h3>
                  <p className="text-[12px] text-slate-400 mt-1 inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span>Counters 01&ndash;04 Monitored</span>
                  </p>
                </div>
                <div className="pt-2.5 border-t border-slate-700/50 flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    SimpleJWT Enforced
                  </span>
                  <span className="text-slate-500 font-mono text-[10.5px]">30m / 7d</span>
                </div>
              </div>
            </div>

            {/* AI ML & Audit Telemetry Strip */}
            <div className={`command-card rounded-2xl p-4 ${cardHighlightCls('ml')}`}>
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.11em] text-slate-300 uppercase">
                  <Activity className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span>AI ML &amp; AUDIT TELEMETRY</span>
                </div>
                <div className="flex items-center gap-2 text-[10.5px] font-semibold">
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/12 border border-cyan-400/30 text-cyan-200 tabular-nums">
                    Triage 94.6%
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/30 text-emerald-200 tabular-nums">
                    MAE 2.3m
                  </span>
                </div>
              </div>

              <div
                ref={canvasWrapRef}
                className="w-full h-[58px] rounded-xl bg-[#040b19]/85 border border-slate-800/80 overflow-hidden"
              >
                <canvas ref={canvasRef} className="w-full h-full block" />
              </div>
            </div>

            {/* Interactive 4-Module Switcher Bar */}
            <div
              onMouseEnter={() => setCyclePaused(true)}
              onMouseLeave={() => setCyclePaused(false)}
              className="space-y-1.5"
            >
              <div
                className="flex items-center justify-between gap-1 p-1.5 rounded-2xl bg-[#08132a]/78 backdrop-blur-xl border border-slate-700/60"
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
                      className={`flex-1 px-2 py-2 rounded-xl border text-[10px] font-bold tracking-[0.09em] uppercase transition whitespace-nowrap ${
                        active
                          ? 'border-amber-400/45 bg-gradient-to-r from-amber-500/18 to-cyan-500/16 text-amber-200 shadow-[0_0_18px_-4px_rgba(245,158,11,0.40)]'
                          : 'border-transparent text-slate-400 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      {mod.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11.5px] text-slate-400 text-center">{activeModule.caption}</p>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-800/75 text-[11px] font-bold tracking-[0.13em] uppercase">
            <div className="inline-flex items-center gap-2 text-slate-300">
              <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>ADMINISTRATIVE CONTROL CONSOLE</span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/[0.08] border border-amber-400/25 text-amber-200/90 text-[10px] tracking-[0.14em]">
              <Lock className="w-3 h-3 text-amber-300" />
              SYSTEM RESTRICTED
            </span>
          </div>
        </aside>
      </main>

      {/* Modal: Admin Lockout / Security Desk Recovery */}
      {securityModalOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSecurityModalOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="secHelpTitle"
        >
          <div className="modal-pop w-full max-w-[410px] rounded-3xl p-6 bg-[#091328]/97 border border-amber-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_28px_68px_-16px_rgba(0,0,0,0.92)]">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <span className="text-[10px] font-bold tracking-[0.16em] text-amber-300 uppercase">
                  RESTRICTED ACCESS
                </span>
                <h2 id="secHelpTitle" className="text-lg font-bold text-white mt-0.5">
                  Administrator Recovery
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-slate-700/60 text-slate-300 hover:text-white flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Self-service password resets are disabled for root hospital administrators. Verify your
              identity with Systems Security or use the Django management console to rotate
              credentials.
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#050c1d]/90 border border-slate-700/70">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Security Desk Email
                  </div>
                  <div className="text-white font-semibold truncate">support@hqm-health.org</div>
                </div>
                <button
                  type="button"
                  onClick={() => emailOrCopy('support@hqm-health.org')}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 font-semibold shrink-0 hover:bg-amber-500/25 transition"
                >
                  Copy
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#050c1d]/90 border border-slate-700/70">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    24/7 IT Hotline
                  </div>
                  <div className="text-white font-semibold">1800-419-7890</div>
                </div>
                <button
                  type="button"
                  onClick={() => callOrCopyNumber('1800-419-7890', 'IT Security Hotline')}
                  className="px-2.5 py-1 rounded-lg bg-cyan-400/12 border border-cyan-400/30 text-cyan-200 font-semibold shrink-0 hover:bg-cyan-400/22 transition"
                >
                  Copy
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSecurityModalOpen(false)}
              className="w-full h-10 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-slate-600/60 text-xs font-semibold text-white mt-5 transition"
            >
              Back to Admin Sign In
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
