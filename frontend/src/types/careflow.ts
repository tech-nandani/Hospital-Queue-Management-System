export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8001/api/patient';

export const HOSPITAL_DEPARTMENTS = [
  'General Medicine',
  'Cardiology',
  'Neurology',
  'Pediatrics',
  'Orthopedics',
  'Dermatology',
  'Gynecology',
  'Ophthalmology',
  'ENT',
  'Dentistry',
  'Pulmonology',
  'Gastroenterology',
  'Psychiatry',
  'Oncology',
  'Emergency Medicine',
] as const;

export const BOOKING_TIME_SLOTS = [
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '12:30 PM',
  '02:00 PM',
  '02:30 PM',
  '03:00 PM',
  '03:30 PM',
  '04:00 PM',
  '04:30 PM',
  '05:00 PM',
  '05:30 PM',
] as const;

export const DEFAULT_DEPARTMENT_DOCTORS: Record<string, string> = {
  'General Medicine': 'Dr. Priya Sharma',
  Cardiology: 'Dr. Vikram Sen',
  Neurology: 'Dr. Arjun Mehta',
  Gastroenterology: 'Dr. Emily Joseph',
  Pulmonology: 'Dr. Rohan Nair',
  Dermatology: 'Dr. Kavita Shukla',
  ENT: 'Dr. Meera Iyer',
  Orthopedics: 'Dr. Rajesh Khanna',
  Ophthalmology: 'Dr. Kabir Verma',
  Pediatrics: 'Dr. Sneha Roy',
  Dentistry: 'Dr. Nisha Kapoor',
  Gynecology: 'Dr. Sunita Rao',
  Psychiatry: 'Dr. Devika Menon',
  Oncology: 'Dr. Aditya Rao',
  'Emergency Medicine': 'Emergency Response Team',
};

export interface PatientProfile {
  name: string;
  email: string;
  mobile: string;
  date_of_birth: string | null;
  gender: string;
  address: string;
  allergies: string;
  blood_group: string;
  chronic_conditions: string;
}

export interface AuthTokenResponse {
  access: string;
  refresh: string;
  patient: PatientProfile;
  oauth_configured?: boolean;
}

export interface GoogleOAuthConfig {
  configured: boolean;
  client_id: string;
  redirect_uri: string;
  mode: 'oauth2' | 'quick_account_link';
}

export type StaffRole = 'Doctor' | 'Nurse' | 'Receptionist';

export interface StaffUser {
  id: number;
  user_id: number;
  name: string;
  email: string;
  mobile?: string;
  role: StaffRole;
  department: string;
  department_id: number;
  specialty: string;
  qualification: string;
  hospital_name?: string;
  city?: string;
  is_available: boolean;
}

export interface StaffAuthResponse {
  access: string;
  refresh: string;
  staff: StaffUser;
}

export interface StaffApplicationRecord {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
  department: number;
  department_name: string;
  qualification: string;
  specialty: string;
  hospital_name: string;
  city: string;
  is_approved: boolean;
  is_available: boolean;
}

export type StaffApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface LocalStaffApplication {
  id: string;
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
  status: StaffApplicationStatus;
}

export interface Department {
  id: number;
  name: string;
  description: string;
}

export interface Doctor {
  id: number;
  name: string;
  role: StaffRole;
  qualification: string;
  specialty: string;
  hospital_name: string;
  city: string;
  department: Department;
  is_available: boolean;
  consultation_start: string | null;
  consultation_end: string | null;
}

export interface DoctorAvailabilityItem {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
  department_id: number;
  department_name: string;
  specialty: string;
  qualification: string;
  is_available: boolean;
  consultation_start: string;
  consultation_end: string;
  current_queue_count: number;
}

export type AppointmentPriority = 'Normal' | 'High' | 'Emergency';
export type AppointmentStatus =
  | 'upcoming'
  | 'checked_in'
  | 'waiting'
  | 'calling'
  | 'in_consultation'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface PrescriptionItemInput {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface Appointment {
  id: number;
  patient: number;
  patient_name: string;
  patient_email: string;
  patient_mobile: string;
  patient_gender: string;
  patient_age: number | null;
  patient_dob: string;
  patient_address: string;
  patient_blood_group: string;
  patient_allergies: string;
  patient_chronic_conditions: string;
  doctor: number;
  doctor_details: Doctor;
  department: string;
  appointment_date: string;
  appointment_time: string;
  queue_token: number;
  estimated_wait_minutes: number;
  priority: AppointmentPriority;
  reason: string;
  hospital_name: string;
  status: AppointmentStatus;
  diagnosis: string;
  clinical_notes: string;
  prescription: string;
  treatment_advice: string;
  follow_up_date: string | null;
  symptoms: string;
  symptom_duration: string;
  symptom_severity: string;
  vital_bp: string;
  vital_pulse: string;
  vital_temp: string;
  vital_spo2: string;
  vital_weight: string;
  vital_height: string;
  additional_diagnosis: string;
  investigations: string;
  prescription_items: string;
  next_steps: string;
  follow_up_time: string;
  follow_up_notes: string;
  is_draft: boolean;
  consultation_completed_at: string | null;
  created_at: string;
  updated_at: string;
  queue_position?: number;
}

export interface OccupiedSlotsResponse {
  occupied_slots: string[];
  count: number;
}

export interface AppointmentQueueStatus {
  appointment_id: number;
  queue_token: number;
  status: AppointmentStatus;
  priority: AppointmentPriority;
  ahead_count: number;
  emergency_ahead: number;
  high_priority_ahead: number;
  estimated_wait_minutes: number;
  current_calling_token: number | null;
  doctor_name: string;
  department: string;
  vitals_recorded: boolean;
  triage_alerts: string[];
  wait_model_version: string;
}

export interface TriageAnalysis {
  alerts: string[];
  recommended_priority: AppointmentPriority;
  has_critical: boolean;
}

export interface RecordVitalsResponse {
  appointment: Appointment;
  triage_analysis: TriageAnalysis;
  priority_escalated: boolean;
  previous_priority: AppointmentPriority;
}

export interface ConsultationContext {
  appointment: Appointment;
  patient: {
    id: number;
    patient_code: string;
    name: string;
    age: number | null;
    gender: string;
    mobile: string;
    email: string;
    address: string;
    blood_group: string;
    allergies: string;
    chronic_conditions: string;
  };
  alerts: string[];
  history: Array<{
    id: number;
    date: string;
    visit_type: string;
    reason: string;
    diagnosis: string;
    doctor: string;
    clinical_notes: string;
    prescription: string;
  }>;
  current_medications: Array<{
    name: string;
    frequency: string;
    dosage: string;
    instructions: string;
  }>;
  available_tests: string[];
  common_diagnoses: string[];
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface DoctorPatientsSummary {
  total_patients: number;
  today_patients: number;
  new_patients: number;
  follow_up_patients: number;
}

export interface PatientVisitHistory {
  id: number;
  date: string;
  time: string;
  reason: string;
  status: string;
  diagnosis: string;
  clinical_notes: string;
  prescription: string;
  treatment_advice: string;
  follow_up_date: string | null;
  summary?: string;
}

export interface DoctorPatient {
  id: number;
  patient_code: string;
  user_id: number;
  name: string;
  gender: string;
  age: number | null;
  mobile: string;
  email: string;
  address: string;
  blood_group: string;
  allergies: string;
  chronic_conditions: string;
  department: string;
  doctor_name: string;
  doctor_id: number | null;
  status: string;
  patient_type: string;
  last_visit: string;
  last_visit_raw: string | null;
  next_appointment: string;
  next_appointment_raw: string | null;
  active_appointment_id: number | null;
  active_token: number | null;
  active_reason: string;
  active_status: string;
  appointments_count: number;
  recent_visits: PatientVisitHistory[];
  all_visits: PatientVisitHistory[];
}

export interface DoctorPatientsResponse {
  summary: DoctorPatientsSummary;
  patients: DoctorPatient[];
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface MedicalRecord {
  id: number;
  record_id: string;
  appointment_id: number;
  patient: {
    id: number;
    patient_code: string;
    name: string;
    age: number | null;
    gender: string;
    mobile: string;
    email: string;
    address: string;
    blood_group: string;
    allergies: string;
    chronic_conditions: string;
    alerts: string[];
  };
  doctor: {
    id: number | null;
    name: string;
    department: string;
  };
  visit_date: string;
  visit_date_formatted: string;
  visit_time: string;
  reason_for_visit: string;
  record_type: string;
  diagnosis: string;
  additional_diagnosis: string;
  symptoms: string;
  symptom_duration: string;
  symptom_severity: string;
  vital_signs: {
    bp: string;
    pulse: string;
    temp: string;
    spo2: string;
    weight: string;
    height: string;
  };
  clinical_notes: string;
  prescription: string;
  prescription_items: PrescriptionItemInput[];
  treatment_advice: string;
  investigations: string;
  investigation_items: Array<{
    test_name: string;
    test_date: string;
    result: string;
    status: string;
  }>;
  next_steps: string;
  follow_up_date: string | null;
  follow_up_date_formatted: string | null;
  follow_up_time: string;
  follow_up_notes: string;
  status: string;
  is_draft: boolean;
  created_at: string | null;
}

export interface MedicalRecordsResponse {
  summary: {
    total_records: number;
    today_records: number;
    recent_visits: number;
    follow_ups_due: number;
  };
  records: MedicalRecord[];
  recent_prescriptions: Array<{
    medicine: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
    prescribed_on: string;
    doctor_name: string;
    patient_name: string;
    record_id: string;
  }>;
  recent_investigations: Array<{
    test_name: string;
    test_date: string;
    result: string;
    status: string;
    doctor_name: string;
    patient_name: string;
    record_id: string;
  }>;
  patient_timeline: Array<{
    record_id: string;
    appointment_id: number;
    date: string;
    visit_type: string;
    doctor: string;
    diagnosis: string;
    status: string;
    clinical_notes: string;
    prescription: string;
  }>;
  departments: string[];
  doctors: Array<{ id: number; name: string; department: string }>;
  record_types: string[];
  statuses: string[];
  pagination: {
    total_count: number;
    current_page: number;
    page_size: number;
    total_pages: number;
  };
}

export interface DoctorScheduleData {
  doctor: { id: number; name: string; department: string };
  selected_date: string;
  selected_date_formatted: string;
  summary: {
    today_appointments: number;
    available_hours: string;
    available_hours_subtitle: string;
    booked_slots: number;
    available_slots: number;
    available_slots_subtitle: string;
  };
  working_hours: Array<{
    day_of_week: number;
    day_name: string;
    is_available: boolean;
    start_time: string;
    end_time: string;
    slot_duration: number;
    buffer_time: number;
    formatted_time: string;
  }>;
  timeline_slots: Array<{
    time_range: string;
    start_time: string;
    end_time: string;
    slot_type: 'Appointment' | 'Break' | 'Unavailable' | 'Available Slot' | 'Past Slot';
    is_past: boolean;
    is_current?: boolean;
    patient_name?: string;
    token_no?: string;
    appointment_id?: number;
    appointment_type?: string;
    status?: string;
    reason?: string;
  }>;
  calendar_events: Record<
    string,
    {
      has_available: boolean;
      has_booked: boolean;
      has_break: boolean;
      has_unavailable: boolean;
    }
  >;
  upcoming_appointments: Array<{
    id: number;
    time: string;
    date: string;
    patient_name: string;
    token_no: string;
    type: string;
    status: string;
  }>;
  recent_changes: Array<{
    id: number;
    date_time: string;
    type: string;
    details: string;
  }>;
  quick_stats: {
    total_slots: number;
    booked_count: number;
    booked_pct: number;
    available_count: number;
    available_pct: number;
    break_count: number;
    break_pct: number;
    unavailable_count: number;
    unavailable_pct: number;
  };
}

export interface AnalyticsSummaryCardItem {
  value: string;
  raw: number;
  growth: {
    pct: number;
    formatted: string;
    direction: 'up' | 'down' | 'neutral';
    is_favorable: boolean;
  };
  growth_pct: number;
  growth_formatted: string;
  growth_direction: 'up' | 'down' | 'neutral';
  is_favorable: boolean;
  comparison: string;
}

export interface DoctorAnalyticsData {
  doctor: { id: number; name: string; department: string; specialty: string };
  range: string;
  range_label: string;
  start_date: string;
  end_date: string;
  date_range: {
    key: string;
    label: string;
    start_date: string;
    end_date: string;
    prev_start_date: string;
    prev_end_date: string;
  };
  summary_cards: {
    total_patients: AnalyticsSummaryCardItem;
    total_appointments: AnalyticsSummaryCardItem;
    completed_consultations: AnalyticsSummaryCardItem;
    average_waiting_time: AnalyticsSummaryCardItem;
    no_show_cancelled: AnalyticsSummaryCardItem;
  };
  charts: {
    patients_over_time: Array<{ date: string; label: string; new_patients: number; returning_patients: number; total: number }>;
    appointment_overview: Array<{ label: string; name: string; count: number; pct: number; color: string }>;
    appointment_overview_total: number;
    waiting_time_trend: Array<{ date: string; label: string; wait_minutes: number; avg_minutes: number }>;
    queue_performance: Array<{ status: string; label: string; key: string; count: number; color: string }>;
    consultations_by_day: Array<{ day: string; day_short: string; count: number }>;
    patients_by_priority: Array<{ priority: string; count: number; pct: number; color: string }>;
    patients_by_department: Array<{ name: string; count: number; pct: number; color: string }>;
    prescription_analytics: Array<{ category: string; count: number; color: string }>;
    peak_hours: Array<{ hour: number; label: string; count: number }>;
  };
  recent_insights: Array<{ color: string; title: string; time_ago: string }>;
  detailed_reports: Array<{
    date: string;
    date_formatted: string;
    total_patients: number;
    appointments: number;
    completed: number;
    cancelled: number;
    no_show: number;
    avg_wait_time: string;
    avg_consultation_time: string;
  }>;
}

export interface ReceptionistDashboardData {
  metrics: {
    total_patients_today: number;
    total_patients_growth: string | null;
    todays_appointments: number;
    todays_appointments_growth: string | null;
    currently_waiting: number;
    checked_in: number;
  };
  today_queue: Array<{
    id: number;
    token: string;
    raw_token: number;
    patient_id: number;
    patient_name: string;
    age: number | null;
    gender: string;
    age_gender: string;
    phone: string;
    department: string;
    department_id: number;
    doctor_name: string;
    doctor_id: number;
    priority: 'Normal' | 'Urgent' | 'Emergency';
    status: AppointmentStatus;
    appointment_time: string;
    estimated_wait_minutes: number;
    reason: string;
  }>;
  upcoming_appointments: Array<{
    id: number;
    patient_name: string;
    department: string;
    doctor_name: string;
    time: string;
    date: string;
    token: string;
  }>;
  today_activity: Array<{
    id: number;
    type: 'check_in' | 'booking' | 'token' | 'registration' | 'status_change' | 'cancellation';
    title: string;
    details: string;
    time: string;
    date: string;
  }>;
  departments: Array<{ id: number; name: string }>;
  doctors: Array<{
    id: number;
    name: string;
    department: string;
    department_id: number;
    specialty: string;
    is_available: boolean;
    role: StaffRole;
  }>;
  date: string;
  unread_notifications: number;
}

export interface PublicQueueBoardItem {
  queue_token: number;
  status: 'calling' | 'in_consultation' | 'waiting' | 'checked_in';
  priority: AppointmentPriority;
  department: string;
  doctor_name: string;
  estimated_wait_minutes: number;
}

export interface PublicQueueBoardResponse {
  date: string;
  now_serving: PublicQueueBoardItem[];
  waiting_queue: PublicQueueBoardItem[];
  total_active: number;
}

export interface GlobalSearchResponse {
  doctors: Array<{
    id: number;
    name: string;
    specialty: string;
    qualification: string;
    department_id: number | null;
    department_name: string;
    hospital_name: string;
    is_available: boolean;
  }>;
  departments: Department[];
  appointments: Array<{
    id: number;
    queue_token: number;
    doctor_name: string;
    department_id: number | null;
    department_name: string;
    appointment_date: string;
    appointment_time: string;
    status: AppointmentStatus;
    reason: string;
  }>;
  medical_records: Array<{
    id: number;
    doctor_name: string;
    department_name: string;
    date: string;
    diagnosis: string;
    prescription: string;
    notes: string;
  }>;
}

export interface AIChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
  sender?: 'user' | 'ai';
  text?: string;
}

export interface SymptomRecommendation {
  department: string;
  doctor: string;
  urgency: string;
  explanation: string;
  emergency: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  isEmergency?: boolean;
  isError?: boolean;
  recommendation?: SymptomRecommendation | null;
  bulletPoints?: string[];
  suggestedFollowUps?: string[];
  triageSource?: string;
  confidence?: number;
  feedbackHelpful?: boolean | null;
  sourceQuery?: string;
}

export interface AIChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface AIChatResponse {
  text: string;
  reply: string;
  department: string | null;
  doctor: string | null;
  urgency: string | null;
  explanation: string | null;
  is_emergency: boolean;
  bullet_points: string[];
  suggested_follow_ups: string[];
  triage_source: string;
  confidence: number;
  ml_model_version: string;
  ml_top_candidates?: Array<{ label: string; confidence: number }>;
  patient_name?: string;
}

export interface AIFeedbackLog {
  id: number;
  query_text: string;
  predicted_intent: string;
  predicted_department: string;
  confidence: number;
  helpful: boolean;
  corrected_department: string;
  notes: string;
  created_at: string;
}

export interface AIMetricsResponse {
  model_version: string;
  trained_at: string;
  triage_classifier: {
    algorithm: string;
    total_samples: number;
    validation_samples: number;
    classes_count: number;
    feedback_samples_used: number;
    validation_accuracy: number;
    validation_weighted_f1: number;
    validation_macro_f1: number;
  };
  wait_time_regressor: {
    algorithm: string;
    training_samples: number;
    validation_mae_minutes: number;
    validation_r2_score: number;
  };
  live_feedback?: {
    total_feedback: number;
    helpful_count: number;
    needs_improvement_count: number;
  };
}
