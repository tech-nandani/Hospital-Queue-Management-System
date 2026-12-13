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
      badgeClass: 'border-slate-700/70 bg-slate-800/70 text-slate-400',
      activeSegClass: 'bg-slate-800',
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
      badgeClass: 'border-rose-400/35 bg-rose-500/12 text-rose-300',
      activeSegClass: 'bg-rose-400',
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
      badgeClass: 'border-amber-400/35 bg-amber-500/12 text-amber-300',
      activeSegClass: 'bg-amber-400',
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
      badgeClass: 'border-cyan-400/35 bg-cyan-500/12 text-cyan-200',
      activeSegClass: 'bg-cyan-400',
    };
  }
  return {
    score: 4,
    lenOk,
    upperOk,
    numOk,
    symOk,
    badge: 'Strong',
    badgeClass: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300',
    activeSegClass: 'bg-emerald-400',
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
      <label htmlFor={id} className="block text-xs font-medium text-slate-200 mb-1.5">
        {label} <span className="text-cyan-400">*</span>
      </label>
      <div className={`input-shell flex items-center pl-1.5 pr-2 ${open ? 'is-open' : ''} ${invalid ? 'is-invalid' : ''}`}>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label="Select country dialing code"
          onClick={() => setOpen((o) => !o)}
          onKeyDown={handleKeyDown}
          className="inline-flex items-center gap-1 h-8 px-2 rounded-lg hover:bg-white/[0.06] text-[12px] font-semibold text-cyan-200 tabular-nums transition shrink-0 focus:outline-none focus:bg-white/[0.08]"
        >
          <span>{countryCode}</span>
          <ChevronDown
            className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180 text-cyan-300' : ''}`}
          />
        </button>

        <span className="w-px h-5 bg-slate-700/75 mx-1.5 shrink-0" aria-hidden="true" />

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
          className="flex-1 min-w-0 bg-transparent border-0 text-[13px] tabular-nums text-slate-100 placeholder-slate-500 focus:outline-none"
        />

        {mobile.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onMobileChange('');
              onClearMobile?.();
            }}
            aria-label="Clear mobile number"
            className="flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Floating Custom Country Code Popover */}
      <div
        role="listbox"
        aria-label="Country dialing codes"
        className={`glass-popover absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+6px)] w-[228px] p-1.5 z-50 ${
          open ? 'is-open' : ''
        }`}
      >
        <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400">
          Country Code
        </div>
        <div className="space-y-0.5 max-h-[212px] overflow-y-auto pr-0.5">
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
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition ${
                  active
                    ? 'bg-cyan-400/15 border border-cyan-400/35 text-white'
                    : focused
                      ? 'bg-white/[0.08] border border-transparent text-white'
                      : 'border border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-700/70 text-[9.5px] font-bold tracking-wider text-cyan-200">
                    {c.iso}
                  </span>
                  <span className="font-medium truncate">{c.name}</span>
                </span>
                <span className={`tabular-nums font-semibold ${active ? 'text-cyan-300' : 'text-slate-400'}`}>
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
    `inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-medium transition-colors ${
      ok
        ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
        : 'bg-white/[0.03] border-slate-800 text-slate-400'
    }`;

  const dotCls = (ok: boolean) =>
    `w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]' : 'bg-slate-600'}`;

  const passwordInputEl = (
    <div>
      <label htmlFor={passwordId} className="block text-xs font-medium text-slate-200 mb-1.5">
        Password <span className="text-cyan-400">*</span>
      </label>
      <div className={`input-shell flex items-center gap-1.5 px-3 ${passwordInvalid ? 'is-invalid' : ''}`}>
        <Lock className="w-4 h-4 text-slate-500 shrink-0 mr-0.5" />
        <input
          id={passwordId}
          name="password"
          type={showPass ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder={passwordPlaceholder}
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          className="flex-1 min-w-0 bg-transparent border-0 text-[13px] text-slate-100 placeholder-slate-500 focus:outline-none"
        />
        {password.length > 0 && layout === 'stacked' && (
          <button
            type="button"
            onClick={() => onPasswordChange('')}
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
  );

  const confirmInputEl = (
    <div>
      <label htmlFor={confirmId} className="block text-xs font-medium text-slate-200 mb-1.5">
        Confirm Password <span className="text-cyan-400">*</span>
      </label>
      <div
        className={`input-shell flex items-center gap-1.5 px-3 ${
          confirmInvalid || confirmMismatch ? 'is-invalid' : confirmMatches ? 'is-valid' : ''
        }`}
      >
        <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
        <input
          id={confirmId}
          name="confirm_password"
          type={showConfirm ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder={confirmPlaceholder}
          value={confirmPassword}
          onChange={(e) => onConfirmChange(e.target.value)}
          className="flex-1 min-w-0 bg-transparent border-0 text-[13px] text-slate-100 placeholder-slate-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setShowConfirm((v) => !v)}
          aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
          aria-pressed={showConfirm}
          className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
        >
          {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {layout === 'stacked' && confirmHasText && (
        <div
          className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
            confirmMatches ? 'text-emerald-300' : 'text-rose-300'
          }`}
          aria-live="polite"
        >
          {confirmMatches ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
          <span>{confirmMatches ? 'Passwords match' : 'Passwords do not match'}</span>
        </div>
      )}
    </div>
  );

  const strengthMeterEl = (
    <>
      <div className="mt-2 flex items-center gap-2.5">
        <div className="flex-1 grid grid-cols-4 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((seg) => (
            <span
              key={seg}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                seg <= strength.score ? strength.activeSegClass : 'bg-slate-800'
              }`}
            />
          ))}
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold border whitespace-nowrap transition-colors duration-200 ${strength.badgeClass}`}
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
              confirmMatches ? 'text-emerald-300' : 'text-rose-300'
            }`}
            aria-live="polite"
          >
            {confirmMatches ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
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
