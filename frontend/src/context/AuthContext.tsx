import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { PatientProfile, StaffUser } from '../types/careflow';
import { apiClient, tokenStore } from '../services/apiClient';
import { verificationService } from '../services/verificationService';

const PATIENT_PROFILE_KEY = 'careflow_patient_profile';
const PATIENT_REMEMBERED_EMAIL_KEY = 'careflow_remembered_patient_email';
const PATIENT_REMEMBERED_ACCOUNTS_KEY = 'careflow_remembered_patient_accounts';
const STAFF_USER_KEY = 'careflow_staff_user';
const ADMIN_AUTH_KEY = 'careflow_admin_authenticated';

export interface RememberedPatientAccount {
  email: string;
  name: string;
  provider: 'google' | 'password';
  lastUsedAt: string;
}

export interface ActiveStaffSession {
  id: number;
  name: string;
  email: string;
  role: string;
  department: string;
}

interface AuthContextValue {
  patient: PatientProfile | null;
  rememberedPatientEmail: string;
  rememberedAccounts: RememberedPatientAccount[];
  rememberAccount: (entry: { email: string; name?: string; provider?: 'google' | 'password' }) => void;
  forgetRememberedAccount: (email: string) => void;
  staff: ActiveStaffSession | null;
  isAdmin: boolean;
  loginPatient: (email: string, password: string) => Promise<PatientProfile>;
  loginPatientGoogle: (payload: {
    email?: string;
    name?: string;
    google_id?: string;
    id_token?: string;
    code?: string;
    redirect_uri?: string;
  }) => Promise<PatientProfile>;
  refreshPatientProfile: () => Promise<PatientProfile | null>;
  updatePatientLocal: (profile: PatientProfile) => void;
  logoutPatient: () => void;
  loginStaff: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string; staff?: ActiveStaffSession }>;
  logoutStaff: () => void;
  loginAdmin: (email: string, password: string) => boolean;
  logoutAdmin: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function formatNameFromEmail(email: string): string {
  const prefix = email.split('@')[0] || 'CareFlow Patient';
  return prefix
    .split(/[._-]+/)
    .filter(Boolean)
    .map((s) => (s[0] ? s[0].toUpperCase() + s.slice(1) : ''))
    .join(' ');
}

function readInitialRememberedAccounts(): RememberedPatientAccount[] {
  const stored = readStoredJson<RememberedPatientAccount[]>(PATIENT_REMEMBERED_ACCOUNTS_KEY);
  const cleanList = Array.isArray(stored)
    ? stored.filter((item) => item && typeof item.email === 'string' && item.email.includes('@'))
    : [];
  const legacyEmail = (localStorage.getItem(PATIENT_REMEMBERED_EMAIL_KEY) || '').trim();
  if (
    legacyEmail &&
    legacyEmail.includes('@') &&
    !cleanList.some((item) => item.email.toLowerCase() === legacyEmail.toLowerCase())
  ) {
    cleanList.push({
      email: legacyEmail,
      name: formatNameFromEmail(legacyEmail),
      provider: 'password',
      lastUsedAt: new Date().toISOString(),
    });
  }
  return cleanList;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [patient, setPatient] = useState<PatientProfile | null>(() => {
    if (!tokenStore.getPatientAccess()) return null;
    return readStoredJson<PatientProfile>(PATIENT_PROFILE_KEY);
  });
  const [rememberedPatientEmail, setRememberedPatientEmail] = useState<string>(
    () => localStorage.getItem(PATIENT_REMEMBERED_EMAIL_KEY) || '',
  );
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedPatientAccount[]>(
    readInitialRememberedAccounts,
  );
  const [staff, setStaff] = useState<ActiveStaffSession | null>(() =>
    readStoredJson<ActiveStaffSession>(STAFF_USER_KEY),
  );
  const [isAdmin, setIsAdmin] = useState<boolean>(
    () => localStorage.getItem(ADMIN_AUTH_KEY) === '1',
  );
  const patientRef = useRef<PatientProfile | null>(patient);
  patientRef.current = patient;
  const refreshInFlightRef = useRef<Promise<PatientProfile | null> | null>(null);

  const rememberAccount = useCallback(
    (entry: { email: string; name?: string; provider?: 'google' | 'password' }) => {
      const cleanEmail = entry.email.trim();
      if (!cleanEmail || !cleanEmail.includes('@')) return;
      const cleanName = (entry.name || '').trim() || formatNameFromEmail(cleanEmail);
      const nextEntry: RememberedPatientAccount = {
        email: cleanEmail,
        name: cleanName,
        provider: entry.provider || 'password',
        lastUsedAt: new Date().toISOString(),
      };
      localStorage.setItem(PATIENT_REMEMBERED_EMAIL_KEY, cleanEmail);
      setRememberedPatientEmail(cleanEmail);
      setRememberedAccounts((prev) => {
        const filtered = prev.filter(
          (item) => item.email.toLowerCase() !== cleanEmail.toLowerCase(),
        );
        const updated = [nextEntry, ...filtered].slice(0, 6);
        localStorage.setItem(PATIENT_REMEMBERED_ACCOUNTS_KEY, JSON.stringify(updated));
        return updated;
      });
    },
    [],
  );

  const forgetRememberedAccount = useCallback((email: string) => {
    const clean = email.trim().toLowerCase();
    setRememberedAccounts((prev) => {
      const updated = prev.filter((item) => item.email.toLowerCase() !== clean);
      localStorage.setItem(PATIENT_REMEMBERED_ACCOUNTS_KEY, JSON.stringify(updated));
      const nextPrimary = updated[0]?.email || '';
      if (nextPrimary) {
        localStorage.setItem(PATIENT_REMEMBERED_EMAIL_KEY, nextPrimary);
      } else {
        localStorage.removeItem(PATIENT_REMEMBERED_EMAIL_KEY);
      }
      setRememberedPatientEmail(nextPrimary);
      return updated;
    });
  }, []);

  const persistPatient = useCallback(
    (
      profile: PatientProfile,
      access: string,
      refresh: string,
      provider: 'google' | 'password' = 'password',
    ) => {
      tokenStore.setPatientTokens(access, refresh);
      localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify(profile));
      setPatient(profile);
      rememberAccount({ email: profile.email, name: profile.name, provider });
    },
    [rememberAccount],
  );

  const loginPatient = useCallback(
    async (email: string, password: string): Promise<PatientProfile> => {
      const res = await apiClient.loginPatient({ email: email.trim(), password });
      persistPatient(res.patient, res.access, res.refresh, 'password');
      return res.patient;
    },
    [persistPatient],
  );

  const loginPatientGoogle = useCallback(
    async (payload: {
      email?: string;
      name?: string;
      google_id?: string;
      id_token?: string;
      code?: string;
      redirect_uri?: string;
    }): Promise<PatientProfile> => {
      const res = await apiClient.loginWithGoogle(payload);
      persistPatient(res.patient, res.access, res.refresh, 'google');
      return res.patient;
    },
    [persistPatient],
  );

  const refreshPatientProfile = useCallback(async (): Promise<PatientProfile | null> => {
    if (!tokenStore.getPatientAccess()) return null;
    if (refreshInFlightRef.current) return refreshInFlightRef.current;

    const pending = (async () => {
      try {
        const profile = await apiClient.getPatientProfile();
        localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify(profile));
        setPatient(profile);
        return profile;
      } catch {
        return patientRef.current;
      } finally {
        refreshInFlightRef.current = null;
      }
    })();

    refreshInFlightRef.current = pending;
    return pending;
  }, []);

  const updatePatientLocal = useCallback((profile: PatientProfile) => {
    localStorage.setItem(PATIENT_PROFILE_KEY, JSON.stringify(profile));
    setPatient(profile);
  }, []);

  const logoutPatient = useCallback(() => {
    tokenStore.clearPatientTokens();
    localStorage.removeItem(PATIENT_PROFILE_KEY);
    setPatient(null);
  }, []);

  const loginStaff = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<{ ok: boolean; error?: string; staff?: ActiveStaffSession }> => {
      const result = await verificationService.authenticateStaff(email, password);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      const b: StaffUser | undefined = result.backendStaff;
      const session: ActiveStaffSession = {
        id: b?.id || 1,
        name: b?.name || result.app?.name || 'Staff Member',
        email: b?.email || result.app?.email || email,
        role: b?.role || result.app?.role || 'Doctor',
        department: b?.department || result.app?.department || 'General Medicine',
      };
      localStorage.setItem(STAFF_USER_KEY, JSON.stringify(session));
      setStaff(session);
      return { ok: true, staff: session };
    },
    [],
  );

  const logoutStaff = useCallback(() => {
    tokenStore.clearStaffTokens();
    localStorage.removeItem(STAFF_USER_KEY);
    setStaff(null);
  }, []);

  const loginAdmin = useCallback((email: string, password: string): boolean => {
    const valid = verificationService.validateAdminCredentials(email, password);
    if (valid) {
      localStorage.setItem(ADMIN_AUTH_KEY, '1');
      setIsAdmin(true);
    }
    return valid;
  }, []);

  const logoutAdmin = useCallback(() => {
    localStorage.removeItem(ADMIN_AUTH_KEY);
    setIsAdmin(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        patient,
        rememberedPatientEmail,
        rememberedAccounts,
        rememberAccount,
        forgetRememberedAccount,
        staff,
        isAdmin,
        loginPatient,
        loginPatientGoogle,
        refreshPatientProfile,
        updatePatientLocal,
        logoutPatient,
        loginStaff,
        logoutStaff,
        loginAdmin,
        logoutAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
