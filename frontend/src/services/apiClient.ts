import {
  API_BASE_URL,
  AIChatHistoryMessage,
  AIChatResponse,
  AIFeedbackLog,
  AIMetricsResponse,
  Appointment,
  AppointmentQueueStatus,
  AuthTokenResponse,
  ConsultationContext,
  Department,
  Doctor,
  DoctorAnalyticsData,
  DoctorAvailabilityItem,
  DoctorPatientsResponse,
  DoctorScheduleData,
  GlobalSearchResponse,
  GoogleOAuthConfig,
  MedicalRecordsResponse,
  NotificationItem,
  OccupiedSlotsResponse,
  PatientProfile,
  PublicQueueBoardResponse,
  ReceptionistDashboardData,
  RecordVitalsResponse,
  StaffApplicationRecord,
  StaffAuthResponse,
} from '../types/careflow';
import { to24HourTime } from '../utils/dateTime';

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status = 500, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function extractErrorMessage(data: unknown, fallback = 'Request failed'): string {
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === 'string' && record.detail.trim()) {
      return record.detail;
    }
    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error;
    }
    for (const value of Object.values(record)) {
      if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'string') {
        return value[0];
      }
      if (typeof value === 'string' && value.trim()) {
        return value;
      }
    }
  }
  return fallback;
}

const TOKEN_STORAGE = {
  patientAccess: 'careflow_patient_access',
  patientRefresh: 'careflow_patient_refresh',
  staffAccess: 'careflow_staff_access',
  staffRefresh: 'careflow_staff_refresh',
};

function buildUrl(path: string, query?: Record<string, string | number | boolean | undefined | null>): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${cleanPath}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && String(v) !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }
  return url.toString();
}

export const tokenStore = {
  getPatientAccess: () => localStorage.getItem(TOKEN_STORAGE.patientAccess) || '',
  getPatientRefresh: () => localStorage.getItem(TOKEN_STORAGE.patientRefresh) || '',
  setPatientTokens: (access: string, refresh?: string) => {
    localStorage.setItem(TOKEN_STORAGE.patientAccess, access);
    if (refresh) localStorage.setItem(TOKEN_STORAGE.patientRefresh, refresh);
  },
  clearPatientTokens: () => {
    localStorage.removeItem(TOKEN_STORAGE.patientAccess);
    localStorage.removeItem(TOKEN_STORAGE.patientRefresh);
  },
  getStaffAccess: () => localStorage.getItem(TOKEN_STORAGE.staffAccess) || '',
  getStaffRefresh: () => localStorage.getItem(TOKEN_STORAGE.staffRefresh) || '',
  setStaffTokens: (access: string, refresh?: string) => {
    localStorage.setItem(TOKEN_STORAGE.staffAccess, access);
    if (refresh) localStorage.setItem(TOKEN_STORAGE.staffRefresh, refresh);
  },
  clearStaffTokens: () => {
    localStorage.removeItem(TOKEN_STORAGE.staffAccess);
    localStorage.removeItem(TOKEN_STORAGE.staffRefresh);
  },
};

type AuthScope = 'none' | 'patient' | 'staff';

async function refreshJwtAccess(refreshToken: string): Promise<string | null> {
  if (!refreshToken) return null;
  const apiRoot = API_BASE_URL.replace(/\/api\/patient\/?$/, '');
  try {
    const res = await fetch(`${apiRoot}/api/auth/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: refreshToken }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { access?: string };
    return json.access || null;
  } catch {
    return null;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined | null>;
    auth?: AuthScope;
    token?: string;
  } = {},
): Promise<T> {
  const { method = 'GET', body, query, auth = 'none', token } = options;
  const getActiveToken = (): string => {
    if (token) return token;
    if (auth === 'patient') return tokenStore.getPatientAccess();
    if (auth === 'staff') return tokenStore.getStaffAccess();
    return '';
  };

  const execute = async (bearer: string): Promise<Response> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (bearer) {
      headers.Authorization = `Bearer ${bearer}`;
    }
    return fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  };

  let res = await execute(getActiveToken());

  if (res.status === 401 && !token && (auth === 'patient' || auth === 'staff')) {
    const refresh =
      auth === 'patient' ? tokenStore.getPatientRefresh() : tokenStore.getStaffRefresh();
    const newAccess = await refreshJwtAccess(refresh);
    if (newAccess) {
      if (auth === 'patient') tokenStore.setPatientTokens(newAccess);
      else tokenStore.setStaffTokens(newAccess);
      res = await execute(newAccess);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const rawText = await res.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  if (!res.ok) {
    throw new ApiError(
      extractErrorMessage(parsed, `Request failed (${res.status})`),
      res.status,
      parsed,
    );
  }

  return parsed as T;
}

export const apiClient = {
  // ---------------- Auth & Profile ----------------
  registerPatient: (payload: {
    name: string;
    email: string;
    mobile: string;
    password: string;
    date_of_birth?: string | null;
    gender?: string;
    address?: string;
  }) => request<AuthTokenResponse>('/auth/register/', { method: 'POST', body: payload }),

  loginPatient: (payload: { email: string; password: string }) =>
    request<AuthTokenResponse>('/auth/login/', { method: 'POST', body: payload }),

  getGoogleOAuthConfig: () => request<GoogleOAuthConfig>('/auth/google/config/'),

  loginWithGoogle: (payload: {
    email?: string;
    name?: string;
    google_id?: string;
    id_token?: string;
    code?: string;
    redirect_uri?: string;
    mobile?: string;
  }) => request<AuthTokenResponse>('/auth/google/', { method: 'POST', body: payload }),

  getPatientProfile: (token?: string) =>
    request<PatientProfile>('/profile/', { auth: 'patient', token }),

  updatePatientProfile: (payload: Partial<PatientProfile>, token?: string) =>
    request<PatientProfile>('/profile/', { method: 'PATCH', body: payload, auth: 'patient', token }),

  loginStaff: (payload: { email: string; password: string }) =>
    request<StaffAuthResponse>('/auth/staff-login/', { method: 'POST', body: payload }),

  registerStaff: (payload: {
    email: string;
    password: string;
    name?: string;
    mobile?: string;
    role?: string;
    department?: string;
    qualification?: string;
    specialty?: string;
    hospital_name?: string;
    city?: string;
  }) => request<StaffAuthResponse>('/auth/staff-register/', { method: 'POST', body: payload }),

  // ---------------- Departments & Doctors ----------------
  getDepartments: () => request<Department[]>('/departments/'),

  getDoctors: (departmentId?: number) =>
    request<Doctor[]>('/doctors/', { query: { department: departmentId } }),

  getOccupiedSlots: (params: { date: string; doctor?: number; department?: number | string }) =>
    request<OccupiedSlotsResponse>('/appointments/occupied_slots/', { query: params }),

  // ---------------- Patient Appointments ----------------
  getPatientAppointments: (token?: string) =>
    request<Appointment[]>('/appointments/', { auth: 'patient', token }),

  bookAppointment: (
    payload: {
      doctor: number;
      appointment_date: string;
      appointment_time: string;
      priority?: string;
      reason?: string;
    },
    token?: string,
  ) =>
    request<Appointment>('/appointments/', {
      method: 'POST',
      body: { ...payload, appointment_time: to24HourTime(payload.appointment_time) },
      auth: 'patient',
      token,
    }),

  bookStaffAppointment: (payload: {
    doctor: number;
    patient: number;
    appointment_date: string;
    appointment_time: string;
    priority?: string;
    reason?: string;
  }) =>
    request<Appointment>('/appointments/', {
      method: 'POST',
      query: { for_staff: 'true' },
      body: { ...payload, appointment_time: to24HourTime(payload.appointment_time) },
      auth: 'staff',
    }),

  cancelAppointment: (id: number, scope: AuthScope = 'patient') =>
    request<Appointment>(`/appointments/${id}/cancel/`, { method: 'POST', auth: scope }),

  rescheduleAppointment: (
    id: number,
    payload: { appointment_date: string; appointment_time: string },
    scope: AuthScope = 'patient',
  ) =>
    request<Appointment>(`/appointments/${id}/reschedule/`, {
      method: 'POST',
      body: {
        appointment_date: payload.appointment_date,
        appointment_time: to24HourTime(payload.appointment_time),
      },
      auth: scope,
    }),

  deleteCancelledAppointment: (id: number) =>
    request<void>(`/appointments/${id}/`, { method: 'DELETE', auth: 'patient' }),

  clearCancelledAppointments: () =>
    request<{ deleted_count: number }>('/appointments/clear_cancelled/', {
      method: 'POST',
      auth: 'patient',
    }),

  getAppointmentQueueStatus: (id: number) =>
    request<AppointmentQueueStatus>(`/appointments/${id}/queue_status/`, { auth: 'patient' }),

  // ---------------- Notifications, Search, Public Board ----------------
  getNotifications: (scope: AuthScope = 'patient') =>
    request<NotificationItem[]>('/notifications/', { auth: scope }),

  markNotificationRead: (id: number, scope: AuthScope = 'patient') =>
    request<NotificationItem>(`/notifications/${id}/mark_read/`, {
      method: 'POST',
      auth: scope,
    }),

  markAllStaffNotificationsRead: () =>
    request<{ detail: string }>('/staff/mark-all-notifications-read/', {
      method: 'POST',
      auth: 'staff',
    }),

  globalSearch: (query: string) =>
    request<GlobalSearchResponse>('/search/', {
      query: { q: query },
      auth: tokenStore.getPatientAccess() ? 'patient' : 'none',
    }),

  getPublicQueueBoard: (params?: { date?: string; department?: string }) =>
    request<PublicQueueBoardResponse>('/queue-board/', { query: params }),

  // ---------------- AI Care Chat, Feedback & Metrics ----------------
  chatWithAI: (payload: {
    message: string;
    history?: AIChatHistoryMessage[];
    patient_id?: number;
    doctor_id?: number;
  }) => {
    const scope: AuthScope =
      payload.patient_id !== undefined || payload.doctor_id !== undefined
        ? tokenStore.getStaffAccess()
          ? 'staff'
          : 'patient'
        : 'none';
    return request<AIChatResponse>('/ai/chat/', {
      method: 'POST',
      body: payload,
      auth: scope,
    });
  },

  submitAiFeedback: (payload: {
    query_text: string;
    predicted_intent?: string;
    predicted_department?: string;
    confidence?: number;
    helpful: boolean;
    corrected_department?: string;
    notes?: string;
  }) => request<AIFeedbackLog>('/ai/feedback/', { method: 'POST', body: payload }),

  getAiMetrics: () => request<AIMetricsResponse>('/ai/metrics/'),

  retrainAiModels: () =>
    request<{ detail: string; metrics: AIMetricsResponse }>('/ai/metrics/', {
      method: 'POST',
      auth: 'staff',
    }),

  // ---------------- Staff Queue & Appointment Actions ----------------
  getStaffAppointments: (params?: {
    date?: string;
    start_date?: string;
    end_date?: string;
    doctor?: number;
    department?: number | string;
    status?: string;
    priority?: string;
    search?: string;
  }) =>
    request<Appointment[]>('/appointments/', {
      query: { for_staff: 1, ...params },
      auth: 'staff',
    }),

  getStaffQueue: (params?: { date?: string; doctor_id?: number; department_id?: number }) =>
    request<Appointment[]>('/staff/queue/', { query: params, auth: 'staff' }),

  generateWalkInToken: (payload: {
    patient_name: string;
    patient_mobile: string;
    doctor_id: number;
    patient_gender?: string;
    patient_age?: number;
    patient_email?: string;
    patient_address?: string;
    department_id?: number;
    priority?: string;
    reason?: string;
    appointment_time?: string;
    is_walk_in?: boolean;
  }) =>
    request<Appointment>('/staff/generate-token/', {
      method: 'POST',
      body: payload,
      auth: 'staff',
    }),

  callPatient: (id: number) =>
    request<Appointment>(`/appointments/${id}/call/`, { method: 'POST', auth: 'staff' }),

  startConsultation: (id: number) =>
    request<Appointment>(`/appointments/${id}/start_consultation/`, {
      method: 'POST',
      auth: 'staff',
    }),

  checkInAppointment: (id: number) =>
    request<Appointment>(`/appointments/${id}/check_in/`, { method: 'POST', auth: 'staff' }),

  markNoShow: (id: number) =>
    request<Appointment>(`/appointments/${id}/no_show/`, { method: 'POST', auth: 'staff' }),

  recordAppointmentVitals: (
    id: number,
    payload: {
      vital_bp?: string;
      vital_pulse?: string;
      vital_temp?: string;
      vital_spo2?: string;
      vital_weight?: string;
      vital_height?: string;
      auto_escalate?: boolean;
    },
  ) =>
    request<RecordVitalsResponse>(`/appointments/${id}/record_vitals/`, {
      method: 'POST',
      body: payload,
      auth: 'staff',
    }),

  getConsultationContext: (id: number) =>
    request<ConsultationContext>(`/appointments/${id}/consultation_context/`, {
      auth: 'staff',
    }),

  saveConsultationDraft: (id: number, payload: Record<string, unknown>) =>
    request<{ detail: string; appointment: Appointment }>(
      `/appointments/${id}/save_draft/`,
      { method: 'POST', body: payload, auth: 'staff' },
    ),

  completeConsultation: (id: number, payload: Record<string, unknown>) =>
    request<Appointment>(`/appointments/${id}/complete_consultation/`, {
      method: 'POST',
      body: payload,
      auth: 'staff',
    }),

  // ---------------- Staff Workspace Views ----------------
  getReceptionistDashboard: (params?: {
    date?: string;
    department?: string | number;
    search?: string;
    priority?: string;
    status?: string;
  }) => request<ReceptionistDashboardData>('/staff/receptionist-dashboard/', { query: params, auth: 'staff' }),

  registerPatientAtDesk: (payload: {
    name: string;
    mobile: string;
    email?: string;
    gender?: string;
    age?: number;
    date_of_birth?: string;
    address?: string;
    blood_group?: string;
    allergies?: string;
    chronic_conditions?: string;
  }) =>
    request<{ detail: string; patient: Record<string, unknown> }>(
      '/staff/register-patient/',
      { method: 'POST', body: payload, auth: 'staff' },
    ),

  getDoctorAvailability: () =>
    request<DoctorAvailabilityItem[]>('/staff/doctor-availability/', { auth: 'staff' }),

  toggleDoctorAvailability: (doctorId: number) =>
    request<{ id: number; name: string; is_available: boolean }>(
      `/staff/doctors/${doctorId}/toggle-availability/`,
      { method: 'POST', auth: 'staff' },
    ),

  getDoctorPatients: (params?: Record<string, string | number | undefined>) =>
    request<DoctorPatientsResponse>('/staff/doctor-patients/', {
      query: params,
      auth: 'staff',
    }),

  addPatientFollowUp: (payload: {
    patient_id: number;
    doctor_id: number;
    date: string;
    time?: string;
    reason?: string;
  }) =>
    request<{ detail: string; appointment: Appointment; token: number }>(
      '/staff/doctor-patients/add-follow-up/',
      { method: 'POST', body: payload, auth: 'staff' },
    ),

  getStaffMedicalRecords: (params?: Record<string, string | number | undefined>) =>
    request<MedicalRecordsResponse>('/staff/medical-records/', {
      query: params,
      auth: 'staff',
    }),

  getDoctorSchedule: (params?: { doctor_id?: number; date?: string }) =>
    request<DoctorScheduleData>('/staff/doctor-schedule/', {
      query: params,
      auth: 'staff',
    }),

  updateDoctorSchedule: (payload: Record<string, unknown>) =>
    request<{ status: string; detail: string }>('/staff/doctor-schedule/', {
      method: 'POST',
      body: payload,
      auth: 'staff',
    }),

  getDoctorAnalytics: (params?: {
    doctor_id?: number;
    range?: string;
    start_date?: string;
    end_date?: string;
  }) =>
    request<DoctorAnalyticsData>('/staff/doctor-analytics/', {
      query: params,
      auth: 'staff',
    }),

  // ---------------- Admin Staff Applications ----------------
  getStaffApplications: (status = 'all') =>
    request<StaffApplicationRecord[]>('/staff/applications/', {
      query: { status },
      auth: 'staff',
    }),

  decideStaffApplication: (id: number, action: 'approve' | 'reject') =>
    request<StaffApplicationRecord>(`/staff/applications/${id}/decision/`, {
      method: 'POST',
      body: { action },
      auth: 'staff',
    }),
};
