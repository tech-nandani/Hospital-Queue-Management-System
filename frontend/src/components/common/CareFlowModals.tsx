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
    return (
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Account Recovery"
      >
        <div className="glass-modal modal-pop w-full max-w-[420px] rounded-3xl p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <span
                className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                  isStaff ? 'text-[#0F2942] dark:text-sky-300' : 'text-[#0F766E] dark:text-teal-300'
                }`}
              >
                {isStaff ? 'STAFF IT RECOVERY' : 'ACCOUNT RECOVERY'}
              </span>
              <h2 className="mt-0.5 text-lg font-bold text-[#0F2438] dark:text-white">
                {isStaff ? 'Reset Staff Password' : 'Reset Your Password'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition hover:bg-[#E2EAF0] hover:text-[#0F2438] dark:border-slate-700/60 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {submitted ? (
            <div className="space-y-4 py-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-600/25 bg-emerald-50 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Check className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F2438] dark:text-white">
                  {isStaff ? 'Reset Request Logged' : 'Recovery Instructions Sent'}
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#334E68] dark:text-slate-300/90">
                  {isStaff ? 'Instructions have been queued for ' : 'If an account exists for '}
                  <span className="font-semibold text-[#0F766E] dark:text-teal-200">
                    {maskRecoveryIdentifier(identifier)}
                  </span>
                  {isStaff
                    ? '. For urgent shift lockouts, contact the Admin Desk.'
                    : ", you'll receive a reset link shortly."}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] px-3.5 py-2.5 text-xs dark:border-slate-700/70 dark:bg-slate-900/80">
                <span className="text-[#4E6478] dark:text-slate-400">
                  {isStaff ? 'IT Helpline: ' : 'Need help? '}
                  <strong className="text-[#0F2438] dark:text-white">1800-419-7890</strong>
                </span>
                <button
                  type="button"
                  onClick={() => callOrCopyNumber('1800-419-7890', 'CareFlow Helpline')}
                  className="rounded-lg border border-[#0F766E]/30 bg-[#0F766E]/10 px-2.5 py-1 font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/18 dark:border-teal-400/30 dark:bg-teal-400/10 dark:text-teal-300 dark:hover:bg-teal-400/20"
                >
                  Copy Helpline
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-10 w-full rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] text-xs font-semibold text-[#0F2438] transition hover:bg-[#E2EAF0] dark:border-slate-600/60 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/10"
              >
                {isStaff ? 'Back to Staff Sign In' : 'Back to Sign In'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-[12.5px] leading-relaxed text-[#4E6478] dark:text-slate-400">
                {isStaff
                  ? 'Enter your hospital email, mobile number, or staff license ID. Password resets for clinical accounts are verified with the Hospital IT Desk.'
                  : "Enter the email address or mobile number linked to your CareFlow patient account and we'll send recovery instructions."}
              </p>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#334E68] dark:text-slate-200">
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
                  className="dark-input h-11 w-full rounded-xl px-3.5 text-[13.5px]"
                />
              </div>
              {isStaff && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#0F2942]/18 bg-[#EEF3F6] p-3 text-[11.5px] dark:border-sky-400/25 dark:bg-sky-500/10">
                  <span className="text-[#334E68] dark:text-sky-200">
                    IT Desk: <strong className="text-[#0F2438] dark:text-white">support@hqm-health.org</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => emailOrCopy('support@hqm-health.org')}
                    className="shrink-0 rounded-lg border border-[#D8E2E9] bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] transition hover:bg-[#E2EAF0] dark:border-slate-700 dark:bg-white/[0.06] dark:text-teal-200 dark:hover:bg-white/12"
                  >
                    Copy
                  </button>
                </div>
              )}
              <button
                type="submit"
                className="cta-primary btn-sheen h-11 w-full rounded-xl text-[13.5px] font-semibold text-white transition"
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
        className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Help and Support"
      >
        <div className="glass-modal modal-pop relative w-full max-w-[456px] overflow-hidden rounded-3xl p-6">
          <div className="relative z-10">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300">
                  <Headphones className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold tracking-[0.16em] text-[#0F766E] uppercase dark:text-teal-300">
                    24/7 HOSPITAL DESK
                  </span>
                  <h2 className="mt-0.5 text-lg font-extrabold text-[#0F2438] dark:text-white">
                    Help &amp; Support
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition hover:bg-[#E2EAF0] hover:text-[#0F2438] dark:border-slate-700/60 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => callOrCopyNumber('1800-419-7890', 'CareFlow Helpline')}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3.5 text-left transition hover:border-[#0F766E]/45 hover:bg-[#0F766E]/[0.06] dark:border-slate-700/65 dark:bg-[#0D1621]/90 dark:hover:border-teal-400/50 dark:hover:bg-teal-500/[0.08]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0F2438] dark:text-white">
                      CareFlow 24/7 Helpline
                    </div>
                    <div className="text-xs font-semibold tabular-nums text-[#0F766E] dark:text-teal-300">
                      1800-419-7890
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-1 text-[10.5px] font-bold text-[#0F766E] transition group-hover:bg-[#0F766E]/18 dark:border-teal-400/30 dark:bg-teal-500/12 dark:text-teal-200 dark:group-hover:bg-teal-500/22">
                  Call / Copy
                </span>
              </button>

              <button
                type="button"
                onClick={() => callOrCopyNumber('108', 'Emergency Ambulance')}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 text-left transition hover:border-rose-300 hover:bg-rose-50 dark:border-rose-400/30 dark:bg-rose-500/[0.08] dark:hover:border-rose-400/60 dark:hover:bg-rose-500/[0.14]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-100 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-300">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-rose-950 dark:text-rose-100">
                      Ambulance / National SOS
                    </div>
                    <div className="text-xs font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                      108 / 112
                    </div>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-1 text-[10.5px] font-bold text-rose-800 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse dark:bg-rose-400" />
                  Urgent SOS
                </span>
              </button>

              <button
                type="button"
                onClick={() => emailOrCopy('support@hqm-health.org')}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3.5 text-left transition hover:border-[#0F2942]/35 hover:bg-[#EEF3F6] dark:border-slate-700/65 dark:bg-[#0D1621]/90 dark:hover:border-sky-400/50 dark:hover:bg-sky-500/[0.08]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#0F2942]/20 bg-[#0F2942]/8 text-[#0F2942] dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-300">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0F2438] dark:text-white">
                      Patient Care Email
                    </div>
                    <div className="truncate text-xs font-semibold text-[#0F2942] dark:text-sky-300">
                      support@hqm-health.org
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-[#0F2942]/20 bg-[#0F2942]/8 px-2.5 py-1 text-[10.5px] font-bold text-[#0F2942] transition group-hover:bg-[#0F2942]/15 dark:border-sky-400/30 dark:bg-sky-500/12 dark:text-sky-200 dark:group-hover:bg-sky-500/22">
                  Copy Email
                </span>
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] px-3.5 py-2.5 text-[11px] text-[#4E6478] dark:border-slate-800/90 dark:bg-[#0B131C]/90 dark:text-slate-400">
              <span>OPD Front Desk: 08:00 AM – 08:00 PM</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                Emergency 24&times;7
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-4 h-10 w-full rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] text-xs font-semibold text-[#0F2438] transition hover:bg-[#E2EAF0] dark:border-slate-600/60 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/12"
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
            <Headphones className="h-5 w-5 text-[#0F766E]" />
            <h2 className="text-lg font-extrabold text-[#0F2438]">Help & Support</h2>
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
            className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-[#0F766E]/40 hover:bg-[#0F766E]/[0.06]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#0F2438]">Patient Care Email</div>
              <div className="text-xs font-semibold text-[#0F766E]">support@hqm-health.org</div>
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
        className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Emergency Assistance"
      >
        <div className="glass-modal modal-pop relative w-full max-w-[430px] overflow-hidden rounded-3xl border-rose-300/80 p-6 dark:border-rose-400/35">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold tracking-[0.16em] text-rose-700 uppercase dark:text-rose-300">
                  CRITICAL TRIAGE
                </span>
                <h2 className="mt-0.5 text-lg font-extrabold text-[#0F2438] dark:text-white">
                  Emergency Assistance
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition hover:bg-[#E2EAF0] hover:text-[#0F2438] dark:border-slate-700/60 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-900 dark:border-rose-400/25 dark:bg-rose-500/[0.08] dark:text-rose-100/90">
            If you or someone near you has severe chest pain, trouble breathing, stroke symptoms, or
            heavy bleeding, contact emergency medical responders immediately.
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => callOrCopyNumber('108', 'Emergency Ambulance')}
              className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
            >
              Call 108
            </button>
            <button
              type="button"
              onClick={() => callOrCopyNumber('112', 'National SOS')}
              className="flex-1 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-800 transition hover:bg-rose-100 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
            >
              SOS &mdash; 112
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-3 h-10 w-full rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] text-xs font-semibold text-[#0F2438] transition hover:bg-[#E2EAF0] dark:border-slate-600/60 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/12"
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
        className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
        onClick={(e) => {
          if (e.target === e.currentTarget) onCancel();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="glass-modal modal-pop relative w-full max-w-[410px] overflow-hidden rounded-3xl p-6">
          <h3 className="text-lg font-extrabold text-[#0F2438] dark:text-white">{title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[#4E6478] dark:text-slate-300">
            {message}
          </p>
          <div className="mt-6 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] px-4 py-2 text-sm font-semibold text-[#334E68] transition hover:bg-[#E2EAF0] dark:border-slate-700/70 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-xl px-4 py-2 text-sm font-bold text-white transition ${
                destructive
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-[#0F766E] hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#0F766E]'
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
