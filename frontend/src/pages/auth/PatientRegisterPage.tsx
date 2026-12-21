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
          'px-2 py-0.5 rounded-full bg-[#0F766E]/10 border border-[#0F766E]/25 text-[10.5px] font-semibold text-[#0F766E] dark:bg-teal-500/15 dark:border-teal-400/30 dark:text-teal-200',
      });
    }
    if (selectedDob) {
      pills.push({
        label: `${calculateAge(selectedDob, today)} yrs`,
        className:
          'px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10.5px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-200',
      });
    }
    if (mobile.length >= 4) {
      pills.push({
        label: `${countryCode} ${mobile}`,
        className:
          'px-2 py-0.5 rounded-full bg-[#0F2942]/10 border border-[#0F2942]/20 text-[10.5px] font-semibold text-[#0F2942] tabular-nums dark:bg-sky-500/15 dark:border-sky-400/30 dark:text-sky-200',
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
            <span className="text-[#0F766E] dark:text-teal-300">
              ready in seconds.
            </span>
          </>
        }
        rightSubtitle="Instant OPD queue tracking, AI triage routing, and unified e-prescriptions — synchronized seamlessly with hospital reception."
        defaultStepIndex={2}
        perkChips={[
          { label: 'Instant QR Token', dotClassName: 'bg-[#0F766E] dark:bg-teal-400' },
          { label: 'Real-Time Wait ML', dotClassName: 'bg-[#0F2942] dark:bg-sky-400' },
          { label: 'Digital e-Rx Vault', dotClassName: 'bg-emerald-500' },
        ]}
        card1={{
          eyebrow: 'NEW PATIENT PASS',
          eyebrowClassName: 'text-[#0F766E] dark:text-teal-300',
          rightIcon: <CheckCircle2 className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400" />,
          heading: (
            <span className="text-[#0F2438] dark:text-white">
              #PT-NEW
            </span>
          ),
          headingBumpKey: passBumpKey,
          subline: (
            <span className={fullName.trim() ? 'font-semibold text-[#0F2438] dark:text-white' : 'text-[#5A7288] dark:text-slate-400'}>
              {fullName.trim() || 'Awaiting registration details'}
            </span>
          ),
          metaPills,
          footer: <>Cardiology &amp; OPD &bull; ~8m est. wait</>,
        }}
        card2={{
          eyebrow: 'OPD ASSIGNMENT',
          eyebrowClassName: 'text-[#0F2942] dark:text-sky-300',
          rightIcon: <Stethoscope className="h-[18px] w-[18px] text-[#0F766E] dark:text-teal-300" />,
          title: 'Dr. Vikram Sen',
          featureLine: (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>AI Symptom Triage &amp; Live Slots</span>
            </>
          ),
          footer: (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Available Today &bull; Counter 02
            </>
          ),
        }}
      >
        <div className="auth-card w-full max-w-[520px] p-5 sm:p-7">
          <div className="relative z-10">
            {/* Top Bar */}
            <div className="mb-5 flex items-center justify-between gap-3">
              <Link
                to="/patient/login"
                className="group inline-flex items-center gap-1.5 rounded-full border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-1.5 text-xs font-medium text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/70 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-teal-400/40 dark:hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>Login</span>
              </Link>

              <div className="flex min-w-0 items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-[#0F2438] dark:text-white">CareFlow</span>
                <span className="inline-flex items-center rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.12em] whitespace-nowrap text-[#0F766E] uppercase dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300">
                  PATIENT PORTAL
                </span>
              </div>
            </div>

            {/* Title Row */}
            <div className="mb-5 flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300">
                <Building2 className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-[22px] leading-tight font-bold tracking-tight text-[#0F2438] sm:text-[24px] dark:text-white">
                  Create Patient Account
                </h1>
                <p className="mt-0.5 text-[13px] leading-snug text-[#5A7288] dark:text-slate-400">
                  Digital OPD queue, AI Care &amp; medical records
                </p>
              </div>
            </div>

            {/* Collapsible Error Alert */}
            <div className={`collapsible-wrap mb-4 ${errorMessage ? '' : 'is-collapsed'}`} role="alert" aria-live="polite">
              <div className="collapsible-inner">
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div className="min-w-0 flex-1 text-xs leading-relaxed">
                    <p className="font-semibold text-rose-900 dark:text-rose-100">{errorTitle}</p>
                    <p className="mt-0.5 break-words opacity-90">{errorMessage}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMessage('')}
                    aria-label="Dismiss error"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-rose-700/80 transition hover:bg-rose-200/60 dark:text-rose-300/80 dark:hover:bg-rose-400/20 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Registration Form */}
            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {/* Full Name */}
              <div>
                <label htmlFor="patientFullName" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                  Full Name <span className="text-[#0F766E] dark:text-teal-400">*</span>
                </label>
                <div className={`input-shell flex items-center gap-2.5 px-3 ${invalidFields.fullName ? 'is-invalid' : ''}`}>
                  <User className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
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
                    className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                  />
                  {fullName.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFullName('')}
                      aria-label="Clear full name"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Email & Mobile Row */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="patientEmail" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                    Email Address <span className="text-[#0F766E] dark:text-teal-400">*</span>
                  </label>
                  <div className={`input-shell flex items-center gap-2 px-3 ${invalidFields.email ? 'is-invalid' : ''}`}>
                    <Mail className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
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
                      className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                    />
                    {email.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEmail('')}
                        aria-label="Clear email address"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <X className="h-3 w-3" />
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
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {/* Custom Gender Combobox */}
                <div className="relative" ref={genderWrapRef}>
                  <span id="genderLabel" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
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
                    className={`input-shell flex cursor-pointer items-center gap-2 px-3 select-none focus:outline-none ${
                      openMenu === 'gender' ? 'is-open' : ''
                    }`}
                  >
                    <Users className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                    <span
                      className={`min-w-0 flex-1 truncate text-[13.5px] ${
                        gender ? 'font-medium text-[#0F2438] dark:text-slate-100' : 'text-[#5A7288] dark:text-slate-500'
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
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#5A7288] transition-transform duration-200 dark:text-slate-400 ${
                        openMenu === 'gender' ? 'rotate-180 text-[#0F766E] dark:text-teal-300' : ''
                      }`}
                    />
                  </div>

                  {/* Floating Gender Menu */}
                  <div
                    role="listbox"
                    aria-label="Select gender"
                    className={`glass-popover absolute top-[calc(100%+6px)] right-0 left-0 z-50 p-1.5 sm:min-w-[232px] ${
                      openMenu === 'gender' ? 'is-open' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between px-2.5 py-1.5">
                      <span className="text-[10px] font-bold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
                        SELECT GENDER
                      </span>
                      {gender && (
                        <button
                          type="button"
                          onClick={() => {
                            setGender('');
                            setOpenMenu(null);
                          }}
                          className="text-[11px] font-semibold text-[#0F766E] transition hover:underline dark:text-teal-300"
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
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition ${
                              active
                                ? 'border border-[#0F766E]/35 bg-[#0F766E]/10 font-bold text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200'
                                : 'border border-transparent text-[#334E68] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                            }`}
                          >
                            <span>{opt}</span>
                            {active && <Check className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-300" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Custom Date of Birth Calendar Picker */}
                <div className="relative" ref={dobWrapRef}>
                  <label htmlFor="dobTextInput" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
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
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5A7288] transition hover:bg-[#0F766E]/10 hover:text-[#0F766E] dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-teal-300"
                    >
                      <Calendar className="h-4 w-4" />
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
                      className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-[#0F2438] tabular-nums placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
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
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCalView('days');
                        setOpenMenu((m) => (m === 'dob' ? null : 'dob'));
                      }}
                      aria-label="Open calendar"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:text-[#0F766E] dark:text-slate-400 dark:hover:text-teal-300"
                    >
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${
                          openMenu === 'dob' ? 'rotate-180 text-[#0F766E] dark:text-teal-300' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Floating Clinical Calendar Popover */}
                  <div
                    role="dialog"
                    aria-label="Choose date of birth"
                    className={`glass-popover cal-popover-pos absolute top-[calc(100%+6px)] z-50 w-[min(296px,calc(100vw-2rem))] p-3.5 ${
                      openMenu === 'dob' ? 'is-open' : ''
                    }`}
                  >
                    {/* Header Controls */}
                    <div className="mb-3 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigateCalendar(-1)}
                        disabled={
                          calView === 'days'
                            ? calYear <= 1920 && calMonth === 0
                            : calYear <= 1920
                        }
                        aria-label="Previous"
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition hover:bg-[#E1EAF0] hover:text-[#0F2438] disabled:pointer-events-none disabled:opacity-30 dark:border-slate-700/60 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.10] dark:hover:text-white"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCalView((v) => (v === 'months' ? 'days' : 'months'))}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                            calView === 'months'
                              ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400 dark:bg-teal-400/15 dark:text-teal-200'
                              : 'border-[#D8E2E9] bg-[#EEF3F6] text-[#0F2438] hover:border-[#0F766E]/40 dark:border-slate-700/70 dark:bg-white/[0.05] dark:text-white dark:hover:border-teal-400/40'
                          }`}
                        >
                          <span>{MONTH_SHORT[calMonth]}</span>
                          <span className="text-[10px] text-[#0F766E] dark:text-teal-300">&#9662;</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalView((v) => (v === 'years' ? 'days' : 'years'))}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold tabular-nums transition ${
                            calView === 'years'
                              ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400 dark:bg-teal-400/15 dark:text-teal-200'
                              : 'border-[#D8E2E9] bg-[#EEF3F6] text-[#0F2438] hover:border-[#0F766E]/40 dark:border-slate-700/70 dark:bg-white/[0.05] dark:text-white dark:hover:border-teal-400/40'
                          }`}
                        >
                          <span>{calYear}</span>
                          <span className="text-[10px] text-[#0F766E] dark:text-teal-300">&#9662;</span>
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
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition hover:bg-[#E1EAF0] hover:text-[#0F2438] disabled:pointer-events-none disabled:opacity-25 dark:border-slate-700/60 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.10] dark:hover:text-white"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Days Grid */}
                    {calView === 'days' && (
                      <div>
                        <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[10.5px] font-bold text-[#5A7288] uppercase dark:text-slate-400">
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
                                    ? 'bg-[#0F766E] font-bold text-white shadow-xs dark:bg-[#0D9488]'
                                    : disabled
                                      ? 'cursor-not-allowed text-slate-300 dark:text-slate-600/45'
                                      : isTodayCell
                                        ? 'border border-[#0F766E]/50 text-[#0F766E] hover:bg-[#0F766E]/10 dark:border-teal-400/50 dark:text-teal-200 dark:hover:bg-teal-400/15'
                                        : outside
                                          ? 'text-slate-400 hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-600 dark:hover:bg-white/[0.04] dark:hover:text-slate-300'
                                          : 'text-[#0F2438] hover:bg-[#EEF3F6] dark:text-slate-200 dark:hover:bg-white/[0.08] dark:hover:text-white'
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
                                  ? 'bg-[#0F766E] text-white dark:bg-[#0D9488]'
                                  : disabled
                                    ? 'cursor-not-allowed text-slate-300 dark:text-slate-600/45'
                                    : 'border border-[#D8E2E9] bg-[#EEF3F6] text-[#0F2438] hover:bg-[#E1EAF0] dark:border-slate-700/50 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:bg-white/[0.08]'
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
                      <div className="grid max-h-[212px] grid-cols-4 gap-1.5 overflow-y-auto py-0.5 pr-1">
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
                                  ? 'bg-[#0F766E] text-white dark:bg-[#0D9488]'
                                  : 'border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] hover:bg-[#E1EAF0] dark:border-slate-700/50 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
                              }`}
                            >
                              {y}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Calendar Footer */}
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#D8E2E9] pt-2.5 dark:border-slate-800/80">
                      {selectedDob ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/12 dark:text-emerald-300">
                          {calculateAge(selectedDob, today)} yrs old
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-[#5A7288] dark:text-slate-400">Select birth date</span>
                      )}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDob(null);
                            setDobText('');
                            clearInvalid('dob');
                          }}
                          className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#5A7288] transition hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpenMenu(null)}
                          className="rounded-lg bg-[#0F766E] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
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
                className="cta-primary group mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white focus:ring-2 focus:ring-[#0F766E]/45 focus:outline-none disabled:cursor-not-allowed disabled:opacity-75"
              >
                {loading && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
                {!loading && (
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="my-4 flex items-center gap-3" aria-hidden="true">
              <div className="h-px flex-1 bg-[#D8E2E9] dark:bg-slate-700/70" />
              <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#5A7288] uppercase dark:text-slate-400">OR</span>
              <div className="h-px flex-1 bg-[#D8E2E9] dark:bg-slate-700/70" />
            </div>

            {/* Secondary Google CTA */}
            <GoogleSignInButton
              label="Sign up with Google"
              loading={googleLoading}
              variant="obsidian"
              onClick={() => setGoogleModalOpen(true)}
            />

            {/* Footer */}
            <p className="mt-4 text-center text-xs text-[#5A7288] dark:text-slate-400">
              Already have an account?
              <Link
                to="/patient/login"
                className="ml-1 font-semibold text-[#0F766E] underline-offset-4 transition hover:underline dark:text-teal-300"
              >
                Sign in
              </Link>
            </p>

            <div className="mt-3 flex items-center justify-center gap-1.5 border-t border-[#D8E2E9] pt-3 text-[11px] text-[#5A7288] dark:border-slate-800/80 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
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
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-labelledby="patientRegSuccessTitle"
        >
          <div className="glass-modal modal-pop w-full max-w-[432px] rounded-3xl p-6">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Check className="h-7 w-7" />
              </div>
              <h2 id="patientRegSuccessTitle" className="text-xl font-bold tracking-tight text-[#0F2438] dark:text-white">
                Welcome to CareFlow!
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5A7288] dark:text-slate-400">
                Your patient account has been registered and your digital outpatient pass is ready.
              </p>
            </div>

            <div className="mt-5 space-y-2.5 rounded-2xl border border-[#D8E2E9] bg-[#EEF3F6] p-4 dark:border-teal-400/24 dark:bg-[#0D1621]">
              <div className="flex items-center justify-between border-b border-[#D8E2E9] pb-2.5 dark:border-slate-800/80">
                <div>
                  <div className="text-[10px] font-bold tracking-[0.14em] text-[#0F766E] uppercase dark:text-teal-300">
                    DIGITAL PATIENT PASS
                  </div>
                  <div className="font-mono text-lg font-extrabold tracking-tight text-[#0F2438] dark:text-white">
                    #PT-2048
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800 uppercase dark:border-emerald-400/35 dark:bg-emerald-500/12 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Verified
                </span>
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#5A7288] dark:text-slate-400">Patient</dt>
                  <dd className="truncate font-semibold text-[#0F2438] dark:text-white">{successData.name}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#5A7288] dark:text-slate-400">Email</dt>
                  <dd className="truncate font-medium text-[#0F766E] dark:text-teal-200">{successData.email}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#5A7288] dark:text-slate-400">Mobile</dt>
                  <dd className="text-[#334E68] tabular-nums dark:text-slate-200">{successData.mobile}</dd>
                </div>
                {(successData.gender || successData.dobDisplay) && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#5A7288] dark:text-slate-400">Profile</dt>
                    <dd className="text-[#334E68] dark:text-slate-300">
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
                className="cta-primary group flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-white"
              >
                <span>Continue to Patient Sign In</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                type="button"
                onClick={() => setSuccessData(null)}
                className="h-10 w-full rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] text-xs font-semibold text-[#334E68] transition hover:bg-[#E1EAF0] dark:border-slate-700/70 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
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
