import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { GoogleOAuthConfig } from '../../types/careflow';
import type { RememberedPatientAccount } from '../../context/AuthContext';

export interface GoogleAccountSelectPayload {
  email?: string;
  name?: string;
  code?: string;
  id_token?: string;
  redirect_uri?: string;
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: {
      initCodeClient: (cfg: {
        client_id: string;
        scope: string;
        ux_mode?: 'popup' | 'redirect';
        redirect_uri?: string;
        callback: (resp: { code?: string; error?: string; error_description?: string }) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => { requestCode: () => void };
    };
  };
}

let gisScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is not available.'));
  }
  const win = window as unknown as { google?: GoogleIdentityGlobal };
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisScriptPromise) return gisScriptPromise;

  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      if ((window as unknown as { google?: GoogleIdentityGlobal }).google?.accounts?.oauth2) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisScriptPromise = null;
          reject(new Error('Unable to load Google Identity Services script.'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Unable to load Google Identity Services script.'));
    };
    document.head.appendChild(script);
  });

  return gisScriptPromise;
}

function formatNameFromEmail(email: string): string {
  const prefix = email.split('@')[0] || 'Google User';
  return prefix
    .split(/[._-]+/)
    .filter(Boolean)
    .map((s) => (s[0] ? s[0].toUpperCase() + s.slice(1) : ''))
    .join(' ');
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'CF'
  );
}

export const GoogleLogoIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const GoogleSignInButton: React.FC<{
  label: string;
  loading?: boolean;
  variant?: 'light' | 'obsidian';
  onClick: () => void;
}> = ({ label, loading = false, variant = 'light', onClick }) => (
  <button
    type="button"
    disabled={loading}
    onClick={onClick}
    className={
      variant === 'obsidian'
        ? 'flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#CBD8E1] bg-white px-4 text-sm font-semibold text-[#0F2438] shadow-xs transition hover:border-[#0F766E]/45 hover:bg-[#EEF3F6] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75 dark:border-slate-600/55 dark:bg-white/[0.04] dark:font-medium dark:text-slate-100 dark:hover:border-slate-500/75 dark:hover:bg-white/[0.08]'
        : 'flex h-[52px] w-full items-center justify-center gap-3 rounded-[14px] border border-[#CBD5E1] bg-white px-4 text-[14.5px] font-semibold text-[#0F172A] transition hover:border-[#94A3B8] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-75'
    }
  >
    {loading ? (
      <>
        <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" />
        <span>Connecting Google account...</span>
      </>
    ) : (
      <>
        <GoogleLogoIcon size={variant === 'obsidian' ? 18 : 20} />
        <span>{label}</span>
      </>
    )}
  </button>
);

interface GoogleAccountPickerModalProps {
  open: boolean;
  suggestedEmail?: string;
  savedAccounts?: RememberedPatientAccount[];
  onForgetAccount?: (email: string) => void;
  variant?: 'light' | 'obsidian';
  onClose: () => void;
  onSelect: (result: GoogleAccountSelectPayload) => void;
}

export const GoogleAccountPickerModal: React.FC<GoogleAccountPickerModalProps> = ({
  open,
  suggestedEmail = '',
  savedAccounts = [],
  onForgetAccount,
  variant = 'light',
  onClose,
  onSelect,
}) => {
  const hasSuggested = suggestedEmail.includes('@');
  const [useCustom, setUseCustom] = useState(!hasSuggested);
  const [quickLinkOpen, setQuickLinkOpen] = useState(false);
  const [email, setEmail] = useState(hasSuggested ? suggestedEmail : '');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [oauthError, setOauthError] = useState('');
  const [oauthBusy, setOauthBusy] = useState(false);
  const [config, setConfig] = useState<GoogleOAuthConfig | null>(null);

  const accountsToShow = useMemo<RememberedPatientAccount[]>(() => {
    const seen = new Set<string>();
    const list: RememberedPatientAccount[] = [];

    for (const acc of savedAccounts) {
      const clean = (acc.email || '').trim().toLowerCase();
      if (!clean || !clean.includes('@') || seen.has(clean)) continue;
      seen.add(clean);
      list.push({
        email: acc.email.trim(),
        name: (acc.name || '').trim() || formatNameFromEmail(acc.email),
        provider: acc.provider || 'password',
        lastUsedAt: acc.lastUsedAt || '',
      });
    }

    if (hasSuggested && !seen.has(suggestedEmail.trim().toLowerCase())) {
      list.push({
        email: suggestedEmail.trim(),
        name: formatNameFromEmail(suggestedEmail),
        provider: 'password',
        lastUsedAt: '',
      });
    }

    if (list.length === 0) {
      list.push({
        email: 'patient.demo@gmail.com',
        name: 'Demo Patient',
        provider: 'google',
        lastUsedAt: '',
      });
    }

    return list;
  }, [savedAccounts, hasSuggested, suggestedEmail]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setOauthError('');
    setOauthBusy(false);
    setUseCustom(false);
    setQuickLinkOpen(false);
    apiClient
      .getGoogleOAuthConfig()
      .then((cfg) => {
        setConfig(cfg);
        if (cfg.configured && cfg.client_id) {
          loadGoogleIdentityScript().catch(() => undefined);
        }
      })
      .catch(() => setConfig(null));
  }, [open, suggestedEmail]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const formattedSuggestedName = accountsToShow[0]?.name || 'Google User';

  const handleRealGoogleOAuth = async () => {
    if (!config?.configured || !config?.client_id) {
      setQuickLinkOpen(true);
      setUseCustom(true);
      return;
    }

    setOauthError('');
    setOauthBusy(true);
    try {
      await loadGoogleIdentityScript();
      const win = window as unknown as { google?: GoogleIdentityGlobal };
      const oauth2 = win.google?.accounts?.oauth2;
      if (!oauth2) {
        throw new Error('Google Identity Services could not initialize.');
      }

      const client = oauth2.initCodeClient({
        client_id: config.client_id,
        scope: 'openid email profile',
        ux_mode: 'popup',
        callback: (resp) => {
          setOauthBusy(false);
          if (resp.code) {
            onSelect({ code: resp.code, redirect_uri: 'postmessage' });
            return;
          }
          setOauthError(
            resp.error_description ||
              resp.error ||
              'Google sign-in was cancelled. Select a saved account or use Quick Account Link below.',
          );
        },
        error_callback: (err) => {
          setOauthBusy(false);
          setOauthError(
            err?.message ||
              'Popup was blocked or localhost origin is pending in Google Cloud Console. Use a saved account, Redirect OAuth, or Quick Account Link below.',
          );
          setQuickLinkOpen(true);
        },
      });
      client.requestCode();
    } catch (err) {
      setOauthBusy(false);
      setOauthError(
        err instanceof Error
          ? `${err.message} You can still select a saved account or use Quick Account Link below.`
          : 'Unable to open Google sign-in popup.',
      );
      setQuickLinkOpen(true);
    }
  };

  const handleRedirectOAuth = () => {
    if (!config?.configured || !config?.client_id) return;
    const redirectUri = `${window.location.origin}/patient/login`;
    const authUrl =
      'https://accounts.google.com/o/oauth2/v2/auth?' +
      new URLSearchParams({
        client_id: config.client_id,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        prompt: 'select_account',
      }).toString();
    window.location.assign(authUrl);
  };

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@') || !cleaned.includes('.')) {
      setError('Please enter a valid Gmail / Google address.');
      return;
    }
    onSelect({ email: cleaned, name: name.trim() || undefined });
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
        aria-label="Continue with Google"
      >
        <div className="glass-modal modal-pop w-full max-w-[420px] rounded-3xl p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] dark:border-slate-700/70 dark:bg-white/[0.05]">
                <GoogleLogoIcon size={20} />
              </div>
              <div>
                <h2 className="text-base font-bold leading-tight text-[#0F2438] dark:text-white">
                  Continue with Google
                </h2>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-emerald-600/25 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/12 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                  {config?.configured ? 'OAuth 2.0 Ready' : 'OAuth Ready'}
                </span>
              </div>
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

          <div className="mb-2 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#4E6478] dark:text-slate-400">
            <span>Choose an account</span>
            {savedAccounts.length > 0 && (
              <span className="text-[10px] font-semibold tracking-normal text-[#0F766E] normal-case dark:text-teal-300">
                Previously used
              </span>
            )}
          </div>

          <div className="max-h-[210px] space-y-2 overflow-y-auto pr-0.5">
            {accountsToShow.map((acc) => {
              const initials = getInitials(acc.name);
              const canRemove = savedAccounts.some(
                (s) => s.email.toLowerCase() === acc.email.toLowerCase(),
              );
              return (
                <div
                  key={acc.email}
                  className="group relative flex items-center gap-2 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-1 transition hover:border-[#0F766E]/45 hover:bg-[#0F766E]/[0.06] dark:border-slate-700/70 dark:bg-white/[0.04] dark:hover:border-teal-400/40 dark:hover:bg-teal-400/10"
                >
                  <button
                    type="button"
                    onClick={() => onSelect({ email: acc.email, name: acc.name })}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-xs font-extrabold text-white dark:bg-[#0D9488]">
                      {initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13.5px] font-semibold text-[#0F2438] dark:text-white">
                          {acc.name}
                        </span>
                        {acc.provider === 'google' && (
                          <span className="rounded border border-[#0F766E]/25 bg-[#0F766E]/10 px-1.5 py-0.2 text-[9px] font-bold text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200">
                            Google
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-[12px] text-[#4E6478] dark:text-slate-400">
                        {acc.email}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#647B8F] transition group-hover:translate-x-0.5 group-hover:text-[#0F766E] dark:text-slate-400 dark:group-hover:text-teal-300" />
                  </button>

                  {canRemove && onForgetAccount && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onForgetAccount(acc.email);
                      }}
                      title={`Remove saved account ${acc.email}`}
                      aria-label={`Remove ${acc.email}`}
                      className="mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#647B8F] transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {config?.configured && config?.client_id && (
            <button
              type="button"
              disabled={oauthBusy}
              onClick={handleRealGoogleOAuth}
              className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] px-3.5 text-xs font-semibold text-[#0F2438] transition hover:border-[#0F766E]/45 hover:bg-[#0F766E]/8 disabled:opacity-60 dark:border-slate-600/70 dark:bg-white/[0.06] dark:text-white dark:hover:border-teal-400/50 dark:hover:bg-teal-400/10"
            >
              {oauthBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F766E] dark:text-teal-300" />
                  <span>Waiting for Google...</span>
                </>
              ) : (
                <>
                  <GoogleLogoIcon size={15} />
                  <span>Use another Google account (OAuth 2.0)</span>
                </>
              )}
            </button>
          )}

          {oauthError && (
            <div className="mt-3 rounded-xl border border-amber-600/30 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/10 dark:text-amber-200">
              <div>{oauthError}</div>
              {config?.configured && config?.client_id && (
                <button
                  type="button"
                  onClick={handleRedirectOAuth}
                  className="mt-1.5 font-bold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59] dark:text-teal-300 dark:hover:text-teal-200"
                >
                  Try full-page Google OAuth redirect instead
                </button>
              )}
            </div>
          )}

          <div className="mt-4 border-t border-[#D8E2E9] pt-4 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => {
                setQuickLinkOpen((v) => !v);
                setError('');
              }}
              className="flex w-full items-center justify-between text-[12.5px] font-semibold text-[#334E68] transition hover:text-[#0F766E] dark:text-slate-300 dark:hover:text-teal-300"
            >
              <span>Quick Account Link</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  quickLinkOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={`collapsible-wrap mt-3 ${quickLinkOpen ? '' : 'is-collapsed'}`}>
              <div className="collapsible-inner">
                <form onSubmit={handleSubmitCustom} className="space-y-3 pt-1">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                    placeholder="Google email address"
                    className="dark-input h-10 w-full rounded-xl px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="dark-input h-10 w-full rounded-xl px-3 text-xs"
                  />
                  {error && (
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="cta-primary flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-white transition"
                  >
                    Link &amp; Continue
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Continue with Google"
    >
      <div className="w-full max-w-[430px] overflow-hidden rounded-[22px] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <GoogleLogoIcon size={22} />
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A]">Choose an account</h2>
              <p className="text-xs text-[#64748B]">to continue to CareFlow Hospital</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {/* OAuth Status Banner */}
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              config?.configured
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'
            }`}
          >
            {config?.configured ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>
              {config?.configured
                ? 'Google OAuth 2.0 keys active'
                : 'Quick Google Email Link • Add OAuth Client ID & Secret when ready'}
            </span>
          </div>

          {!useCustom ? (
            <div className="space-y-3">
              {accountsToShow.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => onSelect({ email: acc.email, name: acc.name })}
                  className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-[#2563EB] hover:bg-blue-50/40"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1976D2] text-sm font-extrabold text-white">
                    {getInitials(acc.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-[#0F172A]">{acc.name}</div>
                    <div className="truncate text-xs text-[#64748B]">{acc.email}</div>
                  </div>
                </button>
              ))}

              {config?.configured && config?.client_id && (
                <button
                  type="button"
                  disabled={oauthBusy}
                  onClick={handleRealGoogleOAuth}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-[#0F172A] hover:bg-slate-50"
                >
                  <GoogleLogoIcon size={16} />
                  <span>{oauthBusy ? 'Waiting for Google...' : 'Sign in with Google (OAuth 2.0)'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setUseCustom(true);
                  setEmail('');
                }}
                className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-[#2563EB] hover:bg-slate-50"
              >
                Use another Google account ({formattedSuggestedName ? 'Custom email' : 'Enter email'})
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitCustom} className="space-y-3.5">
              <button
                type="button"
                onClick={() => setUseCustom(false)}
                className="text-xs font-bold text-[#2563EB] hover:underline"
              >
                &larr; Back to saved accounts
              </button>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Gmail / Google Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="yourname@gmail.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Full Name (Optional)
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Riya Patel"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#2563EB]"
                />
              </div>
              {error && <p className="text-xs font-semibold text-[#DC2626]">{error}</p>}
              <button
                type="submit"
                className="w-full rounded-xl bg-[#2563EB] py-3 text-sm font-bold text-white hover:bg-[#1D4ED8]"
              >
                Continue with this Account
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
