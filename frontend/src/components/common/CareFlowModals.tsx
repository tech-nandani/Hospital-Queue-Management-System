import { Check, CheckCircle2, Headphones, Mail, Phone, ShieldCheck, X, AlertTriangle } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';

function maskRecoveryIdentifier(val: string): string {
  const trimmed = val.trim();
  if (trimmed.includes('@')) {
    const [user, domain] = trimmed.split('@');
    const visible = user.slice(0, Math.min(2, user.length));
    return `${visible}${'*'.repeat(Math.max(2, user.length - 2))}@${domain}`;
  }
  const clean = trimmed.replace(/\s+/g, '');
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 2)}******${clean.slice(-2)}`;
}

export const ForgotPasswordModal: React.FC<{
  open: boolean;
  initialEmail?: string;
  isStaff?: boolean;
  variant?: 'light' | 'obsidian';
  onClose: () => void;
}> = ({ open, initialEmail = '', isStaff = false, variant = 'light', onClose }) => {
  const { callOrCopyNumber, emailOrCopy } = useToast();
  const [identifier, setIdentifier] = useState(initialEmail);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setIdentifier(initialEmail);
      setSubmitted(false);
    }
  }, [open, initialEmail]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) return;
    setSubmitted(true);
  };

  if (variant === 'obsidian') {
    const borderTint = isStaff ? 'border-indigo-400/30' : 'border-cyan-400/25';
    return (
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Account Recovery"
      >
        <div
          className={`modal-pop w-full max-w-[420px] rounded-3xl border ${borderTint} bg-[#091328]/97 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_28px_68px_-16px_rgba(0,0,0,0.90)]`}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <span
                className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                  isStaff ? 'text-indigo-300' : 'text-cyan-300'
                }`}
              >
                {isStaff ? 'STAFF IT RECOVERY' : 'ACCOUNT RECOVERY'}
              </span>
              <h2 className="mt-0.5 text-lg font-bold text-white">
                {isStaff ? 'Reset Staff Password' : 'Reset Your Password'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/60 bg-white/[0.05] text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {submitted ? (
            <div className="space-y-4 py-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                <Check className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {isStaff ? 'Reset Request Logged' : 'Recovery Instructions Sent'}
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-300/90">
                  {isStaff ? 'Instructions have been queued for ' : 'If an account exists for '}
                  <span className="font-semibold text-cyan-200">
                    {maskRecoveryIdentifier(identifier)}
                  </span>
                  {isStaff
                    ? '. For urgent shift lockouts, contact the Admin Desk.'
                    : ", you'll receive a reset link shortly."}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-700/70 bg-slate-900/80 px-3.5 py-2.5 text-xs">
                <span className="text-slate-400">
                  {isStaff ? 'IT Helpline: ' : 'Need help? '}
                  <strong className="text-white">1800-419-7890</strong>
                </span>
                <button
                  type="button"
                  onClick={() => callOrCopyNumber('1800-419-7890', 'CareFlow Helpline')}
                  className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 font-semibold text-cyan-300 transition hover:bg-cyan-400/20"
                >
                  Copy Helpline
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-10 w-full rounded-xl border border-slate-600/60 bg-white/[0.06] text-xs font-semibold text-white transition hover:bg-white/10"
              >
                {isStaff ? 'Back to Staff Sign In' : 'Back to Sign In'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-[12.5px] leading-relaxed text-slate-400">
                {isStaff
                  ? 'Enter your hospital email, mobile number, or staff license ID. Password resets for clinical accounts are verified with the Hospital IT Desk.'
                  : "Enter the email address or mobile number linked to your CareFlow patient account and we'll send recovery instructions."}
              </p>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-slate-200">
                  {isStaff ? 'Professional Email or Staff ID' : 'Email or Mobile Number'}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    isStaff ? 'priya.sharma@hospital.org' : 'you@example.com or +91 98765 43210'
                  }
                  className="h-11 w-full rounded-xl border border-slate-700/75 bg-[#060d1f]/90 px-3.5 text-[13.5px] text-white placeholder-slate-500 transition focus:border-cyan-400/75 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                />
              </div>
              {isStaff && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-400/25 bg-indigo-500/10 p-3 text-[11.5px]">
                  <span className="text-indigo-200">
                    IT Desk: <strong className="text-white">support@hqm-health.org</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => emailOrCopy('support@hqm-health.org')}
                    className="shrink-0 rounded-lg bg-white/[0.06] px-2 py-1 text-[11px] font-semibold text-cyan-200 transition hover:bg-white/12"
                  >
                    Copy
                  </button>
                </div>
              )}
              <button
                type="submit"
                className={`btn-sheen h-11 w-full rounded-xl border border-cyan-300/30 text-[13.5px] font-semibold text-white transition ${
                  isStaff
                    ? 'cta-primary cta-primary--indigo'
                    : 'bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 shadow-[0_10px_24px_-8px_rgba(34,211,238,0.5)] hover:brightness-110'
                }`}
              >
                {isStaff ? 'Request Password Reset' : 'Send Recovery Instructions'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account Recovery"
    >
      <div className="w-full max-w-[400px] rounded-[20px] bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
            <h2 className="text-lg font-extrabold text-[#0F172A]">Account Recovery</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-sm text-[#065F46]">
              <div className="mb-1 flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4" /> Recovery Instructions Ready
              </div>
              {isStaff ? (
                <p className="text-xs leading-relaxed">
                  Staff password resets for <strong>{identifier}</strong> are verified through
                  Hospital IT & Admin Desk. Contact the Admin Portal or call 1800-419-7890.
                </p>
              ) : (
                <p className="text-xs leading-relaxed">
                  For <strong>{identifier}</strong>, call CareFlow Patient Helpline{' '}
                  <strong>1800-419-7890</strong> or email{' '}
                  <strong>support@hqm-health.org</strong>, or sign in instantly using{' '}
                  <strong>Continue with Google</strong>.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#0F2740] py-2.5 text-sm font-bold text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[#64748B]">
              Enter your registered {isStaff ? 'staff email' : 'email or mobile number'} to view
              account recovery options.
            </p>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={isStaff ? 'Staff Email' : 'Email or Mobile Number'}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-bold text-white hover:bg-[#1D4ED8]"
              >
                Request Help
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export const HelpSupportModal: React.FC<{
  open: boolean;
  variant?: 'light' | 'obsidian';
  onClose: () => void;
}> = ({ open, variant = 'light', onClose }) => {
  const { callOrCopyNumber, emailOrCopy } = useToast();

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open) return null;

  if (variant === 'obsidian') {
    return (
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Help and Support"
      >
        <div className="modal-pop relative w-full max-w-[456px] overflow-hidden rounded-3xl border border-cyan-400/28 bg-[#091328]/96 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_28px_68px_-16px_rgba(0,0,0,0.92)]">
          {/* Top Shimmer Hairline */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/80 to-violet-400/65"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -top-20 -right-20 h-44 w-44 rounded-full bg-cyan-500/[0.08] blur-3xl"
            aria-hidden="true"
          />

          <div className="relative z-10">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-violet-400/35 bg-gradient-to-br from-violet-500/20 via-indigo-500/20 to-cyan-500/20 text-violet-300 shadow-[0_0_22px_rgba(139,92,246,0.28)]">
                  <Headphones className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold tracking-[0.16em] text-cyan-300 uppercase">
                    24/7 HOSPITAL DESK
                  </span>
                  <h2 className="mt-0.5 text-lg font-extrabold text-white">Help &amp; Support</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/60 bg-white/[0.05] text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => callOrCopyNumber('1800-419-7890', 'CareFlow Helpline')}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-700/65 bg-[#060d1f]/80 p-3.5 text-left transition hover:border-cyan-400/50 hover:bg-cyan-500/[0.08]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">CareFlow 24/7 Helpline</div>
                    <div className="text-xs font-semibold tabular-nums text-cyan-300">
                      1800-419-7890
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-cyan-400/30 bg-cyan-500/12 px-2.5 py-1 text-[10.5px] font-bold text-cyan-200 transition group-hover:bg-cyan-500/22">
                  Call / Copy
                </span>
              </button>

              <button
                type="button"
                onClick={() => callOrCopyNumber('108', 'Emergency Ambulance')}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/[0.08] p-3.5 text-left transition hover:border-rose-400/60 hover:bg-rose-500/[0.14]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/20 text-rose-300">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-rose-100">Ambulance / National SOS</div>
                    <div className="text-xs font-semibold tabular-nums text-rose-300">
                      108 / 112
                    </div>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-bold text-rose-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
                  Urgent SOS
                </span>
              </button>

              <button
                type="button"
                onClick={() => emailOrCopy('support@hqm-health.org')}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-700/65 bg-[#060d1f]/80 p-3.5 text-left transition hover:border-violet-400/50 hover:bg-violet-500/[0.08]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white">Patient Care Email</div>
                    <div className="truncate text-xs font-semibold text-violet-300">
                      support@hqm-health.org
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-violet-400/30 bg-violet-500/12 px-2.5 py-1 text-[10.5px] font-bold text-violet-200 transition group-hover:bg-violet-500/22">
                  Copy Email
                </span>
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#050c1d]/90 px-3.5 py-2.5 text-[11px] text-slate-400">
              <span>OPD Front Desk: 08:00 AM – 08:00 PM</span>
              <span className="font-semibold text-emerald-300">Emergency 24&times;7</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-4 h-10 w-full rounded-xl border border-slate-600/60 bg-white/[0.06] text-xs font-semibold text-white transition hover:bg-white/12"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Help and Support"
    >
      <div className="w-full max-w-[440px] rounded-[20px] bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Headphones className="h-5 w-5 text-[#7C5CFC]" />
            <h2 className="text-lg font-extrabold text-[#0F172A]">Help & Support</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => callOrCopyNumber('1800-419-7890', 'CareFlow Helpline')}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1D72FE]">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#0F172A]">CareFlow 24/7 Helpline</div>
              <div className="text-xs font-semibold text-[#1D72FE]">1800-419-7890</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => callOrCopyNumber('108', 'Emergency Ambulance')}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-rose-200 bg-rose-50/40 p-3.5 text-left transition hover:bg-rose-50"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-[#E11D48]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#9F1239]">Ambulance / National SOS</div>
              <div className="text-xs font-semibold text-[#E11D48]">108 / 112</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => emailOrCopy('support@hqm-health.org')}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-purple-300 hover:bg-purple-50/40"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-[#7C5CFC]">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#0F172A]">Patient Care Email</div>
              <div className="text-xs font-semibold text-[#7C5CFC]">support@hqm-health.org</div>
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-slate-100 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-200"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export const EmergencyModal: React.FC<{
  open: boolean;
  variant?: 'light' | 'obsidian';
  onClose: () => void;
}> = ({ open, variant = 'light', onClose }) => {
  const { callOrCopyNumber } = useToast();

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open) return null;

  if (variant === 'obsidian') {
    return (
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Emergency Assistance"
      >
        <div className="modal-pop relative w-full max-w-[430px] overflow-hidden rounded-3xl border border-rose-400/35 bg-[#091328]/96 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_28px_68px_-16px_rgba(0,0,0,0.92)]">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-rose-400/80 to-amber-400/60"
            aria-hidden="true"
          />
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/20 text-rose-300 shadow-[0_0_22px_rgba(244,63,94,0.28)]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold tracking-[0.16em] text-rose-300 uppercase">
                  CRITICAL TRIAGE
                </span>
                <h2 className="mt-0.5 text-lg font-extrabold text-white">Emergency Assistance</h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/60 bg-white/[0.05] text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] p-3.5 text-xs leading-relaxed text-rose-100/90">
            If you or someone near you has severe chest pain, trouble breathing, stroke symptoms, or
            heavy bleeding, contact emergency medical responders immediately.
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => callOrCopyNumber('108', 'Emergency Ambulance')}
              className="flex-1 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 px-4 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(244,63,94,0.45)] transition hover:brightness-110"
            >
              Call 108
            </button>
            <button
              type="button"
              onClick={() => callOrCopyNumber('112', 'National SOS')}
              className="flex-1 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25"
            >
              SOS &mdash; 112
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-3 h-10 w-full rounded-xl border border-slate-600/60 bg-white/[0.06] text-xs font-semibold text-white transition hover:bg-white/12"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Emergency Assistance"
    >
      <div className="w-full max-w-[420px] rounded-[20px] border border-rose-200 bg-white p-6 shadow-2xl">
        <div className="mb-3 flex items-center gap-2.5 text-[#E11D48]">
          <AlertTriangle className="h-6 w-6" />
          <h2 className="text-lg font-extrabold">Emergency Assistance</h2>
        </div>
        <p className="text-sm leading-relaxed text-slate-700">
          If you or someone near you has severe chest pain, trouble breathing, stroke symptoms, or
          heavy bleeding, contact emergency medical responders immediately.
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => callOrCopyNumber('108', 'Emergency Ambulance')}
            className="flex-1 rounded-xl bg-[#E11D48] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#BE123C]"
          >
            Call 108
          </button>
          <button
            type="button"
            onClick={() => callOrCopyNumber('112', 'National SOS')}
            className="flex-1 rounded-xl border border-[#FDA4AF] bg-rose-50 px-4 py-2.5 text-sm font-bold text-[#BE123C] hover:bg-rose-100"
          >
            SOS — 112
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-xl py-2 text-xs font-bold text-slate-500 hover:bg-slate-100"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  variant?: 'light' | 'obsidian';
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  variant = 'light',
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [open, onCancel]);

  if (!open) return null;

  if (variant === 'obsidian') {
    return (
      <div
        className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === e.currentTarget) onCancel();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-pop relative w-full max-w-[410px] overflow-hidden rounded-3xl border border-cyan-400/25 bg-[#091328]/96 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_28px_68px_-16px_rgba(0,0,0,0.92)]">
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${
              destructive ? 'via-rose-400/80' : 'via-cyan-400/75'
            } to-transparent`}
            aria-hidden="true"
          />
          <h3 className="text-lg font-extrabold text-white">{title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{message}</p>
          <div className="mt-6 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-slate-700/70 bg-white/[0.05] px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-xl px-4 py-2 text-sm font-bold text-white transition ${
                destructive
                  ? 'bg-gradient-to-r from-rose-500 to-red-600 shadow-[0_8px_22px_rgba(244,63,94,0.38)] hover:brightness-110'
                  : 'bg-gradient-to-r from-indigo-600 to-cyan-500 shadow-[0_8px_22px_rgba(56,189,248,0.34)] hover:brightness-110'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-900/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-[400px] rounded-[20px] bg-white p-6 shadow-2xl">
        <h3 className="text-lg font-extrabold text-[#0F172A]">{title}</h3>
        <p className="mt-2 text-sm text-[#64748B]">{message}</p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-sm font-bold text-white ${
              destructive ? 'bg-[#E11D48] hover:bg-[#BE123C]' : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
