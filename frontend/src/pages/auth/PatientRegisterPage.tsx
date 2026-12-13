import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Mail,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  GoogleAccountPickerModal,
  GoogleAccountSelectPayload,
  GoogleSignInButton,
} from '../../components/common/GoogleAuthControls';
import { ObsidianAuthLayout } from '../../components/auth/ObsidianAuthLayout';
import { CountryPhoneField, PasswordStrengthSection } from '../../components/auth/AuthFormControls';

const GENDER_OPTIONS = ['Male', 'Female', 'Other', 'Prefer not to say'] as const;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDobDisplay(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function formatDobIso(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function calculateAge(dob: Date, today: Date): number {
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
  return Math.max(0, age);
}

function parseStrictDdMmYyyy(str: string, today: Date): { valid: boolean; date?: Date } {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(str.trim());
  if (!match) return { valid: false };
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const year = parseInt(match[3], 10);
  if (year < 1920 || month < 0 || month > 11 || day < 1 || day > 31) return { valid: false };
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
    return { valid: false };
  }
  if (d.getTime() > today.getTime()) return { valid: false };
  return { valid: true, date: d };
}

export const PatientRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    loginPatientGoogle,
    rememberedPatientEmail,
    rememberedAccounts,
    rememberAccount,
    forgetRememberedAccount,
  } = useAuth();
  const { showToast } = useToast();

  const today = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [gender, setGender] = useState('');
  const [selectedDob, setSelectedDob] = useState<Date | null>(null);
  const [dobText, setDobText] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [openMenu, setOpenMenu] = useState<'gender' | 'dob' | null>(null);
  const [calView, setCalView] = useState<'days' | 'months' | 'years'>('days');
  const [calYear, setCalYear] = useState(2002);
  const [calMonth, setCalMonth] = useState(5);

  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});
  const [errorTitle, setErrorTitle] = useState('Please review your details');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [successData, setSuccessData] = useState<{
    name: string;
    email: string;
    mobile: string;
    gender?: string;
    dobDisplay?: string;
  } | null>(null);
  const [passBumpKey, setPassBumpKey] = useState(0);

  const genderWrapRef = useRef<HTMLDivElement | null>(null);
  const dobWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (openMenu === 'gender' && genderWrapRef.current && !genderWrapRef.current.contains(target)) {
        setOpenMenu(null);
      }
      if (openMenu === 'dob' && dobWrapRef.current && !dobWrapRef.current.contains(target)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu]);

  const clearInvalid = (field: string) => {
    setInvalidFields((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const isFutureDate = (y: number, m: number, d: number) =>
    new Date(y, m, d).getTime() > today.getTime();

  const pickDob = (y: number, m: number, d: number, closeAfter = false) => {
    if (isFutureDate(y, m, d)) return;
    const next = new Date(y, m, d);
    setSelectedDob(next);
    setCalYear(y);
    setCalMonth(m);
    setDobText(formatDobDisplay(next));
    clearInvalid('dob');
    if (errorMessage) setErrorMessage('');
    setPassBumpKey((k) => k + 1);
    if (closeAfter) setOpenMenu(null);
  };

  const handleDobInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    let masked = digits;
    if (digits.length > 4) {
      masked = `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
    } else if (digits.length > 2) {
      masked = `${digits.slice(0, 2)}-${digits.slice(2)}`;
    }
    setDobText(masked);
    clearInvalid('dob');
    if (errorMessage) setErrorMessage('');

    if (masked.length === 10) {
      const parsed = parseStrictDdMmYyyy(masked, today);
      if (parsed.valid && parsed.date) {
        setSelectedDob(parsed.date);
        setCalYear(parsed.date.getFullYear());
        setCalMonth(parsed.date.getMonth());
        setPassBumpKey((k) => k + 1);
      } else {
        setSelectedDob(null);
        setInvalidFields((p) => ({ ...p, dob: true }));
      }
    } else {
      setSelectedDob(null);
    }
  };

  const navigateCalendar = (delta: number) => {
    if (calView === 'days') {
      let nextM = calMonth + delta;
      let nextY = calYear;
      if (nextM > 11) {
        nextM = 0;
        nextY += 1;
      }
      if (nextM < 0) {
        nextM = 11;
        nextY -= 1;
      }
      if (nextY < 1920) return;
      if (nextY > today.getFullYear() || (nextY === today.getFullYear() && nextM > today.getMonth())) {
        return;
      }
      setCalMonth(nextM);
      setCalYear(nextY);
    } else if (calView === 'months') {
      const nextY = calYear + delta;
      if (nextY < 1920 || nextY > today.getFullYear()) return;
      setCalYear(nextY);
      if (nextY === today.getFullYear() && calMonth > today.getMonth()) {
        setCalMonth(today.getMonth());
      }
    } else {
      setCalYear(Math.min(today.getFullYear(), Math.max(1920, calYear + delta * 12)));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpenMenu(null);
    setErrorMessage('');

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanMobile = mobile.trim();
    const nextInvalid: Record<string, boolean> = {};

    if (!cleanName) {
      nextInvalid.fullName = true;
      setInvalidFields(nextInvalid);
      setErrorTitle('Please review your details');
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      nextInvalid.email = true;
      setInvalidFields(nextInvalid);
      setErrorTitle('Please review your details');
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (cleanMobile.length < 7 || cleanMobile.length > 15) {
      nextInvalid.mobile = true;
      setInvalidFields(nextInvalid);
      setErrorTitle('Please review your details');
      setErrorMessage('Please enter a valid 7 to 15 digit mobile number.');
      return;
    }
    if (dobText.trim().length > 0 && !selectedDob) {
      nextInvalid.dob = true;
      setInvalidFields(nextInvalid);
      setErrorTitle('Please review your details');
      setErrorMessage('Date of Birth must be a valid past date in dd-mm-yyyy format.');
      return;
    }
    if (password.length < 8) {
      nextInvalid.password = true;
      setInvalidFields(nextInvalid);
      setErrorTitle('Please review your details');
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      nextInvalid.confirmPassword = true;
      setInvalidFields(nextInvalid);
      setErrorTitle('Please review your details');
      setErrorMessage('Passwords do not match.');
      return;
    }

    setInvalidFields({});
    setLoading(true);
    try {
      const apiMobile = countryCode === '+91' ? cleanMobile : `${countryCode}${cleanMobile}`;
      await apiClient.registerPatient({
        name: cleanName,
        email: cleanEmail,
        mobile: apiMobile,
        password,
        gender: gender || undefined,
        date_of_birth: selectedDob ? formatDobIso(selectedDob) : undefined,
      });

      rememberAccount({ email: cleanEmail, name: cleanName, provider: 'password' });
      setSuccessData({
        name: cleanName,
        email: cleanEmail,
        mobile: `${countryCode} ${cleanMobile}`,
        gender: gender || undefined,
        dobDisplay: selectedDob ? formatDobDisplay(selectedDob) : undefined,
      });
      showToast('Account created! Your CareFlow patient pass is ready.', 'success');
    } catch (err) {
      setErrorTitle('Registration failed');
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to create patient account. Try again.',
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
      showToast(`Signed up with Google as ${profile.name}`, 'success');
      navigate('/patient', { replace: true });
    } catch (err) {
      setErrorTitle('Google Sign Up Failed');
      setErrorMessage(err instanceof Error ? err.message : 'Google authentication failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const metaPills = useMemo(() => {
    const pills: Array<{ label: string; className?: string }> = [];
    if (gender) {
      pills.push({
        label: gender,
        className:
          'px-2 py-0.5 rounded-full bg-cyan-400/12 border border-cyan-400/30 text-[10.5px] font-semibold text-cyan-200',
      });
    }
    if (selectedDob) {
      pills.push({
        label: `${calculateAge(selectedDob, today)} yrs`,
        className:
          'px-2 py-0.5 rounded-full bg-emerald-400/12 border border-emerald-400/30 text-[10.5px] font-semibold text-emerald-200',
      });
    }
    if (mobile.length >= 4) {
      pills.push({
        label: `${countryCode} ${mobile}`,
        className:
          'px-2 py-0.5 rounded-full bg-indigo-400/12 border border-indigo-400/30 text-[10.5px] font-semibold text-indigo-200 tabular-nums',
      });
    }
    return pills;
  }, [gender, selectedDob, today, mobile, countryCode]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const daysInPrev = new Date(calYear, calMonth, 0).getDate();
    const list: Array<{ y: number; m: number; d: number; outside: boolean }> = [];

    for (let i = 0; i < 42; i++) {
      let y = calYear;
      let m = calMonth;
      let d: number;
      let outside = false;
      if (i < firstDayOfWeek) {
        d = daysInPrev - firstDayOfWeek + i + 1;
        m = calMonth - 1;
        if (m < 0) {
          m = 11;
          y -= 1;
        }
        outside = true;
      } else if (i >= firstDayOfWeek + daysInMonth) {
        d = i - (firstDayOfWeek + daysInMonth) + 1;
        m = calMonth + 1;
        if (m > 11) {
          m = 0;
          y += 1;
        }
        outside = true;
      } else {
        d = i - firstDayOfWeek + 1;
      }
      list.push({ y, m, d, outside });
    }
    return list;
  }, [calYear, calMonth]);

  const yearsRange = useMemo(() => {
    const list: number[] = [];
    for (let y = today.getFullYear(); y >= 1920; y--) {
      list.push(y);
    }
    return list;
  }, [today]);

  return (
    <>
      <ObsidianAuthLayout
        accent="cyan"
        leftColClassName="lg:col-span-6 xl:col-span-5"
        rightColClassName="lg:col-span-6 xl:col-span-7"
        stickyRight={true}
        mobileStrip={{
          leftCode: '#PT-NEW',
          middleText: fullName.trim() || 'Digital Pass',
          rightText: '~8m wait',
          badgeLabel: 'SYNCED',
          sticky: true,
        }}
        rightHeaderSubtitle="PATIENT ACCESS • DIGITAL CHECK-IN"
        rightHeadline={
          <>
            Your digital pass,{' '}
            <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-violet-400 bg-clip-text text-transparent">
              ready in seconds.
            </span>
          </>
        }
        rightSubtitle="Instant OPD queue tracking, AI triage routing, and unified e-prescriptions — synchronized seamlessly with hospital reception."
        defaultStepIndex={2}
        perkChips={[
          { label: 'Instant QR Token', dotClassName: 'bg-cyan-400' },
          { label: 'Real-Time Wait ML', dotClassName: 'bg-violet-400' },
          { label: 'Digital e-Rx Vault', dotClassName: 'bg-emerald-400' },
        ]}
        card1={{
          eyebrow: 'NEW PATIENT PASS',
          eyebrowClassName: 'text-cyan-300',
          rightIcon: <CheckCircle2 className="w-[18px] h-[18px] text-emerald-400" />,
          heading: (
            <span className="bg-gradient-to-r from-white via-cyan-100 to-cyan-300 bg-clip-text text-transparent">
              #PT-NEW
            </span>
          ),
          headingBumpKey: passBumpKey,
          subline: (
            <span className={fullName.trim() ? 'text-white font-semibold' : 'text-slate-400'}>
              {fullName.trim() || 'Awaiting registration details'}
            </span>
          ),
          metaPills,
          footer: <>Cardiology &amp; OPD &bull; ~8m est. wait</>,
        }}
        card2={{
          eyebrow: 'OPD ASSIGNMENT',
          eyebrowClassName: 'text-sky-300',
          rightIcon: <Stethoscope className="w-[18px] h-[18px] text-cyan-300" />,
          title: 'Dr. Vikram Sen',
          featureLine: (
            <>
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>AI Symptom Triage &amp; Live Slots</span>
            </>
          ),
          footer: (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Available Today &bull; Counter 02
            </>
          ),
        }}
      >
        <div className="auth-card w-full max-w-[520px] p-5 sm:p-7">
          {/* Clipped decorative sheen background layer (keeps popovers unclipped!) */}
          <div className="absolute inset-0 rounded-[24px] overflow-hidden pointer-events-none" aria-hidden="true">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/80 to-indigo-400/60" />
            <div className="absolute -top-24 -right-24 w-56 h-56 rounded-full bg-cyan-400/[0.06] blur-3xl" />
            <div className="absolute -bottom-24 -left-24 w-56 h-56 rounded-full bg-indigo-500/[0.07] blur-3xl" />
          </div>

          <div className="relative z-10">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3 mb-5">
              <Link
                to="/patient/login"
                className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/70 hover:border-cyan-400/40 text-xs font-medium text-slate-300 hover:text-white transition"
              >
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>Login</span>
              </Link>

              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-extrabold tracking-tight text-white">CareFlow</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-gradient-to-r from-cyan-500/15 to-blue-500/20 text-cyan-300 border border-cyan-400/30 text-[10px] font-bold tracking-[0.12em] uppercase whitespace-nowrap shadow-[0_0_16px_rgba(34,211,238,0.18)]">
                  PATIENT PORTAL
                </span>
              </div>
            </div>

            {/* Title Row */}
            <div className="flex items-start gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center bg-gradient-to-br from-cyan-400/20 via-sky-500/15 to-indigo-500/25 border border-cyan-400/30 text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.22)]">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-white leading-tight">
                  Create Patient Account
                </h1>
                <p className="text-[13px] text-slate-400 mt-0.5 leading-snug">
                  Digital OPD queue, AI Care &amp; medical records
                </p>
              </div>
            </div>

            {/* Collapsible Error Alert */}
            <div className={`collapsible-wrap mb-4 ${errorMessage ? '' : 'is-collapsed'}`} role="alert" aria-live="polite">
              <div className="collapsible-inner">
                <div className="rounded-xl px-3.5 py-2.5 bg-rose-500/10 border border-rose-500/35 flex items-start gap-2.5 text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0 text-xs leading-relaxed">
                    <p className="font-semibold text-rose-100">{errorTitle}</p>
                    <p className="text-rose-200/90 mt-0.5 break-words">{errorMessage}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMessage('')}
                    aria-label="Dismiss error"
                    className="w-6 h-6 rounded-md shrink-0 flex items-center justify-center text-rose-300/80 hover:text-white hover:bg-rose-400/20 transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Registration Form */}
            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {/* Full Name */}
              <div>
                <label htmlFor="patientFullName" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Full Name <span className="text-cyan-400">*</span>
                </label>
                <div className={`input-shell flex items-center gap-2.5 px-3 ${invalidFields.fullName ? 'is-invalid' : ''}`}>
                  <User className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    id="patientFullName"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g. Riya Patel"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      clearInvalid('fullName');
                      if (errorMessage) setErrorMessage('');
                      setPassBumpKey((k) => k + 1);
                    }}
                    className="flex-1 min-w-0 bg-transparent border-0 text-[13.5px] text-slate-100 placeholder-slate-500 focus:outline-none"
                  />
                  {fullName.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFullName('')}
                      aria-label="Clear full name"
                      className="flex w-6 h-6 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Email & Mobile Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="patientEmail" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Email Address <span className="text-cyan-400">*</span>
                  </label>
                  <div className={`input-shell flex items-center gap-2 px-3 ${invalidFields.email ? 'is-invalid' : ''}`}>
                    <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                    <input
                      id="patientEmail"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearInvalid('email');
                        if (errorMessage) setErrorMessage('');
                      }}
                      className="flex-1 min-w-0 bg-transparent border-0 text-[13.5px] text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                    {email.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEmail('')}
                        aria-label="Clear email address"
                        className="flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <CountryPhoneField
                  id="patientMobile"
                  countryCode={countryCode}
                  onCountryCodeChange={setCountryCode}
                  mobile={mobile}
                  onMobileChange={(digits) => {
                    setMobile(digits);
                    clearInvalid('mobile');
                    if (errorMessage) setErrorMessage('');
                  }}
                  invalid={invalidFields.mobile}
                />
              </div>

              {/* Gender & Date of Birth Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Custom Gender Combobox */}
                <div className="relative" ref={genderWrapRef}>
                  <span id="genderLabel" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Gender
                  </span>
                  <div
                    role="combobox"
                    tabIndex={0}
                    aria-labelledby="genderLabel"
                    aria-haspopup="listbox"
                    aria-expanded={openMenu === 'gender'}
                    onClick={() => setOpenMenu((m) => (m === 'gender' ? null : 'gender'))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        setOpenMenu('gender');
                      }
                    }}
                    className={`input-shell flex items-center gap-2 px-3 cursor-pointer select-none focus:outline-none ${
                      openMenu === 'gender' ? 'is-open' : ''
                    }`}
                  >
                    <Users className="w-4 h-4 text-slate-500 shrink-0" />
                    <span
                      className={`flex-1 min-w-0 truncate text-[13.5px] ${
                        gender ? 'text-slate-100 font-medium' : 'text-slate-500'
                      }`}
                    >
                      {gender || 'Select (Optional)'}
                    </span>
                    {gender && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setGender('');
                          setPassBumpKey((k) => k + 1);
                        }}
                        aria-label="Clear selected gender"
                        className="flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${
                        openMenu === 'gender' ? 'rotate-180 text-cyan-300' : ''
                      }`}
                    />
                  </div>

                  {/* Floating Gender Menu */}
                  <div
                    role="listbox"
                    aria-label="Select gender"
                    className={`glass-popover absolute left-0 right-0 sm:min-w-[232px] top-[calc(100%+6px)] p-1.5 z-50 ${
                      openMenu === 'gender' ? 'is-open' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between px-2.5 py-1.5">
                      <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400">
                        SELECT GENDER
                      </span>
                      {gender && (
                        <button
                          type="button"
                          onClick={() => {
                            setGender('');
                            setOpenMenu(null);
                          }}
                          className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 transition"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      {GENDER_OPTIONS.map((opt) => {
                        const active = opt === gender;
                        return (
                          <button
                            key={opt}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setGender(opt);
                              setOpenMenu(null);
                              setPassBumpKey((k) => k + 1);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-left transition ${
                              active
                                ? 'bg-cyan-400/15 border border-cyan-400/35 text-white'
                                : 'border border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            <span>{opt}</span>
                            {active && <Check className="w-3.5 h-3.5 text-cyan-300" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Custom Date of Birth Calendar Picker */}
                <div className="relative" ref={dobWrapRef}>
                  <label htmlFor="dobTextInput" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Date of Birth
                  </label>
                  <div
                    className={`input-shell flex items-center gap-1.5 px-2.5 ${
                      openMenu === 'dob' ? 'is-open' : ''
                    } ${invalidFields.dob ? 'is-invalid' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCalView('days');
                        setOpenMenu((m) => (m === 'dob' ? null : 'dob'));
                      }}
                      aria-label="Toggle date of birth calendar"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-cyan-300 hover:bg-white/[0.06] transition shrink-0"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>
                    <input
                      id="dobTextInput"
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="dd-mm-yyyy"
                      autoComplete="bday"
                      value={dobText}
                      onChange={(e) => handleDobInputChange(e.target.value)}
                      onBlur={() => {
                        if (dobText.trim().length > 0 && !parseStrictDdMmYyyy(dobText, today).valid) {
                          setInvalidFields((p) => ({ ...p, dob: true }));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setOpenMenu('dob');
                        }
                      }}
                      className="flex-1 min-w-0 bg-transparent border-0 text-[13px] tabular-nums text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                    {dobText.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDob(null);
                          setDobText('');
                          clearInvalid('dob');
                          setPassBumpKey((k) => k + 1);
                        }}
                        aria-label="Clear date of birth"
                        className="flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCalView('days');
                        setOpenMenu((m) => (m === 'dob' ? null : 'dob'));
                      }}
                      aria-label="Open calendar"
                      className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400 hover:text-cyan-300 transition shrink-0"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          openMenu === 'dob' ? 'rotate-180 text-cyan-300' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Floating Dark-Glass Calendar Popover */}
                  <div
                    role="dialog"
                    aria-label="Choose date of birth"
                    className={`glass-popover cal-popover-pos absolute top-[calc(100%+6px)] w-[min(296px,calc(100vw-2rem))] p-3.5 z-50 ${
                      openMenu === 'dob' ? 'is-open' : ''
                    }`}
                  >
                    {/* Header Controls */}
                    <div className="flex items-center justify-between gap-1.5 mb-3">
                      <button
                        type="button"
                        onClick={() => navigateCalendar(-1)}
                        disabled={
                          calView === 'days'
                            ? calYear <= 1920 && calMonth === 0
                            : calYear <= 1920
                        }
                        aria-label="Previous"
                        className="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.10] border border-slate-700/60 text-slate-300 hover:text-white flex items-center justify-center transition disabled:opacity-30 disabled:pointer-events-none"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCalView((v) => (v === 'months' ? 'days' : 'months'))}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold text-white transition ${
                            calView === 'months'
                              ? 'border-cyan-400 bg-cyan-400/15'
                              : 'border-slate-700/70 bg-white/[0.05] hover:border-cyan-400/40 hover:bg-cyan-400/15'
                          }`}
                        >
                          <span>{MONTH_SHORT[calMonth]}</span>
                          <span className="text-[10px] text-cyan-300">&#9662;</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalView((v) => (v === 'years' ? 'days' : 'years'))}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold text-white tabular-nums transition ${
                            calView === 'years'
                              ? 'border-cyan-400 bg-cyan-400/15'
                              : 'border-slate-700/70 bg-white/[0.05] hover:border-cyan-400/40 hover:bg-cyan-400/15'
                          }`}
                        >
                          <span>{calYear}</span>
                          <span className="text-[10px] text-cyan-300">&#9662;</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigateCalendar(1)}
                        disabled={
                          calView === 'days'
                            ? calYear > today.getFullYear() ||
                              (calYear === today.getFullYear() && calMonth >= today.getMonth())
                            : calYear >= today.getFullYear()
                        }
                        aria-label="Next"
                        className="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.10] border border-slate-700/60 text-slate-300 hover:text-white flex items-center justify-center transition disabled:opacity-25 disabled:pointer-events-none"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Days Grid */}
                    {calView === 'days' && (
                      <div>
                        <div className="grid grid-cols-7 gap-1 mb-1.5 text-center text-[10.5px] font-bold text-slate-400 uppercase">
                          <span>Su</span>
                          <span>Mo</span>
                          <span>Tu</span>
                          <span>We</span>
                          <span>Th</span>
                          <span>Fr</span>
                          <span>Sa</span>
                        </div>
                        <div className="grid grid-cols-7 gap-1">
                          {calendarCells.map(({ y, m, d, outside }) => {
                            const disabled = isFutureDate(y, m, d);
                            const isSelected =
                              selectedDob &&
                              selectedDob.getFullYear() === y &&
                              selectedDob.getMonth() === m &&
                              selectedDob.getDate() === d;
                            const isTodayCell =
                              today.getFullYear() === y &&
                              today.getMonth() === m &&
                              today.getDate() === d;
                            return (
                              <button
                                key={`${y}-${m}-${d}`}
                                type="button"
                                disabled={disabled}
                                onClick={() => pickDob(y, m, d, false)}
                                className={`h-8 rounded-lg text-xs font-medium tabular-nums transition ${
                                  isSelected
                                    ? 'bg-gradient-to-br from-cyan-400 to-indigo-500 text-white font-bold shadow-[0_0_14px_rgba(34,211,238,0.45)]'
                                    : disabled
                                      ? 'text-slate-600/45 cursor-not-allowed'
                                      : isTodayCell
                                        ? 'border border-cyan-400/50 text-cyan-200 hover:bg-cyan-400/15'
                                        : outside
                                          ? 'text-slate-600 hover:bg-white/[0.04] hover:text-slate-300'
                                          : 'text-slate-200 hover:bg-white/[0.08] hover:text-white'
                                }`}
                              >
                                {d}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Months Grid */}
                    {calView === 'months' && (
                      <div className="grid grid-cols-3 gap-1.5 py-1">
                        {MONTH_SHORT.map((name, mIdx) => {
                          const disabled = calYear === today.getFullYear() && mIdx > today.getMonth();
                          const active = mIdx === calMonth;
                          return (
                            <button
                              key={name}
                              type="button"
                              disabled={disabled}
                              onClick={() => {
                                setCalMonth(mIdx);
                                setCalView('days');
                              }}
                              className={`h-9 rounded-xl text-xs font-semibold transition ${
                                active
                                  ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-white'
                                  : disabled
                                    ? 'text-slate-600/45 cursor-not-allowed'
                                    : 'bg-white/[0.03] border border-slate-700/50 text-slate-200 hover:bg-white/[0.08]'
                              }`}
                            >
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Years Grid */}
                    {calView === 'years' && (
                      <div className="grid grid-cols-4 gap-1.5 max-h-[212px] overflow-y-auto pr-1 py-0.5">
                        {yearsRange.map((y) => {
                          const active = y === calYear;
                          return (
                            <button
                              key={y}
                              type="button"
                              onClick={() => {
                                setCalYear(y);
                                if (y === today.getFullYear() && calMonth > today.getMonth()) {
                                  setCalMonth(today.getMonth());
                                }
                                setCalView('days');
                              }}
                              className={`h-8 rounded-xl text-xs font-semibold tabular-nums transition ${
                                active
                                  ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-white'
                                  : 'bg-white/[0.03] border border-slate-700/50 text-slate-300 hover:bg-white/[0.08] hover:text-white'
                              }`}
                            >
                              {y}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Calendar Footer */}
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      {selectedDob ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/30 text-[11px] text-emerald-300 font-semibold">
                          {calculateAge(selectedDob, today)} yrs old
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">Select birth date</span>
                      )}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDob(null);
                            setDobText('');
                            clearInvalid('dob');
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-white hover:bg-white/[0.06] transition"
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpenMenu(null)}
                          className="px-3 py-1 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-500 hover:brightness-110 text-[11px] font-bold text-white shadow-[0_0_14px_rgba(34,211,238,0.35)] transition"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Password Strength + Confirm Match */}
              <PasswordStrengthSection
                layout="stacked"
                passwordId="patientPassword"
                confirmId="patientConfirmPassword"
                password={password}
                confirmPassword={confirmPassword}
                onPasswordChange={(v) => {
                  setPassword(v);
                  clearInvalid('password');
                  if (errorMessage) setErrorMessage('');
                }}
                onConfirmChange={(v) => {
                  setConfirmPassword(v);
                  clearInvalid('confirmPassword');
                  if (errorMessage) setErrorMessage('');
                }}
                passwordPlaceholder="Minimum 8 characters"
                confirmPlaceholder="Re-enter password"
                passwordInvalid={invalidFields.password}
                confirmInvalid={invalidFields.confirmPassword}
              />

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={loading || googleLoading}
                className="cta-primary group w-full h-12 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 mt-2 focus:outline-none focus:ring-2 focus:ring-cyan-400/50 disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {loading && (
                  <span
                    className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
                {!loading && (
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-3 my-4" aria-hidden="true">
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-slate-700/70 to-slate-700/70" />
              <span className="text-[10.5px] font-bold tracking-[0.16em] text-slate-400 uppercase">OR</span>
              <div className="flex-1 h-px bg-gradient-to-l from-transparent via-slate-700/70 to-slate-700/70" />
            </div>

            {/* Secondary Google CTA */}
            <GoogleSignInButton
              label="Sign up with Google"
              loading={googleLoading}
              variant="obsidian"
              onClick={() => setGoogleModalOpen(true)}
            />

            {/* Footer */}
            <p className="mt-4 text-center text-xs text-slate-400">
              Already have an account?
              <Link
                to="/patient/login"
                className="text-cyan-300 hover:text-cyan-200 font-semibold hover:underline underline-offset-4 ml-1 transition"
              >
                Sign in
              </Link>
            </p>

            <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Protected patient registration &bull; 256-Bit Encrypted</span>
            </div>
          </div>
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

      {/* Registration Success Confirmation Modal (#PT-2048) */}
      {successData && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="patientRegSuccessTitle"
        >
          <div className="modal-pop w-full max-w-[432px] rounded-3xl p-6 bg-[#091328]/96 border border-emerald-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_28px_68px_-16px_rgba(0,0,0,0.90)]">
            <div className="text-center">
              <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 shadow-[0_0_26px_rgba(52,211,153,0.3)]">
                <Check className="w-7 h-7" />
              </div>
              <h2 id="patientRegSuccessTitle" className="text-xl font-bold text-white tracking-tight">
                Welcome to CareFlow!
              </h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Your patient account has been registered and your digital outpatient pass is ready.
              </p>
            </div>

            <div className="mt-5 rounded-2xl p-4 bg-[#050c1d]/90 border border-cyan-400/24 space-y-2.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/80">
                <div>
                  <div className="text-[10px] font-bold tracking-[0.14em] text-cyan-300 uppercase">
                    DIGITAL PATIENT PASS
                  </div>
                  <div className="text-lg font-extrabold text-white font-mono tracking-tight">
                    #PT-2048
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Verified
                </span>
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">Patient</dt>
                  <dd className="text-white font-semibold truncate">{successData.name}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">Email</dt>
                  <dd className="text-cyan-200 font-medium truncate">{successData.email}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">Mobile</dt>
                  <dd className="text-slate-200 tabular-nums">{successData.mobile}</dd>
                </div>
                {(successData.gender || successData.dobDisplay) && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-400">Profile</dt>
                    <dd className="text-slate-300">
                      {[successData.gender, successData.dobDisplay].filter(Boolean).join(' • ')}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={() =>
                  navigate('/patient/login', {
                    replace: true,
                    state: { email: successData.email },
                  })
                }
                className="cta-primary group w-full h-11 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-1.5"
              >
                <span>Continue to Patient Sign In</span>
                <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                type="button"
                onClick={() => setSuccessData(null)}
                className="w-full h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/70 text-xs font-semibold text-slate-300 hover:text-white transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
