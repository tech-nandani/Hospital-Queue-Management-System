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
      'bg-blue-500/16 border-blue-400/70 text-white shadow-[0_0_22px_-6px_rgba(59,130,246,0.58)]',
    idleCls:
      'bg-[#060d1f]/70 border-slate-700/65 text-slate-400 hover:border-slate-500/80 hover:text-slate-200',
    iconColor: 'text-blue-300',
    tileCls:
      'from-blue-500/25 via-indigo-500/20 to-violet-500/25 border-indigo-400/35 text-indigo-300',
    pillCls: 'bg-blue-500/15 border-blue-400/35 text-blue-200',
    flowStep: 3,
  },
  Receptionist: {
    label: 'Receptionist',
    short: 'Front Desk',
    licenseLabel: 'Staff / Employee ID Number',
    licensePlaceholder: 'e.g. CF-REC-2026-114',
    namePlaceholder: 'Ananya Deshmukh',
    activeCls:
      'bg-violet-500/16 border-violet-400/70 text-white shadow-[0_0_22px_-6px_rgba(139,92,246,0.58)]',
    idleCls:
      'bg-[#060d1f]/70 border-slate-700/65 text-slate-400 hover:border-slate-500/80 hover:text-slate-200',
    iconColor: 'text-violet-300',
    tileCls:
      'from-violet-500/25 via-purple-500/20 to-cyan-500/25 border-violet-400/35 text-violet-300',
    pillCls: 'bg-violet-500/15 border-violet-400/35 text-violet-200',
    flowStep: 1,
  },
  Nurse: {
    label: 'Nurse',
    short: 'Triage Care',
    licenseLabel: 'Nursing License / Staff ID',
    licensePlaceholder: 'e.g. INC-2026-4492',
    namePlaceholder: 'Meera Nair',
    activeCls:
      'bg-teal-500/16 border-teal-400/70 text-white shadow-[0_0_22px_-6px_rgba(20,184,166,0.58)]',
    idleCls:
      'bg-[#060d1f]/70 border-slate-700/65 text-slate-400 hover:border-slate-500/80 hover:text-slate-200',
    iconColor: 'text-teal-300',
    tileCls:
      'from-teal-500/25 via-emerald-500/20 to-cyan-500/25 border-teal-400/35 text-teal-300',
    pillCls: 'bg-teal-500/15 border-teal-400/35 text-teal-200',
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
          'px-2 py-0.5 rounded-full bg-cyan-400/12 border border-cyan-400/30 text-[10.5px] font-semibold text-cyan-200',
      },
    ];
    if (licenseNumber.trim()) {
      pills.push({
        label: licenseNumber.trim(),
        className:
          'px-2 py-0.5 rounded-full bg-emerald-400/12 border border-emerald-400/30 text-[10.5px] font-mono font-semibold text-emerald-200',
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
            <span className="bg-gradient-to-r from-cyan-300 via-indigo-300 to-violet-400 bg-clip-text text-transparent">
              approved seamlessly.
            </span>
          </>
        }
        rightSubtitle="Attach your license and identity documents once — the Hospital Administrator approves staff workspaces directly from the Admin Portal."
        controlledStepIndex={roleCfg.flowStep}
        perkChips={[
          { label: '11-Tab Doctor Suite', dotClassName: 'bg-indigo-400' },
          { label: 'Pre-Consult Vitals Triage', dotClassName: 'bg-teal-400' },
          { label: 'Digital e-Rx Studio', dotClassName: 'bg-cyan-400' },
        ]}
        card1={{
          eyebrow: 'PENDING CREDENTIAL',
          eyebrowClassName: 'text-amber-300',
          rightIcon: <BadgeCheck className="w-[18px] h-[18px] text-amber-300" />,
          heading: (
            <span className="bg-gradient-to-r from-white via-cyan-100 to-indigo-300 bg-clip-text text-transparent">
              #APP-NEW
            </span>
          ),
          headingBumpKey: showcaseBumpKey,
          subline: (
            <span className={fullName.trim() ? 'text-white font-semibold' : 'text-slate-300'}>
              {fullName.trim() || `${role} • ${department}`}
            </span>
          ),
          metaPills: credMetaPills,
          footer: (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span>Submitted to /admin verification queue</span>
            </>
          ),
        }}
        card2={{
          eyebrow: 'TARGET SUITE',
          eyebrowClassName: 'text-indigo-300',
          rightIcon: <CalendarCheck2 className="w-[18px] h-[18px] text-cyan-300" />,
          title: fullName.trim() || leadDoctor,
          featureLine: (
            <>
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{`${department} • ${roleCfg.short}`}</span>
            </>
          ),
          footer: (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate">
                {(hospitalName.trim() || 'CareFlow Hospital') + ' • ' + (city.trim() || 'Mumbai')}
              </span>
            </>
          ),
        }}
      >
        <div className="auth-card auth-card--indigo w-full max-w-[548px] p-5 sm:p-7 view-enter">
          {/* Clipped decorative sheen layer */}
          <div className="absolute inset-0 rounded-[24px] overflow-hidden pointer-events-none" aria-hidden="true">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/80 to-cyan-300/65" />
            <div className="absolute -top-24 -right-24 w-56 h-56 rounded-full bg-indigo-500/[0.08] blur-3xl" />
            <div className="absolute -bottom-24 -left-24 w-56 h-56 rounded-full bg-cyan-400/[0.06] blur-3xl" />
          </div>

          <div className="relative z-10">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3 mb-5">
              <Link
                to="/staff/login"
                className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-slate-700/70 hover:border-indigo-400/45 text-xs font-medium text-slate-300 hover:text-white transition"
              >
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>Staff Login</span>
              </Link>

              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-white">CareFlow</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-gradient-to-r from-indigo-500/20 to-blue-500/20 text-indigo-200 border border-indigo-400/35 text-[10px] font-bold tracking-[0.12em] uppercase whitespace-nowrap shadow-[0_0_16px_rgba(99,102,241,0.22)]">
                  STAFF PORTAL
                </span>
              </div>
            </div>

            {/* Title Row */}
            <div className="flex items-start gap-3.5 mb-5">
              <div
                className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center bg-gradient-to-br border shadow-[0_0_24px_rgba(99,102,241,0.22)] transition-colors duration-200 ${roleCfg.tileCls}`}
              >
                {renderRoleIcon(role, 'w-6 h-6')}
              </div>
              <div className="min-w-0">
                <h1 className="text-[21px] sm:text-[23px] font-bold tracking-tight text-white leading-tight">
                  Professional Staff Registration
                </h1>
                <p className="text-[12.5px] text-slate-400 mt-0.5 leading-snug">
                  Credentials are verified by the Hospital Administrator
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
              {/* 1. Role Selector Cards */}
              <div>
                <span className="block text-xs font-medium text-slate-200 mb-2">
                  Select Staff Role <span className="text-cyan-400">*</span>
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
                        className={`relative flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border text-center transition-all ${
                          active ? cfg.activeCls : cfg.idleCls
                        }`}
                      >
                        {active && (
                          <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-white/15 flex items-center justify-center text-white">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                        <span className={active ? cfg.iconColor : 'text-slate-400'}>
                          {renderRoleIcon(key, 'w-5 h-5')}
                        </span>
                        <span className="text-xs font-semibold leading-none">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Searchable 15-Department Combobox */}
              <div className="relative" ref={deptContainerRef}>
                <span id="deptLabel" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Department <span className="text-cyan-400">*</span>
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
                  className={`input-shell flex items-center gap-2.5 px-3 cursor-pointer select-none focus:outline-none ${
                    deptMenuOpen ? 'is-open' : ''
                  }`}
                >
                  <Building2 className="w-4 h-4 text-indigo-300 shrink-0" />
                  <span className="flex-1 min-w-0 truncate text-[13.5px] font-medium text-white">
                    {department}
                  </span>
                  <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-white/[0.05] border border-slate-700/70 text-[10px] font-semibold text-slate-400 shrink-0">
                    {HOSPITAL_DEPARTMENTS.length} Depts
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${
                      deptMenuOpen ? 'rotate-180 text-cyan-300' : ''
                    }`}
                  />
                </div>

                {/* Floating Searchable Menu */}
                <div
                  role="listbox"
                  aria-label="Hospital departments"
                  className={`glass-popover absolute left-0 right-0 top-[calc(100%+6px)] p-2 z-50 ${
                    deptMenuOpen ? 'is-open' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 px-2.5 h-9 rounded-xl bg-[#050b18]/90 border border-slate-700/75 focus-within:border-cyan-400/70 mb-1.5">
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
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
                      className="flex-1 min-w-0 bg-transparent border-0 text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-0.5 max-h-[224px] overflow-y-auto pr-0.5">
                    {filteredDepartments.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-slate-400">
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
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition ${
                              active
                                ? 'bg-indigo-500/20 border border-indigo-400/45 text-white'
                                : focused
                                  ? 'bg-white/[0.08] border border-transparent text-white'
                                  : 'border border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block text-[12.5px] font-semibold truncate">{dept}</span>
                              <span className="block text-[10.5px] text-slate-400 truncate">
                                Lead: {lead}
                              </span>
                            </span>
                            {active && <Check className="w-4 h-4 text-cyan-300 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Full Name */}
              <div>
                <label htmlFor="staffFullName" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Full Name <span className="text-cyan-400">*</span>
                </label>
                <div className={`input-shell flex items-center gap-2.5 px-3 ${invalidFields.fullName ? 'is-invalid' : ''}`}>
                  <User className="w-4 h-4 text-slate-500 shrink-0" />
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
                    className="flex-1 min-w-0 bg-transparent border-0 text-[13.5px] text-slate-100 placeholder-slate-500 focus:outline-none"
                  />
                  {fullName.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFullName('')}
                      aria-label="Clear full name"
                      className="flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* 4. Email & Mobile */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="staffEmail" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Professional Email <span className="text-cyan-400">*</span>
                  </label>
                  <div className={`input-shell flex items-center gap-2 px-3 ${invalidFields.email ? 'is-invalid' : ''}`}>
                    <Mail className="w-4 h-4 text-slate-500 shrink-0" />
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
                      className="flex-1 min-w-0 bg-transparent border-0 text-[13px] text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                    {email.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setEmail('')}
                        aria-label="Clear professional email"
                        className="flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                      >
                        <X className="w-3 h-3" />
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="staffHospital" className="block text-xs font-medium text-slate-200 mb-1.5">
                    Hospital / Clinic Name
                  </label>
                  <div className="input-shell flex items-center gap-2 px-3">
                    <Building className="w-4 h-4 text-slate-500 shrink-0" />
                    <input
                      id="staffHospital"
                      type="text"
                      placeholder="CareFlow Hospital"
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      className="flex-1 min-w-0 bg-transparent border-0 text-[13px] text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="staffCity" className="block text-xs font-medium text-slate-200 mb-1.5">
                    City / Location
                  </label>
                  <div className="input-shell flex items-center gap-2 px-3">
                    <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
                    <input
                      id="staffCity"
                      type="text"
                      placeholder="Mumbai"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="flex-1 min-w-0 bg-transparent border-0 text-[13px] text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 6. Dynamic License / Staff ID */}
              <div>
                <label htmlFor="staffLicense" className="block text-xs font-medium text-slate-200 mb-1.5">
                  {roleCfg.licenseLabel} <span className="text-cyan-400">*</span>
                </label>
                <div className={`input-shell flex items-center gap-2.5 px-3 ${invalidFields.license ? 'is-invalid' : ''}`}>
                  <BadgeCheck className="w-4 h-4 text-slate-500 shrink-0" />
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
                    className="flex-1 min-w-0 bg-transparent border-0 text-[13px] font-mono text-slate-100 placeholder-slate-500 focus:outline-none"
                  />
                  {licenseNumber.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLicenseNumber('')}
                      aria-label="Clear license number"
                      className="flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* 7. Verification Documents */}
              <div className="pt-1 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold tracking-[0.14em] uppercase text-slate-400">
                    Verification Documents
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold transition-colors ${
                      attachedCount === 3
                        ? 'bg-emerald-500/14 border-emerald-400/40 text-emerald-300'
                        : attachedCount > 0
                          ? 'bg-cyan-500/14 border-cyan-400/35 text-cyan-200'
                          : 'bg-slate-800/80 border-slate-700/70 text-slate-400'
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
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor={`docRef-${key}`}
                          className="text-[11.5px] font-medium text-slate-200 leading-snug"
                        >
                          {label} <span className="text-cyan-400">*</span>
                        </label>
                        {attached && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 shrink-0">
                            <Check className="w-3 h-3" />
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
                          className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#040a17]/85 border border-slate-700/70 focus:border-cyan-400/70 text-xs text-slate-100 placeholder-slate-500 focus:outline-none transition"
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
                            className="flex w-9 h-9 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-slate-700/70 hover:border-rose-400/40 text-slate-400 hover:text-rose-200 items-center justify-center transition shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/35 hover:border-cyan-400/50 text-xs font-semibold text-indigo-200 hover:text-white transition shrink-0"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload</span>
                        </button>
                      </div>
                    </div>
                  );
                })}

                <p className="text-[10.5px] text-slate-500 px-0.5">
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
                className="cta-primary cta-primary--indigo group w-full h-12 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 mt-2 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {loading && (
                  <span
                    className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Submitting application...' : 'Submit for Admin Verification'}</span>
                {!loading && (
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                )}
              </button>
            </form>

            {/* Footer */}
            <p className="mt-4 text-center text-xs text-slate-400">
              Already have a verified account?
              <Link
                to="/staff/login"
                className="text-cyan-300 hover:text-cyan-200 font-semibold hover:underline underline-offset-4 ml-1 transition"
              >
                Sign in
              </Link>
            </p>

            <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Encrypted verification &bull; Pending Admin approval</span>
            </div>
          </div>
        </div>
      </ObsidianAuthLayout>

      {/* Pending Admin Review Modal (#APP-8421) */}
      {submittedApp && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staffAppPendingTitle"
        >
          <div className="modal-pop w-full max-w-[446px] rounded-3xl p-6 bg-[#091328]/97 border border-amber-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_28px_68px_-16px_rgba(0,0,0,0.90)]">
            <div className="text-center">
              <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-amber-500/15 border border-amber-400/40 text-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.28)]">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 id="staffAppPendingTitle" className="text-xl font-bold text-white tracking-tight">
                Application Submitted
              </h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Your professional registration has been saved for verification in the Hospital Admin
                Console (<span className="font-mono text-slate-300">/admin</span>).
              </p>
            </div>

            <div className="mt-5 rounded-2xl p-4 bg-[#050c1d]/90 border border-indigo-400/24 space-y-2.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-800/80">
                <div>
                  <div className="text-[10px] font-bold tracking-[0.14em] text-indigo-300 uppercase">
                    APPLICATION ID
                  </div>
                  <div className="text-lg font-extrabold text-white font-mono tracking-tight">
                    {submittedApp.applicationId}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/14 border border-amber-400/38 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  Pending Review
                </span>
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">Applicant</dt>
                  <dd className="text-white font-semibold truncate">{submittedApp.name}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">Role &amp; Dept</dt>
                  <dd className="text-indigo-200 font-medium truncate">
                    {submittedApp.role} &bull; {submittedApp.department}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">License / ID</dt>
                  <dd className="text-cyan-200 font-mono">{submittedApp.licenseNumber}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-400">Documents</dt>
                  <dd className="text-emerald-300 font-semibold">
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
                className="cta-primary cta-primary--indigo group w-full h-11 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-1.5"
              >
                <span>Continue to Staff Sign In</span>
                <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                type="button"
                onClick={() => setSubmittedApp(null)}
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
