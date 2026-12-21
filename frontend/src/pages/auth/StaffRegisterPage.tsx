import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Building,
  Building2,
  CalendarCheck2,
  Check,
  ChevronDown,
  Headphones,
  HeartPulse,
  Mail,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Upload,
  User,
  X,
} from 'lucide-react';
import { DEFAULT_DEPARTMENT_DOCTORS, HOSPITAL_DEPARTMENTS } from '../../types/careflow';
import { verificationService } from '../../services/verificationService';
import { useToast } from '../../context/ToastContext';
import { ObsidianAuthLayout } from '../../components/auth/ObsidianAuthLayout';
import { CountryPhoneField, PasswordStrengthSection } from '../../components/auth/AuthFormControls';

type StaffRoleOption = 'Doctor' | 'Receptionist' | 'Nurse';

const STAFF_ROLE_CONFIG: Record<
  StaffRoleOption,
  {
    label: StaffRoleOption;
    short: string;
    licenseLabel: string;
    licensePlaceholder: string;
    namePlaceholder: string;
    activeCls: string;
    idleCls: string;
    iconColor: string;
    tileCls: string;
    pillCls: string;
    flowStep: number;
  }
> = {
  Doctor: {
    label: 'Doctor',
    short: 'Physician',
    licenseLabel: 'Medical License Number',
    licensePlaceholder: 'e.g. MCI-2025-8841',
    namePlaceholder: 'Dr. Aarav Kulkarni',
    activeCls:
      'border-[#0F2942] bg-[#0F2942] text-white shadow-xs dark:border-sky-400/60 dark:bg-sky-500/20 dark:text-white',
    idleCls:
      'border-[#D8E2E9] bg-[#EEF3F6] text-[#5A7288] hover:border-[#0F766E]/40 hover:text-[#0F2438] dark:border-slate-700/65 dark:bg-[#0E1722] dark:text-slate-400 dark:hover:border-slate-500/80 dark:hover:text-slate-200',
    iconColor: 'text-white dark:text-sky-300',
    tileCls:
      'border-[#0F2942]/20 bg-[#0F2942]/10 text-[#0F2942] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-300',
    pillCls:
      'border-[#0F2942]/25 bg-[#0F2942]/10 text-[#0F2942] dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200',
    flowStep: 3,
  },
  Receptionist: {
    label: 'Receptionist',
    short: 'Front Desk',
    licenseLabel: 'Staff / Employee ID Number',
    licensePlaceholder: 'e.g. CF-REC-2026-114',
    namePlaceholder: 'Ananya Deshmukh',
    activeCls:
      'border-[#0369A1] bg-[#0369A1] text-white shadow-xs dark:border-amber-400/60 dark:bg-amber-500/20 dark:text-white',
    idleCls:
      'border-[#D8E2E9] bg-[#EEF3F6] text-[#5A7288] hover:border-[#0F766E]/40 hover:text-[#0F2438] dark:border-slate-700/65 dark:bg-[#0E1722] dark:text-slate-400 dark:hover:border-slate-500/80 dark:hover:text-slate-200',
    iconColor: 'text-white dark:text-amber-300',
    tileCls:
      'border-sky-600/25 bg-sky-600/10 text-sky-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300',
    pillCls:
      'border-sky-600/25 bg-sky-50 text-sky-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200',
    flowStep: 1,
  },
  Nurse: {
    label: 'Nurse',
    short: 'Triage Care',
    licenseLabel: 'Nursing License / Staff ID',
    licensePlaceholder: 'e.g. INC-2026-4492',
    namePlaceholder: 'Meera Nair',
    activeCls:
      'border-[#0F766E] bg-[#0F766E] text-white shadow-xs dark:border-teal-400/60 dark:bg-teal-500/20 dark:text-white',
    idleCls:
      'border-[#D8E2E9] bg-[#EEF3F6] text-[#5A7288] hover:border-[#0F766E]/40 hover:text-[#0F2438] dark:border-slate-700/65 dark:bg-[#0E1722] dark:text-slate-400 dark:hover:border-slate-500/80 dark:hover:text-slate-200',
    iconColor: 'text-white dark:text-teal-300',
    tileCls:
      'border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300',
    pillCls:
      'border-emerald-600/25 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200',
    flowStep: 2,
  },
};

type DocKey = 'degree' | 'govId' | 'registration';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function renderRoleIcon(role: StaffRoleOption, className: string) {
  if (role === 'Receptionist') return <Headphones className={className} />;
  if (role === 'Nurse') return <HeartPulse className={className} />;
  return <Stethoscope className={className} />;
}

export const StaffRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [role, setRole] = useState<StaffRoleOption>('Doctor');
  const [department, setDepartment] = useState<string>(HOSPITAL_DEPARTMENTS[0]);
  const [deptMenuOpen, setDeptMenuOpen] = useState(false);
  const [deptSearch, setDeptSearch] = useState('');
  const [deptFocusIdx, setDeptFocusIdx] = useState(0);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [city, setCity] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');

  const [docs, setDocs] = useState<Record<DocKey, { ref: string; size?: string }>>({
    degree: { ref: '' },
    govId: { ref: '' },
    registration: { ref: '' },
  });

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});
  const [errorTitle, setErrorTitle] = useState('Please review your application');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [showcaseBumpKey, setShowcaseBumpKey] = useState(0);

  const [submittedApp, setSubmittedApp] = useState<{
    applicationId: string;
    name: string;
    role: StaffRoleOption;
    department: string;
    email: string;
    licenseNumber: string;
    hospitalName: string;
    city: string;
    docsCount: number;
  } | null>(null);

  const deptContainerRef = useRef<HTMLDivElement | null>(null);
  const deptSearchInputRef = useRef<HTMLInputElement | null>(null);
  const degreeFileRef = useRef<HTMLInputElement | null>(null);
  const govIdFileRef = useRef<HTMLInputElement | null>(null);
  const regFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!deptMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (deptContainerRef.current && !deptContainerRef.current.contains(e.target as Node)) {
        setDeptMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeptMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [deptMenuOpen]);

  const roleCfg = STAFF_ROLE_CONFIG[role];

  const filteredDepartments = useMemo(() => {
    const q = deptSearch.trim().toLowerCase();
    if (!q) return [...HOSPITAL_DEPARTMENTS];
    return HOSPITAL_DEPARTMENTS.filter((dept) => {
      const lead = DEFAULT_DEPARTMENT_DOCTORS[dept] || '';
      return dept.toLowerCase().includes(q) || lead.toLowerCase().includes(q);
    });
  }, [deptSearch]);

  const clearInvalid = (field: string) => {
    setInvalidFields((prev) => (prev[field] ? { ...prev, [field]: false } : prev));
  };

  const openDeptMenu = () => {
    setDeptSearch('');
    setDeptFocusIdx(Math.max(0, HOSPITAL_DEPARTMENTS.indexOf(department as typeof HOSPITAL_DEPARTMENTS[number])));
    setDeptMenuOpen(true);
    window.setTimeout(() => deptSearchInputRef.current?.focus(), 25);
  };

  const handleDocFilePick = (key: DocKey, fileInput: HTMLInputElement) => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('File exceeds 5 MB limit. Choose a smaller PDF/JPG/PNG.', 'info');
      fileInput.value = '';
      return;
    }
    const sizeText = formatBytes(file.size);
    setDocs((prev) => ({ ...prev, [key]: { ref: file.name, size: sizeText } }));
    clearInvalid(key);
    if (errorMessage) setErrorMessage('');
    showToast(`Attached ${file.name} (${sizeText})`, 'success');
  };

  const clearDoc = (key: DocKey, inputRef: React.RefObject<HTMLInputElement | null>) => {
    if (inputRef.current) inputRef.current.value = '';
    setDocs((prev) => ({ ...prev, [key]: { ref: '' } }));
  };

  const attachedCount = useMemo(
    () => (['degree', 'govId', 'registration'] as DocKey[]).filter((k) => docs[k].ref.trim().length > 0).length,
    [docs],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeptMenuOpen(false);
    setErrorMessage('');

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanMobile = mobile.trim();
    const cleanLicense = licenseNumber.trim();
    const cleanDegree = docs.degree.ref.trim();
    const cleanGov = docs.govId.ref.trim();
    const cleanReg = docs.registration.ref.trim();

    const nextInvalid: Record<string, boolean> = {};
    let firstError = '';

    if (!cleanName) {
      nextInvalid.fullName = true;
      firstError ||= 'Full Name is required.';
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      nextInvalid.email = true;
      firstError ||= 'Enter a valid professional email address.';
    }
    if (cleanMobile.length < 7 || cleanMobile.length > 15) {
      nextInvalid.mobile = true;
      firstError ||= 'Mobile number must be 7 to 15 digits.';
    }
    if (!cleanLicense) {
      nextInvalid.license = true;
      firstError ||= `${roleCfg.licenseLabel} is required.`;
    }
    if (!cleanDegree) {
      nextInvalid.degree = true;
      firstError ||= 'Degree / Qualification certificate reference is required.';
    }
    if (!cleanGov) {
      nextInvalid.govId = true;
      firstError ||= 'Government Identity Proof reference is required.';
    }
    if (!cleanReg) {
      nextInvalid.registration = true;
      firstError ||= 'Professional Registration certificate reference is required.';
    }
    if (password.length < 8) {
      nextInvalid.password = true;
      firstError ||= 'Password must be at least 8 characters long.';
    }
    if (!confirmPassword || password !== confirmPassword) {
      nextInvalid.confirmPassword = true;
      firstError ||= 'Passwords do not match.';
    }

    if (firstError) {
      setInvalidFields(nextInvalid);
      setErrorTitle('Please fix the highlighted field');
      setErrorMessage(firstError);
      return;
    }

    setInvalidFields({});
    setLoading(true);
    try {
      const apiMobile = countryCode === '+91' ? cleanMobile : `${countryCode}${cleanMobile}`;
      const app = await verificationService.submitApplication({
        name: cleanName,
        email: cleanEmail,
        mobile: apiMobile,
        password,
        role,
        department,
        medicalLicenseNumber: cleanLicense,
        degreeCertificate: cleanDegree,
        identityProof: cleanGov,
        registrationCertificate: cleanReg,
        hospitalName: hospitalName.trim() || 'CareFlow Hospital',
        city: city.trim() || 'Mumbai',
      });

      const appTag = `#APP-${String(app.id).replace(/\D/g, '').slice(-4) || '8421'}`;
      setSubmittedApp({
        applicationId: appTag,
        name: cleanName,
        role,
        department,
        email: cleanEmail,
        licenseNumber: cleanLicense,
        hospitalName: hospitalName.trim() || 'CareFlow Hospital',
        city: city.trim() || 'Mumbai',
        docsCount: 3,
      });
      showToast('Staff verification application submitted for Admin review!', 'success');
    } catch (err) {
      setErrorTitle('Application submission failed');
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not submit application. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const docConfigs: Array<{
    key: DocKey;
    label: string;
    fileRef: React.RefObject<HTMLInputElement | null>;
  }> = [
    { key: 'degree', label: 'Degree / Qualification Certificate Reference', fileRef: degreeFileRef },
    { key: 'govId', label: 'Government Identity Proof Reference', fileRef: govIdFileRef },
    {
      key: 'registration',
      label: 'Professional / Employment Registration Certificate',
      fileRef: regFileRef,
    },
  ];

  const credMetaPills = useMemo(() => {
    const pills = [
      {
        label: role,
        className: `px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${roleCfg.pillCls}`,
      },
      {
        label: department,
        className:
          'px-2 py-0.5 rounded-full bg-[#0F766E]/10 border border-[#0F766E]/25 text-[10.5px] font-semibold text-[#0F766E] dark:bg-teal-500/15 dark:border-teal-400/30 dark:text-teal-200',
      },
    ];
    if (licenseNumber.trim()) {
      pills.push({
        label: licenseNumber.trim(),
        className:
          'px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10.5px] font-mono font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-200',
      });
    }
    return pills;
  }, [role, roleCfg.pillCls, department, licenseNumber]);

  const leadDoctor = DEFAULT_DEPARTMENT_DOCTORS[department] || 'Clinical Specialist';

  return (
    <>
      <ObsidianAuthLayout
        accent="indigo"
        leftColClassName="lg:col-span-6 xl:col-span-5"
        rightColClassName="lg:col-span-6 xl:col-span-7"
        stickyRight={true}
        mobileStrip={{
          leftCode: '#APP-NEW',
          middleText: `${role} • ${department}`,
          rightText: 'Admin Queue',
          badgeLabel: 'SYNCED',
          sticky: true,
        }}
        rightHeaderSubtitle="STAFF ACCESS • VERIFIED CREDENTIALS"
        rightEyebrow="STAFF CREDENTIALING"
        rightHeadline={
          <>
            Verified clinical access,{' '}
            <span className="text-[#0F766E] dark:text-teal-300">
              approved seamlessly.
            </span>
          </>
        }
        rightSubtitle="Attach your license and identity documents once — the Hospital Administrator approves staff workspaces directly from the Admin Portal."
        controlledStepIndex={roleCfg.flowStep}
        perkChips={[
          { label: '11-Tab Doctor Suite', dotClassName: 'bg-[#0F2942] dark:bg-sky-400' },
          { label: 'Pre-Consult Vitals Triage', dotClassName: 'bg-emerald-500' },
          { label: 'Digital e-Rx Studio', dotClassName: 'bg-[#0F766E] dark:bg-teal-400' },
        ]}
        card1={{
          eyebrow: 'PENDING CREDENTIAL',
          eyebrowClassName: 'text-amber-700 dark:text-amber-300',
          rightIcon: <BadgeCheck className="h-[18px] w-[18px] text-amber-600 dark:text-amber-300" />,
          heading: (
            <span className="text-[#0F2438] dark:text-white">
              #APP-NEW
            </span>
          ),
          headingBumpKey: showcaseBumpKey,
          subline: (
            <span className={fullName.trim() ? 'font-semibold text-[#0F2438] dark:text-white' : 'text-[#5A7288] dark:text-slate-300'}>
              {fullName.trim() || `${role} • ${department}`}
            </span>
          ),
          metaPills: credMetaPills,
          footer: (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              <span>Submitted to /admin verification queue</span>
            </>
          ),
        }}
        card2={{
          eyebrow: 'TARGET SUITE',
          eyebrowClassName: 'text-[#0F2942] dark:text-sky-300',
          rightIcon: <CalendarCheck2 className="h-[18px] w-[18px] text-[#0F766E] dark:text-teal-300" />,
          title: fullName.trim() || leadDoctor,
          featureLine: (
            <>
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{`${department} • ${roleCfg.short}`}</span>
            </>
          ),
          footer: (
            <>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="truncate">
                {(hospitalName.trim() || 'CareFlow Hospital') + ' • ' + (city.trim() || 'Mumbai')}
              </span>
            </>
          ),
        }}
      >
        <div className="auth-card auth-card--indigo view-enter w-full max-w-[548px] p-5 sm:p-7">
          <div className="relative z-10">
            {/* Top Bar */}
            <div className="mb-5 flex items-center justify-between gap-3">
              <Link
                to="/staff/login"
                className="group inline-flex items-center gap-1.5 rounded-full border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-1.5 text-xs font-medium text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-700/70 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-teal-400/45 dark:hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>Staff Login</span>
              </Link>

              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-[#0F2438] dark:text-white">CareFlow</span>
                <span className="inline-flex items-center rounded-full border border-[#0F2942]/20 bg-[#0F2942]/10 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.12em] whitespace-nowrap text-[#0F2942] uppercase dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200">
                  STAFF PORTAL
                </span>
              </div>
            </div>

            {/* Title Row */}
            <div className="mb-5 flex items-start gap-3.5">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition-colors duration-200 ${roleCfg.tileCls}`}
              >
                {renderRoleIcon(role, 'h-6 w-6')}
              </div>
              <div className="min-w-0">
                <h1 className="text-[21px] leading-tight font-bold tracking-tight text-[#0F2438] sm:text-[23px] dark:text-white">
                  Professional Staff Registration
                </h1>
                <p className="mt-0.5 text-[12.5px] leading-snug text-[#5A7288] dark:text-slate-400">
                  Credentials are verified by the Hospital Administrator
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
              {/* 1. Role Selector Cards */}
              <div>
                <span className="mb-2 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                  Select Staff Role <span className="text-[#0F766E] dark:text-teal-400">*</span>
                </span>
                <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Select Staff Role">
                  {(['Doctor', 'Receptionist', 'Nurse'] as StaffRoleOption[]).map((key) => {
                    const cfg = STAFF_ROLE_CONFIG[key];
                    const active = role === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setRole(key);
                          setShowcaseBumpKey((k) => k + 1);
                        }}
                        className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-center transition-all ${
                          active ? cfg.activeCls : cfg.idleCls
                        }`}
                      >
                        {active && (
                          <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-white">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                        <span className={active ? cfg.iconColor : 'text-[#5A7288] dark:text-slate-400'}>
                          {renderRoleIcon(key, 'h-5 w-5')}
                        </span>
                        <span className="text-xs leading-none font-semibold">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Searchable 15-Department Combobox */}
              <div className="relative" ref={deptContainerRef}>
                <span id="deptLabel" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                  Department <span className="text-[#0F766E] dark:text-teal-400">*</span>
                </span>
                <div
                  role="combobox"
                  tabIndex={0}
                  aria-labelledby="deptLabel"
                  aria-haspopup="listbox"
                  aria-expanded={deptMenuOpen}
                  onClick={() => (deptMenuOpen ? setDeptMenuOpen(false) : openDeptMenu())}
                  onKeyDown={(e) => {
                    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
                      e.preventDefault();
                      openDeptMenu();
                    }
                  }}
                  className={`input-shell flex cursor-pointer items-center gap-2.5 px-3 select-none focus:outline-none ${
                    deptMenuOpen ? 'is-open' : ''
                  }`}
                >
                  <Building2 className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#0F2438] dark:text-white">
                    {department}
                  </span>
                  <span className="hidden shrink-0 rounded-md border border-[#D8E2E9] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5A7288] sm:inline-flex dark:border-slate-700/70 dark:bg-white/[0.05] dark:text-slate-400">
                    {HOSPITAL_DEPARTMENTS.length} Depts
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#5A7288] transition-transform duration-200 dark:text-slate-400 ${
                      deptMenuOpen ? 'rotate-180 text-[#0F766E] dark:text-teal-300' : ''
                    }`}
                  />
                </div>

                {/* Floating Searchable Menu */}
                <div
                  role="listbox"
                  aria-label="Hospital departments"
                  className={`glass-popover absolute top-[calc(100%+6px)] right-0 left-0 z-50 p-2 ${
                    deptMenuOpen ? 'is-open' : ''
                  }`}
                >
                  <div className="mb-1.5 flex h-9 items-center gap-2 rounded-xl border border-[#CBD8E2] bg-[#EEF3F6] px-2.5 focus-within:border-[#0F766E] dark:border-slate-700/75 dark:bg-[#0D1621] dark:focus-within:border-teal-400/70">
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#5A7288] dark:text-slate-400" />
                    <input
                      ref={deptSearchInputRef}
                      type="text"
                      placeholder="Filter 15 specialties..."
                      value={deptSearch}
                      onChange={(e) => {
                        setDeptSearch(e.target.value);
                        setDeptFocusIdx(0);
                      }}
                      onKeyDown={(e) => {
                        if (!filteredDepartments.length) return;
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setDeptFocusIdx((i) => (i + 1) % filteredDepartments.length);
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setDeptFocusIdx(
                            (i) => (i - 1 + filteredDepartments.length) % filteredDepartments.length,
                          );
                        } else if (e.key === 'Enter') {
                          e.preventDefault();
                          const chosen = filteredDepartments[deptFocusIdx];
                          if (chosen) {
                            setDepartment(chosen);
                            setDeptMenuOpen(false);
                            setShowcaseBumpKey((k) => k + 1);
                          }
                        }
                      }}
                      className="min-w-0 flex-1 border-0 bg-transparent text-xs text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-white dark:placeholder-slate-500"
                    />
                  </div>
                  <div className="max-h-[224px] space-y-0.5 overflow-y-auto pr-0.5">
                    {filteredDepartments.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-[#5A7288] dark:text-slate-400">
                        No matching department
                      </div>
                    ) : (
                      filteredDepartments.map((dept, idx) => {
                        const active = dept === department;
                        const focused = idx === deptFocusIdx;
                        const lead = DEFAULT_DEPARTMENT_DOCTORS[dept] || 'Clinical Specialist';
                        return (
                          <button
                            key={dept}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onMouseEnter={() => setDeptFocusIdx(idx)}
                            onClick={() => {
                              setDepartment(dept);
                              setDeptMenuOpen(false);
                              setShowcaseBumpKey((k) => k + 1);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
                              active
                                ? 'border border-[#0F766E]/35 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/45 dark:bg-teal-500/15 dark:text-teal-200'
                                : focused
                                  ? 'border border-transparent bg-[#EEF3F6] text-[#0F2438] dark:bg-white/[0.08] dark:text-white'
                                  : 'border border-transparent text-[#334E68] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-[12.5px] font-semibold">{dept}</span>
                              <span className="block truncate text-[10.5px] text-[#5A7288] dark:text-slate-400">
                                Lead: {lead}
                              </span>
                            </span>
                            {active && <Check className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Full Name */}
              <div>
                <label htmlFor="staffFullName" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                  Full Name <span className="text-[#0F766E] dark:text-teal-400">*</span>
                </label>
                <div className={`input-shell flex items-center gap-2.5 px-3 ${invalidFields.fullName ? 'is-invalid' : ''}`}>
                  <User className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                  <input
                    id="staffFullName"
                    type="text"
                    autoComplete="name"
                    placeholder={roleCfg.namePlaceholder}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      clearInvalid('fullName');
                      if (errorMessage) setErrorMessage('');
                      setShowcaseBumpKey((k) => k + 1);
                    }}
                    className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                  />
                  {fullName.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFullName('')}
                      aria-label="Clear full name"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* 4. Email & Mobile */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="staffEmail" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                    Professional Email <span className="text-[#0F766E] dark:text-teal-400">*</span>
                  </label>
                  <div className={`input-shell flex items-center gap-2 px-3 ${invalidFields.email ? 'is-invalid' : ''}`}>
                    <Mail className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                    <input
                      id="staffEmail"
                      type="email"
                      autoComplete="email"
                      placeholder="name@hospital.org"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearInvalid('email');
                        if (errorMessage) setErrorMessage('');
                      }}
                      className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                    />
                    {email.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEmail('')}
                        aria-label="Clear professional email"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <CountryPhoneField
                  id="staffMobile"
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

              {/* 5. Hospital & City */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="staffHospital" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                    Hospital / Clinic Name
                  </label>
                  <div className="input-shell flex items-center gap-2 px-3">
                    <Building className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                    <input
                      id="staffHospital"
                      type="text"
                      placeholder="CareFlow Hospital"
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="staffCity" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                    City / Location
                  </label>
                  <div className="input-shell flex items-center gap-2 px-3">
                    <MapPin className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                    <input
                      id="staffCity"
                      type="text"
                      placeholder="Mumbai"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                    />
                  </div>
                </div>
              </div>

              {/* 6. Dynamic License / Staff ID */}
              <div>
                <label htmlFor="staffLicense" className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
                  {roleCfg.licenseLabel} <span className="text-[#0F766E] dark:text-teal-400">*</span>
                </label>
                <div className={`input-shell flex items-center gap-2.5 px-3 ${invalidFields.license ? 'is-invalid' : ''}`}>
                  <BadgeCheck className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
                  <input
                    id="staffLicense"
                    type="text"
                    placeholder={roleCfg.licensePlaceholder}
                    value={licenseNumber}
                    onChange={(e) => {
                      setLicenseNumber(e.target.value);
                      clearInvalid('license');
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="min-w-0 flex-1 border-0 bg-transparent font-mono text-[13px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                  />
                  {licenseNumber.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLicenseNumber('')}
                      aria-label="Clear license number"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* 7. Verification Documents */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
                    Verification Documents
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                      attachedCount === 3
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/14 dark:text-emerald-300'
                        : attachedCount > 0
                          ? 'border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/14 dark:text-teal-200'
                          : 'border-[#D8E2E9] bg-[#EEF3F6] text-[#5A7288] dark:border-slate-700/70 dark:bg-slate-800/80 dark:text-slate-400'
                    }`}
                  >
                    {attachedCount} / 3 attached
                  </span>
                </div>

                {docConfigs.map(({ key, label, fileRef }) => {
                  const doc = docs[key];
                  const attached = doc.ref.trim().length > 0;
                  const invalid = invalidFields[key];
                  return (
                    <div
                      key={key}
                      className={`doc-upload-card p-3 ${attached ? 'is-attached' : ''} ${
                        invalid ? 'is-invalid' : ''
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`docRef-${key}`}
                          className="text-[11.5px] leading-snug font-medium text-[#334E68] dark:text-slate-200"
                        >
                          {label} <span className="text-[#0F766E] dark:text-teal-400">*</span>
                        </label>
                        {attached && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            <Check className="h-3 w-3" />
                            <span>{doc.size || 'Ref added'}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          id={`docRef-${key}`}
                          type="text"
                          placeholder="Select file or enter document reference"
                          value={doc.ref}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDocs((prev) => ({
                              ...prev,
                              [key]: { ref: val, size: val ? prev[key].size : undefined },
                            }));
                            clearInvalid(key);
                            if (errorMessage) setErrorMessage('');
                          }}
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#CBD8E2] bg-white px-3 text-xs text-[#0F2438] placeholder-[#5A7288] transition focus:border-[#0F766E] focus:outline-none dark:border-slate-700/70 dark:bg-[#0D1621] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-teal-400/70"
                        />
                        <input
                          ref={fileRef}
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => handleDocFilePick(key, e.target)}
                        />
                        {attached && (
                          <button
                            type="button"
                            onClick={() => clearDoc(key, fileRef)}
                            aria-label={`Remove ${label}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D8E2E9] bg-white text-[#5A7288] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700/70 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-rose-400/40 dark:hover:bg-rose-500/20 dark:hover:text-rose-200"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#0F766E]/30 bg-[#0F766E]/10 px-3 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E] hover:text-white dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Upload</span>
                        </button>
                      </div>
                    </div>
                  );
                })}

                <p className="px-0.5 text-[10.5px] text-[#5A7288] dark:text-slate-500">
                  Accepted formats: PDF, JPG, PNG &bull; Enter a reference ID or upload directly (max 5 MB).
                </p>
              </div>

              {/* 8. Password & Confirm Password (Split Layout) */}
              <PasswordStrengthSection
                layout="split"
                passwordId="staffRegPassword"
                confirmId="staffRegConfirmPassword"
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
                passwordPlaceholder="Min 8 characters"
                confirmPlaceholder="Re-enter password"
                passwordInvalid={invalidFields.password}
                confirmInvalid={invalidFields.confirmPassword}
              />

              {/* 9. Primary CTA */}
              <button
                type="submit"
                disabled={loading}
                className="cta-primary cta-primary--indigo group mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white focus:ring-2 focus:ring-[#0F766E]/45 focus:outline-none disabled:cursor-not-allowed disabled:opacity-75"
              >
                {loading && (
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Submitting application...' : 'Submit for Admin Verification'}</span>
                {!loading && (
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                )}
              </button>
            </form>

            {/* Footer */}
            <p className="mt-4 text-center text-xs text-[#5A7288] dark:text-slate-400">
              Already have a verified account?
              <Link
                to="/staff/login"
                className="ml-1 font-semibold text-[#0F766E] underline-offset-4 transition hover:underline dark:text-teal-300"
              >
                Sign in
              </Link>
            </p>

            <div className="mt-3 flex items-center justify-center gap-1.5 border-t border-[#D8E2E9] pt-3 text-[11px] text-[#5A7288] dark:border-slate-800/80 dark:text-slate-400">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Encrypted verification &bull; Pending Admin approval</span>
            </div>
          </div>
        </div>
      </ObsidianAuthLayout>

      {/* Pending Admin Review Modal (#APP-8421) */}
      {submittedApp && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staffAppPendingTitle"
        >
          <div className="glass-modal modal-pop w-full max-w-[446px] rounded-3xl p-6">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300">
                <ShieldCheck className="h-7 w-7" />
              </div>
              <h2 id="staffAppPendingTitle" className="text-xl font-bold tracking-tight text-[#0F2438] dark:text-white">
                Application Submitted
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5A7288] dark:text-slate-400">
                Your professional registration has been saved for verification in the Hospital Admin
                Console (<span className="font-mono text-[#0F2438] dark:text-slate-300">/admin</span>).
              </p>
            </div>

            <div className="mt-5 space-y-2.5 rounded-2xl border border-[#D8E2E9] bg-[#EEF3F6] p-4 dark:border-slate-700/70 dark:bg-[#0D1621]">
              <div className="flex items-center justify-between border-b border-[#D8E2E9] pb-2.5 dark:border-slate-800/80">
                <div>
                  <div className="text-[10px] font-bold tracking-[0.14em] text-[#0F766E] uppercase dark:text-teal-300">
                    APPLICATION ID
                  </div>
                  <div className="font-mono text-lg font-extrabold tracking-tight text-[#0F2438] dark:text-white">
                    {submittedApp.applicationId}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-800 uppercase dark:border-amber-400/38 dark:bg-amber-500/14 dark:text-amber-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                  Pending Review
                </span>
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#5A7288] dark:text-slate-400">Applicant</dt>
                  <dd className="truncate font-semibold text-[#0F2438] dark:text-white">{submittedApp.name}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#5A7288] dark:text-slate-400">Role &amp; Dept</dt>
                  <dd className="truncate font-medium text-[#0F2942] dark:text-sky-200">
                    {submittedApp.role} &bull; {submittedApp.department}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#5A7288] dark:text-slate-400">License / ID</dt>
                  <dd className="font-mono text-[#0F766E] dark:text-teal-200">{submittedApp.licenseNumber}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[#5A7288] dark:text-slate-400">Documents</dt>
                  <dd className="font-semibold text-emerald-700 dark:text-emerald-300">
                    {submittedApp.docsCount} / 3 verified refs
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={() =>
                  navigate('/staff/login', {
                    replace: true,
                    state: { email: submittedApp.email },
                  })
                }
                className="cta-primary cta-primary--indigo group flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-white"
              >
                <span>Continue to Staff Sign In</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                type="button"
                onClick={() => setSubmittedApp(null)}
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
