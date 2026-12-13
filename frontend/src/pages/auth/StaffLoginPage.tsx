import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { verificationService } from '../../services/verificationService';
import { ForgotPasswordModal } from '../../components/common/CareFlowModals';
import { ObsidianAuthLayout } from '../../components/auth/ObsidianAuthLayout';

type StaffProfileKey = 'doctor' | 'receptionist' | 'nurse';

const STAFF_TELEMETRY_PROFILES: Record<
  StaffProfileKey,
  {
    eyebrow: string;
    code: string;
    subline: string;
    suiteTitle: string;
    name: string;
    feature: string;
    footer: string;
    step: number;
  }
> = {
  doctor: {
    eyebrow: 'VERIFIED PHYSICIAN',
    code: '#ST-201',
    subline: '15 Departments • Live Consultation Room',
    suiteTitle: 'CLINICAL SUITE',
    name: 'Dr. Priya Sharma',
    feature: 'AI Symptom Triage & Live Slots',
    footer: 'General Medicine • On Duty',
    step: 3,
  },
  receptionist: {
    eyebrow: 'FRONT DESK LEAD',
    code: '#RC-104',
    subline: 'Check-In, Walk-In Tokens & Slips',
    suiteTitle: 'RECEPTION DESK',
    name: 'Front Desk Station 02',
    feature: 'Instant QR Pass & Queue Caller',
    footer: '9 Desk Tabs • Shift Active',
    step: 1,
  },
  nurse: {
    eyebrow: 'NURSE TRIAGE CARE',
    code: '#NR-308',
    subline: 'Vitals Recording & Auto-Escalation',
    suiteTitle: 'TRIAGE CENTER',
    name: 'Triage Bay 01',
    feature: 'BP, Pulse, Temp & SpO2 Alerts',
    footer: '4 Triage Tabs • Station Ready',
    step: 2,
  },
};

export const StaffLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { loginStaff } = useAuth();
  const { showToast } = useToast();

  const roleParam = (searchParams.get('role') || '').toLowerCase();
  const routeState = (location.state as { email?: string } | null) ?? {};

  const initialProfile: StaffProfileKey =
    roleParam === 'receptionist' ? 'receptionist' : roleParam === 'nurse' ? 'nurse' : 'doctor';

  const initialIdentifier = useMemo(() => {
    if (routeState.email) return routeState.email;
    if (roleParam === 'receptionist') return 'receptionist@hospital.org';
    if (roleParam === 'doctor') return 'priya.sharma@hospital.org';
    return verificationService.getRememberedEmail() || 'priya.sharma@hospital.org';
  }, [routeState.email, roleParam]);

  const [activeProfile, setActiveProfile] = useState<StaffProfileKey>(initialProfile);
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [demoBumpKey, setDemoBumpKey] = useState(0);

  const isPendingError =
    /pending|approval|administrator review|verification/i.test(errorMessage);

  const activeTelemetry = STAFF_TELEMETRY_PROFILES[activeProfile];

  const handleIdentifierChange = (val: string) => {
    setIdentifier(val);
    if (errorMessage) setErrorMessage('');
    const low = val.toLowerCase();
    if (low.includes('reception')) setActiveProfile('receptionist');
    else if (low.includes('nurse')) setActiveProfile('nurse');
    else setActiveProfile('doctor');
  };

  const applyStaffDemo = (which: 'doctor' | 'receptionist') => {
    setErrorMessage('');
    if (which === 'doctor') {
      setIdentifier('priya.sharma@hospital.org');
      setPassword('DoctorPass123!');
      setActiveProfile('doctor');
      showToast('Filled Doctor Demo credentials (Dr. Priya Sharma)', 'info');
    } else {
      setIdentifier('receptionist@hospital.org');
      setPassword('ReceptionPass123!');
      setActiveProfile('receptionist');
      showToast('Filled Receptionist Demo credentials', 'info');
    }
    setDemoBumpKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanId = identifier.trim();
    if (!cleanId) {
      setErrorMessage('Please enter your staff email or mobile number.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your staff password.');
      return;
    }

    setLoading(true);
    try {
      const result = await loginStaff(cleanId, password);
      if (!result.ok || !result.staff) {
        setErrorMessage(
          result.error || 'Invalid staff credentials. Check your email and password.',
        );
        return;
      }

      const roleLow = result.staff.role.toLowerCase();
      verificationService.setRememberedEmail(cleanId);
      showToast(`Signed in as ${result.staff.name} (${result.staff.role})`, 'success');

      if (roleLow.includes('nurse')) {
        navigate('/nurse', { replace: true });
      } else if (roleLow.includes('reception')) {
        navigate('/receptionist', { replace: true });
      } else {
        navigate('/doctor', { replace: true });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <ObsidianAuthLayout
        accent="indigo"
        leftColClassName="lg:col-span-6 xl:col-span-5"
        rightColClassName="lg:col-span-6 xl:col-span-7"
        stickyRight={true}
        mobileStrip={{
          leftCode: activeTelemetry.code,
          middleText: activeTelemetry.name,
          rightText: activeTelemetry.eyebrow,
          badgeLabel: 'SYNCED',
          sticky: true,
        }}
        rightHeaderSubtitle="STAFF ACCESS • VERIFIED CREDENTIALS"
        rightEyebrow="CLINICAL WORKSPACE GATEWAY"
        rightHeadline={
          <>
            Clinical command,{' '}
            <span className="bg-gradient-to-r from-cyan-300 via-indigo-300 to-violet-400 bg-clip-text text-transparent">
              synced in real time.
            </span>
          </>
        }
        rightSubtitle="Manage live OPD tokens, record pre-consult vitals, issue structured e-prescriptions, and coordinate seamlessly across all 15 hospital departments."
        controlledStepIndex={activeTelemetry.step}
        perkChips={[
          { label: '11-Tab Doctor Suite', dotClassName: 'bg-indigo-400' },
          { label: 'Pre-Consult Vitals Triage', dotClassName: 'bg-teal-400' },
          { label: 'Digital e-Rx Studio', dotClassName: 'bg-cyan-400' },
        ]}
        card1={{
          eyebrow: activeTelemetry.eyebrow,
          eyebrowClassName: 'text-cyan-300',
          rightIcon: <CheckCircle2 className="w-[18px] h-[18px] text-emerald-400" />,
          heading: (
            <span className="bg-gradient-to-r from-white via-cyan-100 to-indigo-300 bg-clip-text text-transparent">
              {activeTelemetry.code}
            </span>
          ),
          headingBumpKey: demoBumpKey,
          subline: activeTelemetry.subline,
          footer: (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
              <span>Role-Gated Workspace Access</span>
            </>
          ),
        }}
        card2={{
          eyebrow: activeTelemetry.suiteTitle,
          eyebrowClassName: 'text-indigo-300',
          rightIcon: <CalendarCheck2 className="w-[18px] h-[18px] text-cyan-300" />,
          title: activeTelemetry.name,
          featureLine: (
            <>
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{activeTelemetry.feature}</span>
            </>
          ),
          footer: (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate">{activeTelemetry.footer}</span>
            </>
          ),
        }}
      >
        <div className="auth-card auth-card--indigo w-full max-w-[448px] p-6 sm:p-7 view-enter">
          {/* Clipped decorative sheen layer */}
          <div className="absolute inset-0 rounded-[24px] overflow-hidden pointer-events-none" aria-hidden="true">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/80 to-cyan-300/65" />
            <div className="absolute -top-24 -right-24 w-56 h-56 rounded-full bg-indigo-500/[0.08] blur-3xl" />
            <div className="absolute -bottom-24 -left-24 w-56 h-56 rounded-full bg-cyan-400/[0.06] blur-3xl" />
          </div>

          <div className="relative z-10">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3 mb-6">
              <Link
                to="/"
                className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/70 hover:border-indigo-400/45 text-xs font-medium text-slate-300 hover:text-white transition"
              >
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>Roles</span>
              </Link>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-indigo-500/20 to-cyan-500/15 text-indigo-200 border border-indigo-400/35 text-[10px] font-bold tracking-[0.12em] uppercase shadow-[0_0_16px_rgba(99,102,241,0.22)]">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.9)]" />
                STAFF PORTAL
              </span>
            </div>

            {/* Title Row */}
            <div className="flex items-start gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center bg-gradient-to-br from-blue-500/25 via-indigo-500/20 to-violet-500/25 border border-indigo-400/35 text-indigo-300 shadow-[0_0_24px_rgba(99,102,241,0.26)]">
                <Stethoscope className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-white leading-tight">
                  Clinical Staff Sign In
                </h1>
                <p className="text-[13px] text-slate-400 mt-0.5 leading-snug">
                  Doctor, Receptionist &amp; Nurse workspace access
                </p>
              </div>
            </div>

            {/* Collapsible Alert Box (supports amber pending approval & rose error) */}
            <div className={`collapsible-wrap mb-4 ${errorMessage ? '' : 'is-collapsed'}`} role="alert" aria-live="polite">
              <div className="collapsible-inner">
                <div
                  className={`rounded-xl px-3.5 py-2.5 border flex items-start gap-2.5 ${
                    isPendingError
                      ? 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                  }`}
                >
                  {isPendingError ? (
                    <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0 text-xs leading-relaxed">
                    <p className={`font-semibold ${isPendingError ? 'text-amber-100' : 'text-rose-100'}`}>
                      {isPendingError ? 'Pending Administrator Verification' : 'Unable to sign in'}
                    </p>
                    <p className="opacity-90 mt-0.5 break-words">{errorMessage}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMessage('')}
                    aria-label="Dismiss alert"
                    className="w-6 h-6 rounded-md shrink-0 flex items-center justify-center opacity-75 hover:opacity-100 hover:bg-white/10 transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Staff Login Form */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="staffLoginId" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Email or Mobile Number
                </label>
                <div className="input-shell flex items-center gap-2.5 px-3">
                  <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    id="staffLoginId"
                    type="text"
                    autoComplete="username"
                    placeholder="priya.sharma@hospital.org"
                    value={identifier}
                    onChange={(e) => handleIdentifierChange(e.target.value)}
                    className="flex-1 min-w-0 bg-transparent border-0 text-[13.5px] text-slate-100 placeholder-slate-500 focus:outline-none"
                  />
                  {identifier.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIdentifier('')}
                      aria-label="Clear email or mobile"
                      className="flex w-6 h-6 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="staffLoginPassword" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Password
                </label>
                <div className="input-shell flex items-center gap-1.5 px-3">
                  <Lock className="w-4 h-4 text-slate-500 shrink-0 mr-0.5" />
                  <input
                    id="staffLoginPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter staff password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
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
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Utility Row */}
              <div className="flex items-center justify-between gap-3 pt-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className="font-medium text-cyan-300 hover:text-cyan-200 hover:underline underline-offset-4 transition"
                >
                  Forgot Password?
                </button>
                <Link
                  to="/staff/register"
                  className="font-semibold text-white hover:text-indigo-300 hover:underline underline-offset-4 transition"
                >
                  Create Account
                </Link>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={loading}
                className="cta-primary cta-primary--indigo group w-full h-12 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {loading && (
                  <span
                    className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Verifying credentials...' : 'Sign In to Workspace'}</span>
                {!loading && (
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                )}
              </button>
            </form>

            {/* Quick Demo Credentials Box */}
            <div className="mt-5 rounded-2xl p-4 bg-[#060d1f]/75 border border-slate-700/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.15em] text-slate-400 uppercase">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                  QUICK DEMO CREDENTIALS
                </span>
                <span className="text-[10px] text-slate-500 font-medium">1-click fill</span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyStaffDemo('doctor')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-500/12 hover:bg-blue-500/22 border border-blue-400/35 hover:border-blue-300/60 text-xs font-semibold text-blue-200 hover:text-white transition"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  Doctor Demo
                </button>
                <button
                  type="button"
                  onClick={() => applyStaffDemo('receptionist')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-500/12 hover:bg-violet-500/22 border border-violet-400/35 hover:border-violet-300/60 text-xs font-semibold text-violet-200 hover:text-white transition"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                  Receptionist Demo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveProfile('nurse');
                    setDemoBumpKey((k) => k + 1);
                    navigate('/nurse');
                  }}
                  className="group inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-500/12 hover:bg-teal-500/22 border border-teal-400/35 hover:border-teal-300/60 text-xs font-semibold text-teal-200 hover:text-white transition"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
                  Open Nurse Triage Desk
                  <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            </div>

            {/* Security Footer */}
            <div className="mt-4 pt-3.5 border-t border-slate-800/80 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Verified staff authentication &bull; SimpleJWT Protected</span>
            </div>
          </div>
        </div>
      </ObsidianAuthLayout>

      <ForgotPasswordModal
        open={forgotModalOpen}
        initialEmail={identifier}
        isStaff={true}
        variant="obsidian"
        onClose={() => setForgotModalOpen(false)}
      />
    </>
  );
};
