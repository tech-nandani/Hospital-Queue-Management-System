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
            <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
              check-in to consult.
            </span>
          </>
        }
        rightSubtitle="AI symptom triage, accurate wait-time estimates, and instant doctor assignment — synced directly with reception."
        defaultStepIndex={2}
        showStepCaption={true}
        card1={{
          eyebrow: 'QUEUE BOARD',
          eyebrowClassName: 'text-cyan-300',
          rightIcon: <CheckCircle2 className="w-[18px] h-[18px] text-emerald-400" />,
          heading: <span className="text-white">#A-104</span>,
          subline: `${bookingDept || 'Cardiology'} & OPD • ~8m est. wait`,
          footer: (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
              Counter 02 &bull; Now Serving
            </>
          ),
        }}
        card2={{
          eyebrow: 'OPD ASSIGNMENT',
          eyebrowClassName: 'text-sky-300',
          rightIcon: <Calendar className="w-[17px] h-[17px] text-sky-300/85" />,
          title: bookingDoctor || 'Dr. Vikram Sen',
          featureLine: (
            <>
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>AI Symptom Triage &amp; Live Slots</span>
            </>
          ),
          footer: (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Available Today
            </>
          ),
        }}
      >
        <div className="auth-glass-card w-full max-w-[440px] mx-auto p-[28px] sm:p-[32px]">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 mb-6">
            <Link
              to="/"
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/70 hover:border-cyan-400/40 text-xs font-medium text-slate-300 hover:text-white transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>Roles</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-400/10 border border-cyan-400/25 text-cyan-300 text-[11px] font-semibold tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.85)]" />
              PATIENT PORTAL
            </span>
          </div>

          {/* Header Row */}
          <div className="flex items-start gap-3.5 mb-5">
            <div className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center bg-gradient-to-br from-cyan-500/20 to-indigo-500/25 border border-cyan-400/30 text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.20)]">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[24px] font-bold tracking-tight text-white leading-tight">
                Patient Sign In
              </h1>
              <p className="text-[13px] text-slate-400 leading-relaxed mt-0.5">
                Book visits, track live queue tokens, and consult AI Care
              </p>
            </div>
          </div>

          {/* Collapsible Booking Redirect Context Banner */}
          <div className={`collapsible-wrap mb-4 ${bookingBannerVisible ? '' : 'is-collapsed'}`}>
            <div className="collapsible-inner">
              <div className="booking-redirect-banner">
                <span className="booking-accent-bar" aria-hidden="true" />
                <div className="flex items-start gap-3 py-3 pl-4 pr-3">
                  <div className="w-9 h-9 rounded-xl shrink-0 mt-0.5 flex items-center justify-center bg-cyan-400/15 border border-cyan-400/25 text-cyan-300">
                    <CalendarClock className="w-[18px] h-[18px]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-white leading-snug">
                      Continue your appointment booking
                    </p>
                    <p className="text-[12px] text-slate-300/90 leading-relaxed mt-0.5 whitespace-normal break-words">
                      Sign in to book{' '}
                      <span className="text-cyan-200 font-medium">
                        {bookingDept} &middot; {bookingDoctor}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBookingBannerVisible(false)}
                    aria-label="Dismiss booking context banner"
                    className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition"
                  >
                    <X className="w-3.5 h-3.5" />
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
              <div className="bg-rose-500/10 border border-rose-400/30 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 text-[12.5px] text-rose-200">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span className="flex-1 min-w-0 leading-relaxed whitespace-normal break-words">
                  {errorMessage}
                </span>
                <button
                  type="button"
                  onClick={() => setErrorMessage('')}
                  aria-label="Dismiss error message"
                  className="w-6 h-6 rounded-md shrink-0 flex items-center justify-center text-rose-300/80 hover:text-white hover:bg-rose-400/20 transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Sign-In Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Email or Mobile Number */}
            <div>
              <label htmlFor="identifierInput" className="text-[12.5px] font-medium text-slate-200 mb-1.5 block">
                Email or Mobile Number
              </label>
              <div className="input-shell flex items-center gap-2 px-3">
                <Mail className="w-4 h-4 text-slate-500 shrink-0" />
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
                  className="flex-1 min-w-0 bg-transparent border-0 text-[13.5px] text-white placeholder-slate-500 focus:outline-none"
                />
                {emailOrMobile.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEmailOrMobile('')}
                    aria-label="Clear email or mobile number"
                    className="flex w-6 h-6 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="passwordInput" className="text-[12.5px] font-medium text-slate-200 mb-1.5 block">
                Password
              </label>
              <div className="input-shell flex items-center gap-1.5 px-3">
                <Lock className="w-4 h-4 text-slate-500 shrink-0 mr-0.5" />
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
                  className="flex-1 min-w-0 bg-transparent border-0 text-[13.5px] text-white placeholder-slate-500 focus:outline-none"
                />
                {password.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPassword('')}
                    aria-label="Clear password"
                    className="flex w-6 h-6 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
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
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <label htmlFor="rememberCheck" className="inline-flex items-center gap-2 text-[12.5px] text-slate-300 cursor-pointer select-none">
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
                className="text-[12.5px] font-medium text-cyan-300 hover:text-cyan-200 hover:underline underline-offset-4 transition"
              >
                Forgot Password?
              </button>
            </div>

            {/* Primary CTA Button */}
            <button
              type="submit"
              disabled={loading || googleLoading}
              className="btn-sheen group w-full h-12 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 hover:brightness-110 active:scale-[0.99] border border-cyan-300/30 text-white text-[14px] font-semibold shadow-[0_10px_28px_-8px_rgba(34,211,238,0.55)] flex items-center justify-center gap-2 transition disabled:opacity-75 disabled:cursor-not-allowed mt-1"
            >
              {loading && (
                <span
                  className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>{loading ? 'Signing in...' : ctaLabel}</span>
              {!loading && (
                <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 my-5" aria-hidden="true">
            <div className="flex-1 h-px bg-slate-700/60" />
            <span className="text-[11px] font-semibold tracking-[0.16em] text-slate-500 uppercase">OR</span>
            <div className="flex-1 h-px bg-slate-700/60" />
          </div>

          {/* Continue with Google */}
          <GoogleSignInButton
            label="Continue with Google"
            loading={googleLoading}
            variant="obsidian"
            onClick={() => setGoogleModalOpen(true)}
          />

          {/* Footer Link */}
          <p className="mt-6 text-center text-[12.5px] text-slate-400">
            Don&apos;t have an account?
            <Link
              to="/patient/register"
              className="text-cyan-300 hover:text-cyan-200 font-semibold hover:underline underline-offset-4 ml-1 transition"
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
