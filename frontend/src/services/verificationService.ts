import { LocalStaffApplication, StaffApplicationStatus, StaffAuthResponse } from '../types/careflow';
import { apiClient, tokenStore } from './apiClient';

const STORAGE_KEYS = {
  applications: 'careflow_staff_applications',
  rememberedEmail: 'careflow_remembered_email',
  rememberedDoctorEmail: 'careflow_remembered_doctor_email',
  rememberedReceptionistEmail: 'careflow_remembered_receptionist_email',
};

const SEEDED_APPLICATIONS: LocalStaffApplication[] = [
  {
    id: 'seed_doc_priya',
    name: 'Dr. Priya Sharma',
    email: 'priya.sharma@hospital.org',
    mobile: '9876543210',
    password: 'DoctorPass123!',
    role: 'Doctor',
    department: 'General Medicine',
    medicalLicenseNumber: 'MH-DOC-2021-1042',
    degreeCertificate: 'MBBS_MD_PriyaSharma.pdf',
    identityProof: 'Aadhaar_PriyaSharma.pdf',
    registrationCertificate: 'MCI_Reg_1042.pdf',
    hospitalName: 'CareFlow General Hospital',
    city: 'Mumbai',
    status: 'approved',
  },
  {
    id: 'seed_rec_default',
    name: 'Ananya Verma',
    email: 'receptionist@hospital.org',
    mobile: '9876543211',
    password: 'ReceptionPass123!',
    role: 'Receptionist',
    department: 'General Medicine',
    medicalLicenseNumber: 'CF-REC-001',
    degreeCertificate: 'BSc_HospitalMgmt.pdf',
    identityProof: 'ID_AnanyaVerma.pdf',
    registrationCertificate: 'Staff_Order_001.pdf',
    hospitalName: 'CareFlow General Hospital',
    city: 'Mumbai',
    status: 'approved',
  },
];

function readApplications(): LocalStaffApplication[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.applications);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.applications, JSON.stringify(SEEDED_APPLICATIONS));
      return [...SEEDED_APPLICATIONS];
    }
    const parsed = JSON.parse(raw) as LocalStaffApplication[];
    const emails = new Set(parsed.map((a) => a.email.toLowerCase()));
    const merged = [...parsed];
    for (const seed of SEEDED_APPLICATIONS) {
      if (!emails.has(seed.email.toLowerCase())) {
        merged.push(seed);
      }
    }
    return merged;
  } catch {
    return [...SEEDED_APPLICATIONS];
  }
}

function saveApplications(list: LocalStaffApplication[]): void {
  localStorage.setItem(STORAGE_KEYS.applications, JSON.stringify(list));
}

export const verificationService = {
  getRememberedEmail: (): string => localStorage.getItem(STORAGE_KEYS.rememberedEmail) || '',

  setRememberedEmail: (email: string) => {
    localStorage.setItem(STORAGE_KEYS.rememberedEmail, email);
  },

  getAllApplications: (): LocalStaffApplication[] => readApplications(),

  getByStatus: (status: StaffApplicationStatus): LocalStaffApplication[] =>
    readApplications().filter((a) => a.status === status),

  updateStatus: (id: string, status: StaffApplicationStatus): LocalStaffApplication[] => {
    const list = readApplications().map((a) => (a.id === id ? { ...a, status } : a));
    saveApplications(list);
    return list;
  },

  submitApplication: async (input: {
    name: string;
    email: string;
    mobile: string;
    password: string;
    role: string;
    department: string;
    medicalLicenseNumber: string;
    degreeCertificate: string;
    identityProof: string;
    registrationCertificate: string;
    hospitalName: string;
    city: string;
  }): Promise<LocalStaffApplication> => {
    const list = readApplications();
    const newApp: LocalStaffApplication = {
      id: `app_${Date.now()}`,
      ...input,
      status: 'pending',
    };
    const filtered = list.filter((a) => a.email.toLowerCase() !== input.email.toLowerCase());
    saveApplications([newApp, ...filtered]);

    try {
      await apiClient.registerStaff({
        email: input.email,
        password: input.password,
        name: input.name,
        mobile: input.mobile,
        role: input.role,
        department: input.department,
        hospital_name: input.hospitalName || 'CareFlow Hospital',
        city: input.city || 'Mumbai',
      });
    } catch {
      // Offline local queue still stores pending application for admin approval
    }

    return newApp;
  },

  authenticateStaff: async (
    emailInput: string,
    password: string,
  ): Promise<{
    ok: boolean;
    status?: StaffApplicationStatus;
    error?: string;
    app?: LocalStaffApplication;
    backendStaff?: StaffAuthResponse['staff'];
  }> => {
    const normalized = emailInput.trim().toLowerCase();
    const list = readApplications();
    const localMatch = list.find(
      (a) =>
        (a.email.toLowerCase() === normalized || a.mobile === emailInput.trim()) &&
        a.password === password,
    );

    if (localMatch) {
      if (localMatch.status === 'pending') {
        return {
          ok: false,
          status: 'pending',
          error: 'Your account is still waiting for admin approval.',
        };
      }
      if (localMatch.status === 'rejected') {
        return {
          ok: false,
          status: 'rejected',
          error: 'Your professional verification was rejected.',
        };
      }

      try {
        const res = await apiClient.loginStaff({
          email: localMatch.email,
          password,
        });
        tokenStore.setStaffTokens(res.access, res.refresh);
        localStorage.setItem(STORAGE_KEYS.rememberedEmail, res.staff.email);
        return { ok: true, status: 'approved', app: localMatch, backendStaff: res.staff };
      } catch {
        // Still allow approved local fallback if offline
        localStorage.setItem(STORAGE_KEYS.rememberedEmail, localMatch.email);
        return { ok: true, status: 'approved', app: localMatch };
      }
    }

    // Fallback to backend authentication (covers newly approved or seeded accounts)
    try {
      const res = await apiClient.loginStaff({ email: normalized, password });
      tokenStore.setStaffTokens(res.access, res.refresh);
      localStorage.setItem(STORAGE_KEYS.rememberedEmail, res.staff.email);
      return {
        ok: true,
        status: 'approved',
        backendStaff: res.staff,
        app: {
          id: `staff_${res.staff.id}`,
          name: res.staff.name,
          email: res.staff.email,
          mobile: res.staff.mobile || '',
          password: '',
          role: res.staff.role,
          department: res.staff.department,
          medicalLicenseNumber: '',
          degreeCertificate: '',
          identityProof: '',
          registrationCertificate: '',
          hospitalName: res.staff.hospital_name || 'CareFlow Hospital',
          city: res.staff.city || 'Mumbai',
          status: 'approved',
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid credentials or account not found.';
      if (msg.toLowerCase().includes('pending')) {
        return { ok: false, status: 'pending', error: 'Your account is still waiting for admin approval.' };
      }
      return { ok: false, error: msg || 'Invalid credentials or account not found.' };
    }
  },

  validateAdminCredentials: (email: string, password: string): boolean =>
    email.trim().toLowerCase() === 'admin@hospital.com' && password === 'admin123',
};
