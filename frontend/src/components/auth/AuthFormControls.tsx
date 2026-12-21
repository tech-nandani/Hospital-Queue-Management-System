import React, { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, Eye, EyeOff, Lock, ShieldCheck, X, XCircle } from 'lucide-react';

export interface CountryDialOption {
  code: string;
  iso: string;
  name: string;
}

export const AUTH_COUNTRIES: CountryDialOption[] = [
  { code: '+91', iso: 'IN', name: 'India' },
  { code: '+1', iso: 'US', name: 'United States' },
  { code: '+44', iso: 'UK', name: 'United Kingdom' },
  { code: '+971', iso: 'AE', name: 'UAE' },
  { code: '+61', iso: 'AU', name: 'Australia' },
  { code: '+65', iso: 'SG', name: 'Singapore' },
];

export function evaluatePasswordStrength(password: string) {
  const lenOk = password.length >= 8;
  const upperOk = /[A-Z]/.test(password);
  const numOk = /[0-9]/.test(password);
  const symOk = /[^A-Za-z0-9]/.test(password);
  const score = (lenOk ? 1 : 0) + (upperOk ? 1 : 0) + (numOk ? 1 : 0) + (symOk ? 1 : 0);

  if (password.length === 0) {
    return {
      score: 0,
      lenOk,
      upperOk,
      numOk,
      symOk,
      badge: '0 / 8 min',
      badgeClass:
        'border-[#D8E2E9] bg-[#EEF3F6] text-[#5A7288] dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-400',
      activeSegClass: 'bg-slate-300 dark:bg-slate-800',
    };
  }
  if (!lenOk || score <= 1) {
    return {
      score: Math.max(1, score),
      lenOk,
      upperOk,
      numOk,
      symOk,
      badge: !lenOk ? `${password.length} / 8 min` : 'Weak',
      badgeClass:
        'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/12 dark:text-rose-300',
      activeSegClass: 'bg-rose-500 dark:bg-rose-400',
    };
  }
  if (score === 2) {
    return {
      score,
      lenOk,
      upperOk,
      numOk,
      symOk,
      badge: 'Fair',
      badgeClass:
        'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/12 dark:text-amber-300',
      activeSegClass: 'bg-amber-500 dark:bg-amber-400',
    };
  }
  if (score === 3) {
    return {
      score,
      lenOk,
      upperOk,
      numOk,
      symOk,
      badge: 'Good',
      badgeClass:
        'border-teal-300 bg-teal-50 text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200',
      activeSegClass: 'bg-[#0F766E] dark:bg-teal-400',
    };
  }
  return {
    score: 4,
    lenOk,
    upperOk,
    numOk,
    symOk,
    badge: 'Strong',
    badgeClass:
      'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/12 dark:text-emerald-300',
    activeSegClass: 'bg-emerald-600 dark:bg-emerald-400',
  };
}

interface CountryPhoneFieldProps {
  id: string;
  label?: string;
  countryCode: string;
  onCountryCodeChange: (code: string) => void;
  mobile: string;
  onMobileChange: (digits: string) => void;
  invalid?: boolean;
  onClearMobile?: () => void;
}

export const CountryPhoneField: React.FC<CountryPhoneFieldProps> = ({
  id,
  label = 'Mobile Number',
  countryCode,
  onCountryCodeChange,
  mobile,
  onMobileChange,
  invalid = false,
  onClearMobile,
}) => {
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      setOpen(true);
      setFocusIdx(Math.max(0, AUTH_COUNTRIES.findIndex((c) => c.code === countryCode)));
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusIdx((i) => (i + 1) % AUTH_COUNTRIES.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusIdx((i) => (i - 1 + AUTH_COUNTRIES.length) % AUTH_COUNTRIES.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = AUTH_COUNTRIES[focusIdx];
      if (chosen) {
        onCountryCodeChange(chosen.code);
        setOpen(false);
      }
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
        {label} <span className="text-[#0F766E] dark:text-teal-400">*</span>
      </label>
      <div className={`input-shell flex items-center pl-1.5 pr-2 ${open ? 'is-open' : ''} ${invalid ? 'is-invalid' : ''}`}>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label="Select country dialing code"
          onClick={() => setOpen((o) => !o)}
          onKeyDown={handleKeyDown}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-[12px] font-semibold text-[#0F766E] tabular-nums transition hover:bg-[#0F766E]/10 focus:outline-none dark:text-teal-200 dark:hover:bg-white/[0.06]"
        >
          <span>{countryCode}</span>
          <ChevronDown
            className={`h-3 w-3 text-[#5A7288] transition-transform duration-200 dark:text-slate-400 ${
              open ? 'rotate-180 text-[#0F766E] dark:text-teal-300' : ''
            }`}
          />
        </button>

        <span className="mx-1.5 h-5 w-px shrink-0 bg-[#CBD8E2] dark:bg-slate-700/75" aria-hidden="true" />

        <input
          id={id}
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={15}
          placeholder="9876543210"
          value={mobile}
          onChange={(e) => onMobileChange(e.target.value.replace(/\D/g, ''))}
          className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-[#0F2438] tabular-nums placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
        />

        {mobile.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onMobileChange('');
              onClearMobile?.();
            }}
            aria-label="Clear mobile number"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Floating Custom Country Code Popover */}
      <div
        role="listbox"
        aria-label="Country dialing codes"
        className={`glass-popover absolute top-[calc(100%+6px)] left-0 z-50 w-[228px] p-1.5 sm:right-0 sm:left-auto ${
          open ? 'is-open' : ''
        }`}
      >
        <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
          Country Code
        </div>
        <div className="max-h-[212px] space-y-0.5 overflow-y-auto pr-0.5">
          {AUTH_COUNTRIES.map((c, idx) => {
            const active = c.code === countryCode;
            const focused = idx === focusIdx;
            return (
              <button
                key={c.code}
                type="button"
                role="option"
                aria-selected={active}
                onMouseEnter={() => setFocusIdx(idx)}
                onClick={() => {
                  onCountryCodeChange(c.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                  active
                    ? 'border border-[#0F766E]/35 bg-[#0F766E]/10 font-bold text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200'
                    : focused
                      ? 'border border-transparent bg-[#EEF3F6] text-[#0F2438] dark:bg-white/[0.08] dark:text-white'
                      : 'border border-transparent text-[#334E68] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="rounded border border-[#D8E2E9] bg-[#EEF3F6] px-1.5 py-0.5 text-[9.5px] font-bold tracking-wider text-[#0F766E] dark:border-slate-700/70 dark:bg-slate-800/90 dark:text-teal-200">
                    {c.iso}
                  </span>
                  <span className="truncate font-medium">{c.name}</span>
                </span>
                <span className={`font-semibold tabular-nums ${active ? 'text-[#0F766E] dark:text-teal-300' : 'text-[#5A7288] dark:text-slate-400'}`}>
                  {c.code}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PasswordStrengthSectionProps {
  layout?: 'stacked' | 'split';
  passwordId: string;
  confirmId: string;
  password: string;
  confirmPassword: string;
  onPasswordChange: (val: string) => void;
  onConfirmChange: (val: string) => void;
  passwordPlaceholder?: string;
  confirmPlaceholder?: string;
  passwordInvalid?: boolean;
  confirmInvalid?: boolean;
}

export const PasswordStrengthSection: React.FC<PasswordStrengthSectionProps> = ({
  layout = 'stacked',
  passwordId,
  confirmId,
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmChange,
  passwordPlaceholder = 'Minimum 8 characters',
  confirmPlaceholder = 'Re-enter password',
  passwordInvalid = false,
  confirmInvalid = false,
}) => {
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const strength = evaluatePasswordStrength(password);

  const confirmHasText = confirmPassword.length > 0;
  const confirmMatches = confirmHasText && password === confirmPassword;
  const confirmMismatch = confirmHasText && password !== confirmPassword;

  const pillCls = (ok: boolean) =>
    `inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
      ok
        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/12 dark:text-emerald-200'
        : 'border-[#D8E2E9] bg-[#EEF3F6] text-[#5A7288] dark:border-slate-800 dark:bg-white/[0.03] dark:text-slate-400'
    }`;

  const dotCls = (ok: boolean) =>
    `h-1.5 w-1.5 rounded-full ${ok ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-slate-400 dark:bg-slate-600'}`;

  const passwordInputEl = (
    <div>
      <label htmlFor={passwordId} className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
        Password <span className="text-[#0F766E] dark:text-teal-400">*</span>
      </label>
      <div className={`input-shell flex items-center gap-1.5 px-3 ${passwordInvalid ? 'is-invalid' : ''}`}>
        <Lock className="mr-0.5 h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
        <input
          id={passwordId}
          name="password"
          type={showPass ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder={passwordPlaceholder}
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
        />
        {password.length > 0 && layout === 'stacked' && (
          <button
            type="button"
            onClick={() => onPasswordChange('')}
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
  );

  const confirmInputEl = (
    <div>
      <label htmlFor={confirmId} className="mb-1.5 block text-xs font-medium text-[#334E68] dark:text-slate-200">
        Confirm Password <span className="text-[#0F766E] dark:text-teal-400">*</span>
      </label>
      <div
        className={`input-shell flex items-center gap-1.5 px-3 ${
          confirmInvalid || confirmMismatch ? 'is-invalid' : confirmMatches ? 'is-valid' : ''
        }`}
      >
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-500" />
        <input
          id={confirmId}
          name="confirm_password"
          type={showConfirm ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder={confirmPlaceholder}
          value={confirmPassword}
          onChange={(e) => onConfirmChange(e.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-[#0F2438] placeholder-[#5A7288] focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
        />
        <button
          type="button"
          onClick={() => setShowConfirm((v) => !v)}
          aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
          aria-pressed={showConfirm}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {layout === 'stacked' && confirmHasText && (
        <div
          className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
            confirmMatches ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
          }`}
          aria-live="polite"
        >
          {confirmMatches ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
          <span>{confirmMatches ? 'Passwords match' : 'Passwords do not match'}</span>
        </div>
      )}
    </div>
  );

  const strengthMeterEl = (
    <>
      <div className="mt-2 flex items-center gap-2.5">
        <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((seg) => (
            <span
              key={seg}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                seg <= strength.score ? strength.activeSegClass : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>
        <span
          className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition-colors duration-200 ${strength.badgeClass}`}
        >
          {strength.badge}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <span className={pillCls(strength.lenOk)}>
            <span className={dotCls(strength.lenOk)} />
            8+ chars
          </span>
          <span className={pillCls(strength.upperOk)}>
            <span className={dotCls(strength.upperOk)} />
            Uppercase
          </span>
          <span className={pillCls(strength.numOk)}>
            <span className={dotCls(strength.numOk)} />
            Number
          </span>
          <span className={pillCls(strength.symOk)}>
            <span className={dotCls(strength.symOk)} />
            Symbol
          </span>
        </div>

        {layout === 'split' && confirmHasText && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
              confirmMatches ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
            }`}
            aria-live="polite"
          >
            {confirmMatches ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
            <span>{confirmMatches ? 'Match' : 'Mismatch'}</span>
          </span>
        )}
      </div>
    </>
  );

  if (layout === 'split') {
    return (
      <div className="pt-0.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {passwordInputEl}
          {confirmInputEl}
        </div>
        {strengthMeterEl}
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <div>
        {passwordInputEl}
        {strengthMeterEl}
      </div>
      {confirmInputEl}
    </div>
  );
};
