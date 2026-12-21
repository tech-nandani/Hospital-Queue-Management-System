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
            <span className="text-[#0F766E] dark:text-teal-300">
              synced in real time.
            </span>
          </>
        }
        rightSubtitle="Manage live OPD tokens, record pre-consult vitals, issue structured e-prescriptions, and coordinate seamlessly across all 15 hospital departments."
        controlledStepIndex={activeTelemetry.step}
        perkChips={[
          { label: '11-Tab Doctor Suite', dotClassName: 'bg-[#0F2942] dark:bg-sky-400' },
          { label: 'Pre-Consult Vitals Triage', dotClassName: 'bg-emerald-500' },
          { label: 'Digital e-Rx Studio', dotClassName: 'bg-[#0F766E] dark:bg-teal-400' },
        ]}
        card1={{
          eyebrow: activeTelemetry.eyebrow,
          eyebrowClassName: 'text-[#0F766E] dark:text-teal-300',
          rightIcon: <CheckCircle2 className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400" />,
          heading: (
            <span className="text-[#0F2438] dark:text-white">
              {activeTelemetry.code}
            </span>
          ),
          headingBumpKey: demoBumpKey,
          subline: activeTelemetry.subline,
          footer: (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F2942] dark:bg-sky-400" />
              <span>Role-Gated Workspace Access</span>
            </>
          ),
        }}
        card2={{
          eyebrow: activeTelemetry.suiteTitle,
          eyebrowClassName: 'text-[#0F2942] dark:text-sky-300',
          rightIcon: <CalendarCheck2 className="h-[18px] w-[18px] text-[#0F766E] dark:text-teal-300" />,
          title: activeTelemetry.name,
          featureLine: (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{activeTelemetry.feature}</span>
            </>
          ),
          footer: (
            <>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="truncate">{activeTelemetry.footer}</span>
            </>
          ),
        }}
      >
        <div className="auth-card auth-card--indigo view-enter w-full max-w-[448px] p-6 sm:p-7">
          <div className="relative z-10">
            {/* Top Bar */}
            <div className="mb-6 flex items-center justify-between gap-3">
              <Link
                to="/"
                className="group inline-flex items-center gap-1.5 rounded-full border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-1.5 text-xs font-medium text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/70 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-teal-400/45 dark:hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>Roles</span>
              </Link>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F2942]/20 bg-[#0F2942]/10 px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] text-[#0F2942] uppercase dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0F2942] dark:bg-sky-400" />
                STAFF PORTAL
              </span>
            </div>

            {/* Title Row */}
            <div className="mb-5 flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#0F2942]/20 bg-[#0F2942]/10 text-[#0F2942] dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-300">
                <Stethoscope className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-[22px] leading-tight font-bold tracking-tight text-[#0F2438] sm:text-[24px] dark:text-white">
                  Clinical Staff Sign In
                </h1>
                <p className="mt-0.5 text-[13px] leading-snug text-[#5A7288] dark:text-slate-400">
                  Doctor, Receptionist &amp; Nurse workspace access
                </p>
              </div>
            </div>

            {/* Collapsible Alert Box */}
            <div className={`collapsible-wrap mb-4 ${errorMessage ? '' : 'is-collapsed'}`} role="alert" aria-live="polite">
              <div className="collapsible-inner">
                <div
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 ${
                    isPendingError
                      ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/10 dark:text-amber-200'
                      : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200'
                  }`}
                >
                  {isPendingError ? (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  <div className="min-w-0 flex-1 text-xs leading-relaxed">
                    <p className={`font-semibold ${isPendingError ? 'text-amber-900 dark:text-amber-100' : 'text-rose-900 dark:text-rose-100'}`}>
                      {isPendingError ? 'Pending Administrator Verification' : 'Unable to sign in'}
                    </p>
                    <p className="mt-0.5 break-words opacity-90">{errorMessage}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMessage('')}
                    aria-label="Dismiss alert"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-75 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Staff Login Form */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="staffLoginId" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                  Email or Mobile Number
                </label>
                <div className="input-shell flex items-center gap-2.5 px-3">
                  <Mail className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                  <input
                    id="staffLoginId"
                    type="text"
                    autoComplete="username"
                    placeholder="priya.sharma@hospital.org"
                    value={identifier}
                    onChange={(e) => handleIdentifierChange(e.target.value)}
                    className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                  />
                  {identifier.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIdentifier('')}
                      aria-label="Clear email or mobile"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="staffLoginPassword" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                  Password
                </label>
                <div className="input-shell flex items-center gap-1.5 px-3">
                  <Lock className="mr-0.5 h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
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
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Utility Row */}
              <div className="flex items-center justify-between gap-3 pt-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className="font-medium text-[#0F766E] underline-offset-4 transition hover:underline dark:text-teal-300"
                >
                  Forgot Password?
                </button>
                <Link
                  to="/staff/register"
                  className="font-semibold text-[#0F2438] underline-offset-4 transition hover:text-[#0F766E] hover:underline dark:text-white dark:hover:text-teal-300"
                >
                  Create Account
                </Link>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={loading}
                className="cta-primary cta-primary--indigo group flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white focus:ring-2 focus:ring-[#0F766E]/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-75"
              >
                {loading && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Verifying credentials...' : 'Sign In to Workspace'}</span>
                {!loading && (
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                )}
              </button>
            </form>

            {/* Quick Demo Credentials Box */}
            <div className="mt-5 rounded-2xl border border-[#D8E2E9] bg-[#EEF3F6] p-4 dark:border-slate-700/60 dark:bg-[#0E1722]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.15em] text-[#5A7288] uppercase dark:text-slate-400">
                  <KeyRound className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-400" />
                  QUICK DEMO CREDENTIALS
                </span>
                <span className="text-[10px] font-medium text-[#5A7288] dark:text-slate-500">1-click fill</span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyStaffDemo('doctor')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 transition hover:bg-sky-100 dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200 dark:hover:bg-sky-500/25"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-600 dark:bg-sky-400" />
                  Doctor Demo
                </button>
                <button
                  type="button"
                  onClick={() => applyStaffDemo('receptionist')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400" />
                  Receptionist Demo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveProfile('nurse');
                    setDemoBumpKey((k) => k + 1);
                    navigate('/nurse');
                  }}
                  className="group inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                  Open Nurse Triage Desk
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            </div>

            {/* Security Footer */}
            <div className="mt-4 flex items-center justify-center gap-1.5 border-t border-[#D8E2E9] pt-3.5 text-[11px] text-[#5A7288] dark:border-slate-800/80 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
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
