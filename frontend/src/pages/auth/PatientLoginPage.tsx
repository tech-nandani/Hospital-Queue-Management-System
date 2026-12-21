import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ForgotPasswordModal } from '../../components/common/CareFlowModals';
import {
  GoogleAccountPickerModal,
  GoogleAccountSelectPayload,
  GoogleSignInButton,
} from '../../components/common/GoogleAuthControls';
import { ObsidianAuthLayout } from '../../components/auth/ObsidianAuthLayout';

export const PatientLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { loginPatient, loginPatientGoogle, rememberedPatientEmail, rememberedAccounts, forgetRememberedAccount } = useAuth();
  const { showToast } = useToast();
  const exchangedCodeRef = useRef<string | null>(null);

  const routeState = (location.state as {
    email?: string;
    bookingDept?: string;
    bookingDoctor?: string;
  } | null) ?? {};

  const redirectParam = searchParams.get('redirect');
  const bookingDept = routeState.bookingDept || searchParams.get('department') || (redirectParam === 'book' ? 'Cardiology' : '');
  const bookingDoctor = routeState.bookingDoctor || searchParams.get('doctor') || (redirectParam === 'book' ? 'Dr. Vikram Sen' : '');
  const hasBookingContext = Boolean(redirectParam === 'book' || routeState.bookingDept || routeState.bookingDoctor);

  const [emailOrMobile, setEmailOrMobile] = useState(routeState.email || rememberedPatientEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [bookingBannerVisible, setBookingBannerVisible] = useState(hasBookingContext);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  useEffect(() => {
    setBookingBannerVisible(hasBookingContext);
  }, [hasBookingContext]);

  const navigateAfterSignIn = () => {
    if (bookingBannerVisible && bookingDept) {
      navigate('/patient', {
        replace: true,
        state: {
          initialTab: 'book',
          bookingDept,
          bookingDoctor,
        },
      });
    } else {
      navigate('/patient', { replace: true });
    }
  };

  useEffect(() => {
    const authCode = searchParams.get('code');
    if (!authCode || exchangedCodeRef.current === authCode) return;
    exchangedCodeRef.current = authCode;
    const redirectUri = `${window.location.origin}${window.location.pathname}`;
    const cleaned = new URLSearchParams(searchParams);
    cleaned.delete('code');
    cleaned.delete('scope');
    cleaned.delete('authuser');
    cleaned.delete('prompt');
    setSearchParams(cleaned, { replace: true });

    setGoogleLoading(true);
    setErrorMessage('');
    loginPatientGoogle({ code: authCode, redirect_uri: redirectUri })
      .then((profile) => {
        showToast(`Signed in via Google as ${profile.name}`, 'success');
        navigateAfterSignIn();
      })
      .catch((err) => {
        setErrorMessage(err instanceof Error ? err.message : 'Google OAuth sign-in failed.');
      })
      .finally(() => {
        setGoogleLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanId = emailOrMobile.trim();
    if (!cleanId) {
      setErrorMessage('Please enter your email or mobile number.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const profile = await loginPatient(cleanId, password);
      showToast(`Welcome back, ${profile.name}!`, 'success');
      navigateAfterSignIn();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Invalid email/mobile number or password.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSelect = async (payload: GoogleAccountSelectPayload) => {
    setGoogleModalOpen(false);
    setErrorMessage('');
    setGoogleLoading(true);
    try {
      const profile = await loginPatientGoogle(payload);
      showToast(`Signed in via Google as ${profile.name}`, 'success');
      navigateAfterSignIn();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const ctaLabel = bookingBannerVisible ? 'Sign In & Continue Booking' : 'Sign In';

  return (
    <>
      <ObsidianAuthLayout
        accent="cyan"
        leftColClassName="lg:col-span-5 xl:col-span-5"
        rightColClassName="lg:col-span-7 xl:col-span-7"
        stickyRight={false}
        mobileStrip={{
          leftCode: '#A-104',
          middleText: bookingDept || 'Cardiology',
          rightText: '~8m wait',
          badgeLabel: 'OPD LIVE',
          sticky: false,
        }}
        rightHeaderSubtitle="OPD LIVE • QUEUE TELEMETRY"
        rightEyebrow="REAL-TIME OUTPATIENT FLOW"
        rightHeadline={
          <>
            Track your token live, from{' '}
            <span className="text-[#0F766E] dark:text-teal-300">
              check-in to consult.
            </span>
          </>
        }
        rightSubtitle="AI symptom triage, accurate wait-time estimates, and instant doctor assignment — synced directly with reception."
        defaultStepIndex={2}
        showStepCaption={true}
        card1={{
          eyebrow: 'QUEUE BOARD',
          eyebrowClassName: 'text-[#0F766E] dark:text-teal-300',
          rightIcon: <CheckCircle2 className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400" />,
          heading: <span className="text-[#0F2438] dark:text-white">#A-104</span>,
          subline: `${bookingDept || 'Cardiology'} & OPD • ~8m est. wait`,
          footer: (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E] dark:bg-teal-400" />
              Counter 02 &bull; Now Serving
            </>
          ),
        }}
        card2={{
          eyebrow: 'OPD ASSIGNMENT',
          eyebrowClassName: 'text-[#0F2942] dark:text-sky-300',
          rightIcon: <Calendar className="h-[17px] w-[17px] text-[#0F766E] dark:text-teal-300" />,
          title: bookingDoctor || 'Dr. Vikram Sen',
          featureLine: (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>AI Symptom Triage &amp; Live Slots</span>
            </>
          ),
          footer: (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Available Today
            </>
          ),
        }}
      >
        <div className="auth-glass-card mx-auto w-full max-w-[440px] p-[28px] sm:p-[32px]">
          {/* Top Bar */}
          <div className="mb-6 flex items-center justify-between gap-3">
            <Link
              to="/"
              className="group inline-flex items-center gap-1.5 rounded-full border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-1.5 text-xs font-medium text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/70 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-teal-400/40 dark:hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>Roles</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#0F766E] uppercase dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E] dark:bg-teal-400" />
              PATIENT PORTAL
            </span>
          </div>

          {/* Header Row */}
          <div className="mb-5 flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300">
              <Building2 className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[24px] leading-tight font-bold tracking-tight text-[#0F2438] dark:text-white">
                Patient Sign In
              </h1>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[#5A7288] dark:text-slate-400">
                Book visits, track live queue tokens, and consult AI Care
              </p>
            </div>
          </div>

          {/* Collapsible Booking Redirect Context Banner */}
          <div className={`collapsible-wrap mb-4 ${bookingBannerVisible ? '' : 'is-collapsed'}`}>
            <div className="collapsible-inner">
              <div className="booking-redirect-banner">
                <span className="booking-accent-bar" aria-hidden="true" />
                <div className="flex items-start gap-3 py-3 pr-3 pl-4">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/25 dark:bg-teal-400/15 dark:text-teal-300">
                    <CalendarClock className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] leading-snug font-semibold text-[#0F2438] dark:text-white">
                      Continue your appointment booking
                    </p>
                    <p className="mt-0.5 text-[12px] leading-relaxed break-words whitespace-normal text-[#334E68] dark:text-slate-300/90">
                      Sign in to book{' '}
                      <span className="font-semibold text-[#0F766E] dark:text-teal-200">
                        {bookingDept} &middot; {bookingDoctor}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBookingBannerVisible(false)}
                    aria-label="Dismiss booking context banner"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5A7288] transition hover:bg-slate-200/60 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Inline Error Alert Box */}
          <div
            className={`collapsible-wrap mb-4 ${errorMessage ? '' : 'is-collapsed'}`}
            role="alert"
            aria-live="polite"
          >
            <div className="collapsible-inner">
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="min-w-0 flex-1 leading-relaxed break-words whitespace-normal">
                  {errorMessage}
                </span>
                <button
                  type="button"
                  onClick={() => setErrorMessage('')}
                  aria-label="Dismiss error message"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-rose-700/80 transition hover:bg-rose-200/60 dark:text-rose-300/80 dark:hover:bg-rose-400/20 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Sign-In Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Email or Mobile Number */}
            <div>
              <label htmlFor="identifierInput" className="mb-1.5 block text-[12.5px] font-medium text-[#334E68] dark:text-slate-200">
                Email or Mobile Number
              </label>
              <div className="input-shell flex items-center gap-2 px-3">
                <Mail className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                <input
                  id="identifierInput"
                  type="text"
                  autoComplete="username"
                  placeholder="you@example.com or +91 98765 43210"
                  value={emailOrMobile}
                  onChange={(e) => {
                    setEmailOrMobile(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-white dark:placeholder-slate-500"
                />
                {emailOrMobile.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEmailOrMobile('')}
                    aria-label="Clear email or mobile number"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="passwordInput" className="mb-1.5 block text-[12.5px] font-medium text-[#334E68] dark:text-slate-200">
                Password
              </label>
              <div className="input-shell flex items-center gap-1.5 px-3">
                <Lock className="mr-0.5 h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                <input
                  id="passwordInput"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-white dark:placeholder-slate-500"
                />
                {password.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPassword('')}
                    aria-label="Clear password"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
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
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <label htmlFor="rememberCheck" className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-[#334E68] select-none dark:text-slate-300">
                <input
                  id="rememberCheck"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="custom-cyan-check"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className="text-[12.5px] font-medium text-[#0F766E] underline-offset-4 transition hover:underline dark:text-teal-300"
              >
                Forgot Password?
              </button>
            </div>

            {/* Primary CTA Button */}
            <button
              type="submit"
              disabled={loading || googleLoading}
              className="cta-primary group mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[14px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-75"
            >
              {loading && (
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                  aria-hidden="true"
                />
              )}
              <span>{loading ? 'Signing in...' : ctaLabel}</span>
              {!loading && (
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-[#D8E2E9] dark:bg-slate-700/60" />
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#5A7288] uppercase dark:text-slate-500">OR</span>
            <div className="h-px flex-1 bg-[#D8E2E9] dark:bg-slate-700/60" />
          </div>

          {/* Continue with Google */}
          <GoogleSignInButton
            label="Continue with Google"
            loading={googleLoading}
            variant="obsidian"
            onClick={() => setGoogleModalOpen(true)}
          />

          {/* Footer Link */}
          <p className="mt-6 text-center text-[12.5px] text-[#5A7288] dark:text-slate-400">
            Don&apos;t have an account?
            <Link
              to="/patient/register"
              className="ml-1 font-semibold text-[#0F766E] underline-offset-4 transition hover:underline dark:text-teal-300"
            >
              Create Account
            </Link>
          </p>
        </div>
      </ObsidianAuthLayout>

      <GoogleAccountPickerModal
        open={googleModalOpen}
        suggestedEmail={rememberedPatientEmail}
        savedAccounts={rememberedAccounts}
        onForgetAccount={forgetRememberedAccount}
        variant="obsidian"
        onClose={() => setGoogleModalOpen(false)}
        onSelect={handleGoogleSelect}
      />

      <ForgotPasswordModal
        open={forgotModalOpen}
        initialEmail={emailOrMobile}
        variant="obsidian"
        onClose={() => setForgotModalOpen(false)}
      />
    </>
  );
};
