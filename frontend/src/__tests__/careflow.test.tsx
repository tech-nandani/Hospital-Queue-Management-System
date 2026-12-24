import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider, buildInkPolygonFrames } from '../context/ThemeContext';
import { ThemeToggleButton } from '../components/common/ThemeToggleButton';
import { AppRoutes } from '../App';
import { buildLocalAiResponse, matchDepartmentLocally } from '../services/symptomAssistantService';
import { verificationService } from '../services/verificationService';
import { addDaysIsoDate, isSlotInPast, to12HourSlot, to24HourTime, todayIsoDate } from '../utils/dateTime';
import { PatientBookAppointmentTab } from '../components/patient/PatientBookAppointmentTab';
import { PatientProfileTab } from '../components/patient/PatientRecordsAndProfileTabs';
import { PatientGlobalSearchBar } from '../components/patient/PatientGlobalSearchBar';
import { apiClient, ApiError, tokenStore } from '../services/apiClient';
import QRCode from 'qrcode';
import { CareFlowQrCode } from '../utils/patientVisuals';
import { AiFormattedResponse } from '../components/common/AiFormattedResponse';
import { PatientAiCareTab } from '../components/patient/PatientAiCareTab';
import { ObsidianDatePicker, ObsidianSelect } from '../components/common/ObsidianInputs';

function renderWithProviders(initialRoute = '/') {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe('CareFlow React Port — Core Functional & Regression Suite', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders dark obsidian CareFlow Reception website landing page with 4 roles, stepper, scrollable sections, and Live Queue modal', async () => {
    (window as unknown as { __CAREFLOW_APK__?: boolean }).__CAREFLOW_APK__ = false;
    vi.spyOn(apiClient, 'getPublicQueueBoard').mockResolvedValue({
      date: todayIsoDate(),
      now_serving: [],
      waiting_queue: [],
      total_active: 0,
    });
    vi.spyOn(apiClient, 'getDepartments').mockResolvedValue([
      { id: 1, name: 'Cardiology', description: 'Heart Care' },
      { id: 2, name: 'Dermatology', description: 'Skin Care' },
    ]);
    vi.spyOn(apiClient, 'getDoctors').mockResolvedValue([]);

    renderWithProviders('/');

    expect(screen.getAllByText('CareFlow').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/CareFlow\s*Reception/i);
    expect(screen.getByText(/SMART CLINICAL TELEMETRY/i)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/CareFlow Hospital Outpatient Platform Showcase Video/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('QUEUE BOARD')).not.toBeInTheDocument();

    expect(screen.getAllByText('Patient').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Doctor').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Receptionist').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Admin')).toBeInTheDocument();

    // Full scrolling hospital website sections rendered below the fold
    expect(await screen.findByText(/Eliminates Waiting Confusion/i)).toBeInTheDocument();
    expect(screen.getByText(/Explore Departments & Physicians/i)).toBeInTheDocument();
    expect(screen.getByText(/Everything you need to know about CareFlow Web/i)).toBeInTheDocument();

    // Public website navbar has Book Visit & Emergency instead of logged-in dashboard Bell/CF avatar
    expect(screen.queryByRole('button', { name: /Notifications/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Quick portal sign in/i })).not.toBeInTheDocument();

    // Animated FAQ toggle + Obsidian Support modal check
    const supportBtn = screen.getByRole('button', { name: /^Support$/i });
    fireEvent.click(supportBtn);
    expect(await screen.findByText(/24\/7 HOSPITAL DESK/i)).toBeInTheDocument();

    const liveQueueBtn = screen.getByRole('button', { name: /^Live Queue$/i });
    fireEvent.click(liveQueueBtn);

    await waitFor(() => {
      expect(screen.getByText(/Live OPD Queue Display/i)).toBeInTheDocument();
    });
  });

  it('switches to dedicated mobile application shell when running inside Android APK environment', () => {
    (window as unknown as { __CAREFLOW_APK__?: boolean }).__CAREFLOW_APK__ = true;
    vi.spyOn(apiClient, 'getPublicQueueBoard').mockResolvedValue({
      date: todayIsoDate(),
      now_serving: [],
      waiting_queue: [],
      total_active: 0,
    });

    renderWithProviders('/');

    expect(screen.getByText('Mobile Application')).toBeInTheDocument();
    expect(screen.getByText(/NOW SERVING • OPD LIVE/i)).toBeInTheDocument();
    expect(screen.getByText('Patient')).toBeInTheDocument();
    expect(screen.queryByText(/SMART CLINICAL TELEMETRY/i)).not.toBeInTheDocument();

    (window as unknown as { __CAREFLOW_APK__?: boolean }).__CAREFLOW_APK__ = false;
  });

  it('validates PatientLoginPage inputs and opens Google Account Picker modal', async () => {
    vi.spyOn(apiClient, 'getGoogleOAuthConfig').mockResolvedValue({
      configured: false,
      client_id: '',
      redirect_uri: 'http://127.0.0.1:3001/patient/login',
      mode: 'quick_account_link',
    });

    renderWithProviders('/patient/login');

    const signInBtn = screen.getByRole('button', { name: /^Sign In$/i });
    fireEvent.click(signInBtn);
    expect(await screen.findByText(/Please enter your email or mobile number\./i)).toBeInTheDocument();

    const googleBtn = screen.getByRole('button', { name: /Continue with Google/i });
    fireEvent.click(googleBtn);
    expect(await screen.findByText(/Choose an account/i)).toBeInTheDocument();
  });

  it('validates PatientRegisterPage password match and minimum length', async () => {
    renderWithProviders('/patient/register');

    fireEvent.change(screen.getByPlaceholderText('e.g. Riya Patel'), {
      target: { value: 'Rohan Mehta' },
    });
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
      target: { value: 'rohan@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('9876543210'), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByPlaceholderText('Minimum 8 characters'), {
      target: { value: 'short' },
    });
    fireEvent.change(screen.getByPlaceholderText('Re-enter password'), {
      target: { value: 'short' },
    });

    const submitBtn = screen.getByRole('button', { name: /Create Account/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/Password must be at least 8 characters long\./i),
    ).toBeInTheDocument();
  });

  it('routes symptoms accurately across distinct doctors & supports multi-turn topic switch without repetitive chest sticky response', () => {
    const chest = matchDepartmentLocally('I have chest pain');
    expect(chest?.department).toBe('Cardiology');
    expect(chest?.doctor).toBe('Dr. Vikram Sen');

    const skin = matchDepartmentLocally('I am having itching on my arms');
    expect(skin?.department).toBe('Dermatology');
    expect(skin?.doctor).toBe('Dr. Kavita Shukla');

    const ortho = matchDepartmentLocally('Severe knee pain while walking');
    expect(ortho?.department).toBe('Orthopedics');

    const dental = matchDepartmentLocally('I have a toothache');
    expect(dental?.department).toBe('Dentistry');

    const firstTurn = buildLocalAiResponse('I am having chest pain', []);
    const secondTurn = buildLocalAiResponse('Now I am having itching on arms', [
      {
        id: '1',
        sender: 'user',
        text: 'I am having chest pain',
        timestamp: new Date().toISOString(),
      },
      firstTurn,
    ]);

    expect(secondTurn.recommendation?.department).toBe('Dermatology');
    expect(secondTurn.recommendation?.doctor).toBe('Dr. Kavita Shukla');
    expect(secondTurn.text).not.toContain('I understand you are experiencing these symptoms');
  });

  it('converts time slots accurately and validates past slots on today', () => {
    expect(to24HourTime('09:30 AM')).toBe('09:30:00');
    expect(to24HourTime('02:00 PM')).toBe('14:00:00');
    expect(to12HourSlot('14:30:00')).toBe('02:30 PM');

    const futureDate = addDaysIsoDate(todayIsoDate(), 3);
    expect(isSlotInPast('09:00 AM', futureDate)).toBe(false);
    expect(isSlotInPast('05:30 PM', '2020-01-01')).toBe(true);
  });

  it('handles PatientBookAppointmentTab 409 slot-conflict gracefully', async () => {
    const tomorrow = addDaysIsoDate(todayIsoDate(), 1);
    vi.spyOn(apiClient, 'getDepartments').mockResolvedValue([
      { id: 1, name: 'Dermatology', description: 'Skin Care' },
    ]);
    vi.spyOn(apiClient, 'getDoctors').mockResolvedValue([
      {
        id: 2,
        name: 'Dr. Kavita Shukla',
        role: 'Doctor',
        qualification: 'MBBS, MD',
        specialty: 'Dermatology',
        hospital_name: 'CareFlow',
        city: 'Mumbai',
        department: { id: 1, name: 'Dermatology', description: 'Skin Care' },
        is_available: true,
        consultation_start: null,
        consultation_end: null,
      },
    ]);
    vi.spyOn(apiClient, 'getOccupiedSlots').mockResolvedValue({
      occupied_slots: [],
      count: 0,
    });
    vi.spyOn(apiClient, 'bookAppointment').mockRejectedValue(
      new ApiError('Selected slot already booked', 409),
    );

    render(
      <ToastProvider>
        <PatientBookAppointmentTab
          appointments={[]}
          deepLink={{
            departmentName: 'Dermatology',
            doctorName: 'Dr. Kavita Shukla',
            nonce: 1,
          }}
          onAppointmentsChanged={async () => {}}
          onViewAllVisits={() => {}}
        />
      </ToastProvider>,
    );

    expect(await screen.findByText(/Dr\. Kavita Shukla/i)).toBeInTheDocument();

    // Pick tomorrow using the custom ObsidianDatePicker calendar popover so slots aren't in the past
    fireEvent.click(screen.getByRole('button', { name: /Appointment Date/i }));
    const calDialog = await screen.findByRole('dialog', { name: /Appointment Date/i });
    const tomorrowDayLabel = String(Number(tomorrow.slice(-2)));
    const tomorrowBtn = Array.from(calDialog.querySelectorAll('button')).find(
      (btn) => !btn.disabled && btn.textContent?.trim() === tomorrowDayLabel,
    );
    expect(tomorrowBtn).toBeTruthy();
    fireEvent.click(tomorrowBtn!);
    const slotBtn = screen.getByRole('button', { name: '09:00 AM' });
    fireEvent.click(slotBtn);

    // QR code must NOT render before the appointment is actually confirmed
    expect(screen.queryByRole('img', { name: /QR Code/i })).not.toBeInTheDocument();
    expect(screen.getByText(/QR Pass Issued Upon Confirmation/i)).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Confirm Appointment/i });
    fireEvent.click(confirmBtn);

    expect(await screen.findByText(/Selected slot already booked/i)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /QR Code/i })).not.toBeInTheDocument();

    // Now simulate successful booking -> QR code IS issued for the confirmed token
    vi.spyOn(apiClient, 'bookAppointment').mockResolvedValueOnce({
      id: 777,
      patient: 1,
      patient_name: 'Riya Sharma',
      patient_email: 'riya@example.com',
      patient_mobile: '9876543210',
      patient_gender: 'Female',
      patient_age: 28,
      patient_dob: '1997-04-12',
      patient_address: 'Pune',
      patient_blood_group: 'B+',
      patient_allergies: '',
      patient_chronic_conditions: '',
      doctor: 2,
      doctor_details: {
        id: 2,
        name: 'Dr. Kavita Shukla',
        role: 'Doctor',
        qualification: 'MBBS, MD',
        specialty: 'Dermatology',
        hospital_name: 'CareFlow',
        city: 'Mumbai',
        department: { id: 1, name: 'Dermatology', description: 'Skin Care' },
        is_available: true,
        consultation_start: null,
        consultation_end: null,
      },
      department: 'Dermatology',
      appointment_date: tomorrow,
      appointment_time: '09:30:00',
      queue_token: 42,
      estimated_wait_minutes: 6,
      priority: 'Normal',
      reason: 'Dermatology Consultation',
      hospital_name: 'CareFlow',
      status: 'upcoming',
      diagnosis: '',
      clinical_notes: '',
      prescription: '',
      treatment_advice: '',
      follow_up_date: null,
      symptoms: '',
      symptom_duration: '',
      symptom_severity: '',
      vital_bp: '',
      vital_pulse: '',
      vital_temp: '',
      vital_spo2: '',
      vital_weight: '',
      vital_height: '',
      additional_diagnosis: '',
      investigations: '',
      prescription_items: '',
      next_steps: '',
      follow_up_time: '',
      follow_up_notes: '',
      is_draft: false,
      consultation_completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    fireEvent.click(screen.getByRole('button', { name: '09:30 AM' }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Appointment/i }));

    expect(await screen.findByText(/Appointment Confirmed!/i)).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /QR Code for token 42/i }).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: /^Done$/i }));

    // Selecting a new slot resets draft mode -> no premature QR code
    fireEvent.click(screen.getByRole('button', { name: '10:00 AM' }));
    expect(screen.queryByRole('img', { name: /QR Code/i })).not.toBeInTheDocument();
  });

  it('enforces Staff approval gating and Admin approve/reject state transitions', async () => {
    vi.spyOn(apiClient, 'registerStaff').mockRejectedValue(new Error('offline unit test'));
    vi.spyOn(apiClient, 'loginStaff').mockRejectedValue(new Error('offline unit test'));

    const created = await verificationService.submitApplication({
      name: 'Dr. Meera Nair',
      email: 'meera.nair@hospital.org',
      mobile: '9876500001',
      password: 'Password123!',
      role: 'Doctor',
      department: 'Cardiology',
      medicalLicenseNumber: 'MH-2025-889',
      degreeCertificate: 'deg.pdf',
      identityProof: 'id.pdf',
      registrationCertificate: 'reg.pdf',
      hospitalName: 'CareFlow',
      city: 'Mumbai',
    });

    expect(created.status).toBe('pending');
    const pendingAttempt = await verificationService.authenticateStaff(
      'meera.nair@hospital.org',
      'Password123!',
    );
    expect(pendingAttempt.ok).toBe(false);
    expect(pendingAttempt.error).toMatch(/waiting for admin approval/i);

    expect(verificationService.validateAdminCredentials('admin@hospital.com', 'admin123')).toBe(
      true,
    );
    expect(verificationService.validateAdminCredentials('admin@hospital.com', 'wrong')).toBe(false);

    verificationService.updateStatus(created.id, 'approved');
    const approvedAttempt = await verificationService.authenticateStaff(
      'meera.nair@hospital.org',
      'Password123!',
    );
    expect(approvedAttempt.ok).toBe(true);
    expect(approvedAttempt.app?.role).toBe('Doctor');

    const recAttempt = await verificationService.authenticateStaff(
      'receptionist@hospital.org',
      'ReceptionPass123!',
    );
    expect(recAttempt.ok).toBe(true);
    expect(recAttempt.app?.role).toBe('Receptionist');
  });

  it('supports StaffLoginPage quick demo credential fill, validation, and IT recovery modal', async () => {
    renderWithProviders('/staff/login');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Clinical Staff Sign In/i);

    const submitBtn = screen.getByRole('button', { name: /Sign In to Workspace/i });
    fireEvent.click(submitBtn);
    expect(await screen.findByText(/Please enter your staff password\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Receptionist Demo/i }));
    const idInput = screen.getByPlaceholderText('priya.sharma@hospital.org') as HTMLInputElement;
    const passInput = screen.getByPlaceholderText('Enter staff password') as HTMLInputElement;
    expect(idInput.value).toBe('receptionist@hospital.org');
    expect(passInput.value).toBe('ReceptionPass123!');

    fireEvent.click(screen.getByRole('button', { name: /Forgot Password\?/i }));
    expect(await screen.findByText(/Reset Staff Password/i)).toBeInTheDocument();
  });

  it('supports StaffRegisterPage role switching, searchable department dropdown, and document validation', async () => {
    renderWithProviders('/staff/register');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Professional Staff Registration/i);
    expect(screen.getByText(/Medical License Number/i)).toBeInTheDocument();
    expect(screen.getByText('0 / 3 attached')).toBeInTheDocument();

    // Switch role to Nurse
    fireEvent.click(screen.getByRole('radio', { name: /Nurse/i }));
    expect(screen.getByText(/Nursing License \/ Staff ID/i)).toBeInTheDocument();

    // Search & pick Cardiology from 15-department dropdown
    fireEvent.click(screen.getByRole('combobox'));
    const searchInput = screen.getByPlaceholderText(/Filter 15 specialties/i);
    fireEvent.change(searchInput, { target: { value: 'Cardio' } });
    fireEvent.click(await screen.findByRole('option', { name: /Cardiology/i }));
    expect(screen.getByRole('combobox')).toHaveTextContent('Cardiology');

    // Fill basic fields without all 3 docs -> warns about missing doc
    fireEvent.change(screen.getByPlaceholderText('Meera Nair'), { target: { value: 'Meera Nair' } });
    fireEvent.change(screen.getByPlaceholderText('name@hospital.org'), { target: { value: 'meera@hospital.org' } });
    fireEvent.change(screen.getByPlaceholderText('9876543210'), { target: { value: '9876500112' } });
    fireEvent.change(screen.getByPlaceholderText(/INC-2026-4492/i), { target: { value: 'INC-2026-4492' } });
    fireEvent.change(screen.getByPlaceholderText('Min 8 characters'), { target: { value: 'NursePass123!' } });
    fireEvent.change(screen.getByPlaceholderText('Re-enter password'), { target: { value: 'NursePass123!' } });

    const docInputs = screen.getAllByPlaceholderText(/Select file or enter document reference/i);
    fireEvent.change(docInputs[0], { target: { value: 'BSc_Nursing_Ref.pdf' } });
    expect(screen.getByText('1 / 3 attached')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Submit for Admin Verification/i }));
    expect(
      await screen.findByText(/Government Identity Proof reference is required\./i),
    ).toBeInTheDocument();
  });

  it('supports AdminLoginPage validation, lockout modal, and Admin Demo sign-in', async () => {
    renderWithProviders('/admin/login');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Welcome back, Admin/i);

    fireEvent.click(screen.getByRole('button', { name: /Access Admin Console/i }));
    expect(await screen.findByText(/Please enter admin email\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Locked out\?/i }));
    expect(await screen.findByText(/Administrator Recovery/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Back to Admin Sign In/i }));

    fireEvent.click(screen.getByRole('button', { name: /Fill Admin Demo/i }));
    const emailInput = screen.getByPlaceholderText('admin@hospital.com') as HTMLInputElement;
    const passInput = screen.getByPlaceholderText('Enter admin password') as HTMLInputElement;
    expect(emailInput.value).toBe('admin@hospital.com');
    expect(passInput.value).toBe('admin123');
  });

  it('renders PatientDashboardPage without infinite profile loop and opens QR Boarding Pass modal', async () => {
    const sampleProfile = {
      name: 'Riya Sharma',
      email: 'riya@example.com',
      mobile: '+91 9876543210',
      date_of_birth: '1997-04-12',
      gender: 'Female',
      address: 'Pune, India',
      allergies: 'Peanuts',
      blood_group: 'B+',
      chronic_conditions: '',
    };
    tokenStore.setPatientTokens('test-access-token', 'test-refresh-token');
    localStorage.setItem('careflow_patient_profile', JSON.stringify(sampleProfile));

    const getProfileSpy = vi
      .spyOn(apiClient, 'getPatientProfile')
      .mockResolvedValue(sampleProfile);

    vi.spyOn(apiClient, 'getPatientAppointments').mockResolvedValue([
      {
        id: 101,
        patient: 1,
        patient_name: 'Riya Sharma',
        patient_email: 'riya@example.com',
        patient_mobile: '+91 9876543210',
        patient_gender: 'Female',
        patient_age: 28,
        patient_dob: '1997-04-12',
        patient_address: 'Pune, India',
        patient_blood_group: 'B+',
        patient_allergies: 'Peanuts',
        patient_chronic_conditions: '',
        doctor: 11,
        doctor_details: {
          id: 11,
          name: 'Dr. Vikram Sen',
          role: 'Doctor',
          qualification: 'MD, DM Cardiology',
          specialty: 'Cardiology',
          hospital_name: 'City Care Hospital',
          city: 'Pune',
          department: { id: 2, name: 'Cardiology', description: 'Heart Care' },
          is_available: true,
          consultation_start: '09:00',
          consultation_end: '17:00',
        },
        department: 'Cardiology',
        appointment_date: addDaysIsoDate(todayIsoDate(), 1),
        appointment_time: '09:30:00',
        queue_token: 402,
        estimated_wait_minutes: 14,
        priority: 'Normal',
        reason: 'Routine cardiac follow-up',
        hospital_name: 'City Care Hospital',
        status: 'upcoming',
        diagnosis: '',
        clinical_notes: '',
        prescription: '',
        treatment_advice: '',
        follow_up_date: null,
        symptoms: '',
        symptom_duration: '',
        symptom_severity: '',
        vital_bp: '',
        vital_pulse: '',
        vital_temp: '',
        vital_spo2: '',
        vital_weight: '',
        vital_height: '',
        additional_diagnosis: '',
        investigations: '',
        prescription_items: '',
        next_steps: '',
        follow_up_time: '',
        follow_up_notes: '',
        is_draft: false,
        consultation_completed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]);

    vi.spyOn(apiClient, 'getAppointmentQueueStatus').mockResolvedValue({
      appointment_id: 101,
      queue_token: 402,
      status: 'upcoming',
      priority: 'Normal',
      ahead_count: 2,
      emergency_ahead: 0,
      high_priority_ahead: 0,
      estimated_wait_minutes: 14,
      current_calling_token: 400,
      doctor_name: 'Dr. Vikram Sen',
      department: 'Cardiology',
      vitals_recorded: false,
      triage_alerts: [],
      wait_model_version: 'RF-v2',
    });

    vi.spyOn(apiClient, 'getNotifications').mockResolvedValue([]);

    renderWithProviders('/patient');

    const tokenMatches = await screen.findAllByText(/#402/);
    expect(tokenMatches.length).toBeGreaterThanOrEqual(2);
    // Ensure refreshPatientProfile does NOT enter an infinite request loop
    expect(getProfileSpy.mock.calls.length).toBeLessThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /Show QR Pass/i }));
    expect(await screen.findByText(/OPD Boarding Pass/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /QR Code for token 402/i })).toBeInTheDocument();
  });

  it('supports PatientProfileTab clinical blood group selection and updates backend profile', async () => {
    const initialProfile = {
      name: 'Riya Sharma',
      email: 'riya@example.com',
      mobile: '+91 9876543210',
      date_of_birth: '1997-04-12',
      gender: 'Female',
      address: 'Pune, India',
      allergies: '',
      blood_group: 'B+',
      chronic_conditions: '',
    };
    tokenStore.setPatientTokens('test-access-token', 'test-refresh-token');
    localStorage.setItem('careflow_patient_profile', JSON.stringify(initialProfile));

    const updateSpy = vi
      .spyOn(apiClient, 'updatePatientProfile')
      .mockResolvedValue({ ...initialProfile, blood_group: 'O+', allergies: 'Dust' });

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <PatientProfileTab appointments={[]} onNavigateTab={() => {}} />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Edit Profile/i }));
    expect(await screen.findByText(/Edit Health Profile/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'O+' }));
    fireEvent.change(screen.getByPlaceholderText(/Penicillin/i), {
      target: { value: 'Dust' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          blood_group: 'O+',
          allergies: 'Dust',
        }),
      );
    });
  });

  it('opens dark obsidian Global Search dropdown with doctor and department matches', async () => {
    vi.spyOn(apiClient, 'globalSearch').mockResolvedValue({
      doctors: [
        {
          id: 4,
          name: 'Dr. Vikram Sen',
          specialty: 'Cardiology Specialist',
          qualification: 'MD, DM',
          department_id: 2,
          department_name: 'Cardiology',
          hospital_name: 'City Care Hospital',
          is_available: true,
        },
      ],
      departments: [{ id: 2, name: 'Cardiology', description: 'Heart Care' }],
      appointments: [],
      medical_records: [],
    });

    const onSelectDoctor = vi.fn();

    render(
      <PatientGlobalSearchBar
        variant="obsidian"
        onSelectDoctor={onSelectDoctor}
        onSelectDepartment={() => {}}
        onOpenVisits={() => {}}
        onOpenRecords={() => {}}
      />,
    );

    const searchInput = screen.getByLabelText(/Global Patient Search/i);
    fireEvent.change(searchInput, { target: { value: 'Cardiology' } });

    const dropdown = await screen.findByTestId('patient-global-search-dropdown');
    expect(dropdown).toBeInTheDocument();
    expect(await screen.findByText(/Dr\. Vikram Sen/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Dr\. Vikram Sen/i));
    expect(onSelectDoctor).toHaveBeenCalledWith(4, 2, 'Cardiology');
  });

  it('renders animated Patient Workspace sidebar glider, AI accordion submenu, and layered Book Appointment studio', async () => {
    const sampleProfile = {
      name: 'Riya Sharma',
      email: 'riya@example.com',
      mobile: '+91 9876543210',
      date_of_birth: '1997-04-12',
      gender: 'Female',
      address: 'Pune, India',
      allergies: '',
      blood_group: 'B+',
      chronic_conditions: '',
    };
    tokenStore.setPatientTokens('test-access-token', 'test-refresh-token');
    localStorage.setItem('careflow_patient_profile', JSON.stringify(sampleProfile));

    vi.spyOn(apiClient, 'getPatientProfile').mockResolvedValue(sampleProfile);
    vi.spyOn(apiClient, 'getPatientAppointments').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getNotifications').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getDepartments').mockResolvedValue([
      { id: 1, name: 'General Medicine', description: 'Primary OPD Care' },
      { id: 2, name: 'Cardiology', description: 'Heart & Vascular Wing' },
    ]);
    vi.spyOn(apiClient, 'getDoctors').mockResolvedValue([
      {
        id: 11,
        name: 'Dr. Vikram Sen',
        role: 'Doctor',
        qualification: 'MD, DM Cardiology',
        specialty: 'Cardiology',
        hospital_name: 'City Care Hospital',
        city: 'Pune',
        department: { id: 2, name: 'Cardiology', description: 'Heart & Vascular Wing' },
        is_available: true,
        consultation_start: '09:00',
        consultation_end: '17:00',
      },
    ]);
    vi.spyOn(apiClient, 'getOccupiedSlots').mockResolvedValue({
      occupied_slots: [],
      count: 0,
    });

    const { container } = renderWithProviders('/patient');

    expect(await screen.findByText(/Patient Workspace/i)).toBeInTheDocument();
    expect(container.querySelector('.sidebar-active-glider')).toBeInTheDocument();

    // Switch via animated sidebar to AI Assistant and verify accordion expands & clean MoreVertical SVG (no literal &vellip;)
    const aiButtons = screen.getAllByRole('button', { name: /AI Assistant/i });
    fireEvent.click(aiButtons[0]);
    expect(await screen.findByRole('button', { name: /\+ New Chat/i })).toBeInTheDocument();
    expect(container.querySelector('.sidebar-accordion.is-open')).toBeInTheDocument();
    expect(screen.queryByText(/vellip/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Chat options/i }).querySelector('svg')).toBeInTheDocument();

    // Switch via animated sidebar to Book Appointment and verify layered clinical studio + mobile summary strip
    const bookButtons = screen.getAllByRole('button', { name: /Book Appointment/i });
    fireEvent.click(bookButtons[0]);
    expect(await screen.findByText(/OPD Appointment Studio/i)).toBeInTheDocument();
    expect(await screen.findByText(/Morning Clinic/i)).toBeInTheDocument();
    expect(screen.getByText(/Afternoon Clinic/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Review Pass/i })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Confirm Appointment/i })).toHaveLength(1);
  });

  it('renders a real ISO/IEC 18004 scannable QR code SVG with 4-module quiet zone rather than a pseudo-random grid', () => {
    const payloadA =
      'CAREFLOW OPD | Token #402 | Riya Sharma (CF-2026-0402) | Cardiology | Dr. Vikram Sen | 2026-12-13 10:30 AM';
    const payloadB =
      'CAREFLOW OPD | Token #403 | Arjun Mehta (CF-2026-0403) | Dermatology | Dr. Kavita Shukla | 2026-12-13 11:00 AM';

    const expectedQr = QRCode.create(payloadA, { errorCorrectionLevel: 'M' });
    const expectedViewBoxSize = expectedQr.modules.size + 8;

    const { container, rerender } = render(<CareFlowQrCode seed={payloadA} ariaLabel="OPD boarding QR" />);
    const svg = screen.getByRole('img', { name: 'OPD boarding QR' });
    expect(container.querySelector('.qr-laser')).not.toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', `0 0 ${expectedViewBoxSize} ${expectedViewBoxSize}`);
    expect(expectedQr.modules.size).toBeGreaterThanOrEqual(29);
    const pathA = svg.querySelector('path')?.getAttribute('d') || '';
    expect(pathA.startsWith('M4,4h7v1h-7z')).toBe(true);
    expect(pathA.length).toBeGreaterThan(200);

    rerender(<CareFlowQrCode seed={payloadB} ariaLabel="OPD boarding QR" />);
    const pathB = screen.getByRole('img', { name: 'OPD boarding QR' }).querySelector('path')?.getAttribute('d') || '';
    expect(pathB).not.toEqual(pathA);
  });

  it('renders dark obsidian Admin Command Console with approvals, queue telemetry, and zero light-only root leakage', async () => {
    localStorage.setItem('careflow_admin_authenticated', '1');
    vi.spyOn(apiClient, 'getPublicQueueBoard').mockResolvedValue({
      date: todayIsoDate(),
      now_serving: [],
      waiting_queue: [],
      total_active: 0,
    });
    vi.spyOn(apiClient, 'getAiMetrics').mockResolvedValue(null as never);
    vi.spyOn(apiClient, 'getStaffApplications').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getStaffQueue').mockResolvedValue([]);

    const { container } = renderWithProviders('/admin');

    expect(await screen.findByText(/Staff Verification Queue/i)).toBeInTheDocument();
    expect(screen.getByText(/Live OPD Token Snapshot/i)).toBeInTheDocument();
    expect(container.querySelector('.careflow-admin-root.careflow-obsidian-shell')).toBeInTheDocument();
    expect(container.querySelector('.careflow-patient-root')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reports & AI ML/i }));
    expect(await screen.findByText(/Retrain/i)).toBeInTheDocument();
  });

  it('renders dark obsidian Doctor, Nurse, and Receptionist portals with animated sidebar glider and isolated staff roots', async () => {
    tokenStore.setStaffTokens('staff-access', 'staff-refresh');
    vi.spyOn(apiClient, 'getStaffQueue').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getDoctors').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getNotifications').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getDoctorAvailability').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getDoctorPatients').mockResolvedValue(null as never);

    // Doctor Suite
    localStorage.setItem(
      'careflow_staff_user',
      JSON.stringify({
        id: 1,
        name: 'Dr. Priya Sharma',
        email: 'priya@careflow.in',
        role: 'Doctor',
        department: 'General Medicine',
      }),
    );
    const doctorRender = renderWithProviders('/doctor');
    expect(await screen.findByText('CareFlow MD')).toBeInTheDocument();
    expect(screen.getByText(/Live Consultation Queue/i)).toBeInTheDocument();
    expect(screen.getByText(/Queue Composition/i)).toBeInTheDocument();
    expect(doctorRender.container.querySelector('.careflow-staff-root.careflow-obsidian-shell')).toBeInTheDocument();
    expect(doctorRender.container.querySelector('.sidebar-active-glider')).toBeInTheDocument();
    expect(doctorRender.container.querySelector('.careflow-patient-root')).not.toBeInTheDocument();
    doctorRender.unmount();

    // Nurse Portal
    localStorage.setItem(
      'careflow_staff_user',
      JSON.stringify({
        id: 2,
        name: 'Sister Ananya Nair',
        email: 'ananya@careflow.in',
        role: 'Nurse',
        department: 'OPD Triage',
      }),
    );
    const nurseRender = renderWithProviders('/nurse');
    expect(await screen.findByText('CareFlow Nurse')).toBeInTheDocument();
    expect(nurseRender.container.querySelector('.careflow-staff-root.careflow-obsidian-shell')).toBeInTheDocument();
    expect(nurseRender.container.querySelector('.sidebar-active-glider')).toBeInTheDocument();
    expect(nurseRender.container.querySelector('.careflow-patient-root')).not.toBeInTheDocument();
    nurseRender.unmount();

    // Receptionist Portal
    localStorage.setItem(
      'careflow_staff_user',
      JSON.stringify({
        id: 3,
        name: 'Meera Kulkarni',
        email: 'meera@careflow.in',
        role: 'Receptionist',
        department: 'Front Desk',
      }),
    );
    const recepRender = renderWithProviders('/receptionist');
    expect(await screen.findByText('CareFlow Desk')).toBeInTheDocument();
    expect(screen.getByText(/Today's Live Queue/i)).toBeInTheDocument();
    expect(recepRender.container.querySelector('.careflow-staff-root.careflow-obsidian-shell')).toBeInTheDocument();
    expect(recepRender.container.querySelector('.sidebar-active-glider')).toBeInTheDocument();
    expect(recepRender.container.querySelector('.careflow-patient-root')).not.toBeInTheDocument();
  });

  it('formats CareFlow AI markdown, numbered steps, key-value bullets, and clinical disclaimers cleanly without raw asterisks', () => {
    const richText = [
      'Patient Clinical Summary for Riya Sharma:',
      '• Blood Group: B+',
      '• Known Allergies: None reported',
      '',
      'Follow these booking steps:',
      '1. Open **Cardiology** slot picker.',
      '2. Confirm within **15 minutes** before visit.',
      '',
      'Disclaimer: AI generated for clinical reference only.',
    ].join('\n');

    const firstRender = render(
      <AiFormattedResponse
        text={richText}
        bulletPoints={[
          'Blood Group: B+', // duplicate of inline bullet -> must deduplicate
          'Carry prior ECG strips to the clinic',
        ]}
        guidanceTitle="Clinical Guidance & Next Steps"
        variant="obsidian"
      />,
    );

    expect(firstRender.container.textContent).not.toContain('**');
    expect(screen.getByText('Cardiology').tagName).toBe('STRONG');
    expect(screen.getByText('15 minutes').tagName).toBe('STRONG');
    expect(firstRender.container.querySelectorAll('ol li')).toHaveLength(2);
    expect(screen.getAllByText('Blood Group:')).toHaveLength(1);
    expect(screen.getByText(/Carry prior ECG strips to the clinic/i)).toBeInTheDocument();
    expect(screen.getByText(/AI generated for clinical reference only/i)).toBeInTheDocument();
    firstRender.unmount();

    render(
      <ToastProvider>
        <PatientAiCareTab
          activeSession={{
            id: 'sess_1',
            title: 'Cardiology Triage',
            updatedAt: new Date().toISOString(),
            messages: [
              {
                id: 'ai_1',
                sender: 'ai',
                timestamp: '21:30',
                triageSource: 'ml_nlp_classifier',
                confidence: 0.94,
                text: 'Consulting **Cardiology** with Dr. Vikram Sen is recommended for proper evaluation:',
                bulletPoints: ['Avoid strenuous exertion until evaluated by a cardiologist'],
                recommendation: {
                  department: 'Cardiology',
                  doctor: 'Dr. Vikram Sen',
                  urgency: 'Urgent Consultation',
                  explanation: 'Evaluates **heart rhythm** and blood pressure.',
                  emergency: false,
                },
                suggestedFollowUps: ['Book appointment with Cardiology'],
              },
            ],
          }}
          sending={false}
          onSendMessage={async () => {}}
          onRetryLast={async () => {}}
          onFeedback={async () => {}}
          onNewChat={() => {}}
          onClearChat={() => {}}
          onBookAppointment={() => {}}
          onOpenQueueBoard={() => {}}
          onOpenRecords={() => {}}
        />
      </ToastProvider>,
    );

    expect(screen.getByText('ML Triage Classifier')).toBeInTheDocument();
    expect(screen.getByText('ML 94%')).toBeInTheDocument();
    expect(screen.getByText('Clinical Guidance & Next Steps')).toBeInTheDocument();
    expect(screen.getByText('heart rhythm').tagName).toBe('STRONG');
  });

  it('shows previously logged-in accounts in Google OAuth 2.0 picker for instant reuse and allows OAuth 2.0 sign-in', async () => {
    localStorage.setItem(
      'careflow_remembered_patient_accounts',
      JSON.stringify([
        {
          email: 'jainstakes@gmail.com',
          name: 'Jainstakes',
          provider: 'google',
          lastUsedAt: new Date().toISOString(),
        },
        {
          email: 'riya@example.com',
          name: 'Riya Sharma',
          provider: 'password',
          lastUsedAt: new Date().toISOString(),
        },
      ]),
    );

    vi.spyOn(apiClient, 'getGoogleOAuthConfig').mockResolvedValue({
      configured: true,
      client_id: '419041373568-b1tbl26jdda9snihkdd1medbgah19ks6.apps.googleusercontent.com',
      redirect_uri: 'http://127.0.0.1:3001/patient/login',
      mode: 'oauth2',
    });

    const loginGoogleSpy = vi.spyOn(apiClient, 'loginWithGoogle').mockResolvedValue({
      access: 'google-access',
      refresh: 'google-refresh',
      oauth_configured: true,
      patient: {
        name: 'Jainstakes',
        email: 'jainstakes@gmail.com',
        mobile: '',
        date_of_birth: null,
        gender: '',
        address: '',
        allergies: '',
        blood_group: '',
        chronic_conditions: '',
      },
    });
    vi.spyOn(apiClient, 'getPatientAppointments').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getNotifications').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getDepartments').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getDoctors').mockResolvedValue([]);

    renderWithProviders('/patient/login');

    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));

    expect(await screen.findByText(/OAuth 2\.0 Ready/i)).toBeInTheDocument();
    expect(screen.getByText('Jainstakes')).toBeInTheDocument();
    expect(screen.getByText('jainstakes@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('Riya Sharma')).toBeInTheDocument();
    expect(screen.getByText('riya@example.com')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Use another Google account \(OAuth 2\.0\)/i }),
    ).toBeInTheDocument();

    // Remove second saved account cleanly
    fireEvent.click(screen.getByRole('button', { name: /Remove riya@example\.com/i }));
    expect(screen.queryByText('riya@example.com')).not.toBeInTheDocument();

    // 1-click sign back into previously logged-in Google account
    fireEvent.click(screen.getAllByRole('button', { name: /Jainstakes/i })[0]);
    await waitFor(() => {
      expect(loginGoogleSpy).toHaveBeenCalledWith({
        email: 'jainstakes@gmail.com',
        name: 'Jainstakes',
      });
    });
  });

  it('collapses Doctor ObsidianStaffSidebar symmetrically with centered icon controls and renders site-wide custom dropdowns & calendars', async () => {
    tokenStore.setStaffTokens('staff-access', 'staff-refresh');
    vi.spyOn(apiClient, 'getStaffQueue').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getDoctors').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getNotifications').mockResolvedValue([]);
    localStorage.setItem(
      'careflow_staff_user',
      JSON.stringify({
        id: 1,
        name: 'Dr. Priya Sharma',
        email: 'priya@careflow.in',
        role: 'Doctor',
        department: 'Cardiology',
      }),
    );

    const docView = renderWithProviders('/doctor');
    expect(await screen.findByText('CareFlow MD')).toBeInTheDocument();
    expect(docView.container.querySelectorAll('select')).toHaveLength(0);
    expect(docView.container.querySelectorAll('input[type="date"]')).toHaveLength(0);

    // Toggle collapse from desktop sidebar footer -> verify collapsed 80px rail has centered icon controls
    fireEvent.click(screen.getByRole('button', { name: /Collapse Sidebar/i }));
    const expandBtn = await screen.findByRole('button', { name: /Expand Sidebar/i });
    expect(expandBtn).toBeInTheDocument();
    expect(docView.container.querySelector('aside')?.className).toContain('w-[80px]');
    fireEvent.click(expandBtn);
    expect(await screen.findByRole('button', { name: /Collapse Sidebar/i })).toBeInTheDocument();
    docView.unmount();

    // Test reusable ObsidianSelect & ObsidianDatePicker interaction + search + Month/Year drilldown
    let chosenDept = '';
    let chosenDate = '';
    const Harness = () => {
      const [dept, setDept] = React.useState('Cardiology');
      const [dateVal, setDateVal] = React.useState('2026-12-15');
      return (
        <div>
          <ObsidianSelect
            ariaLabel="Pick Department"
            value={dept}
            options={['Cardiology', 'Dermatology', 'Neurology', 'Orthopedics', 'Pediatrics', 'ENT']}
            onChange={(v) => {
              setDept(v);
              chosenDept = v;
            }}
          />
          <ObsidianDatePicker
            ariaLabel="Pick Clinical Date"
            value={dateVal}
            onChange={(d) => {
              setDateVal(d);
              chosenDate = d;
            }}
          />
        </div>
      );
    };

    const harnessView = render(<Harness />);
    fireEvent.click(screen.getByRole('combobox', { name: /Pick Department/i }));
    const listbox = await screen.findByRole('listbox', { name: /Pick Department/i });
    expect(listbox.className).toContain('careflow-obsidian-popover');
    fireEvent.change(screen.getByPlaceholderText(/Search options/i), { target: { value: 'Neuro' } });
    fireEvent.click(screen.getByRole('option', { name: /Neurology/i }));
    expect(chosenDept).toBe('Neurology');

    fireEvent.click(screen.getByRole('button', { name: /Pick Clinical Date/i }));
    const dateDialog = await screen.findByRole('dialog', { name: /Pick Clinical Date/i });
    expect(dateDialog.className).toContain('careflow-obsidian-popover');
    // Drill up to Months view, pick Jan, then pick day 20
    fireEvent.click(screen.getByRole('button', { name: /December 2026/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Jan$/i }));
    const day20 = Array.from(dateDialog.querySelectorAll('button')).find(
      (b) => !b.disabled && b.textContent?.trim() === '20',
    );
    expect(day20).toBeTruthy();
    fireEvent.click(day20!);
    expect(chosenDate).toBe('2026-01-20');
    harnessView.unmount();
  });

  it('defaults to light clinical mode, persists dark mode toggle, generates ink-spread polygons, and triggers View Transitions', async () => {
    document.documentElement.dataset.theme = '';
    document.documentElement.classList.remove('dark');

    // Verify organic multi-lobe ink-spreading clip-path keyframes
    const frames = buildInkPolygonFrames(200, 120, 800);
    expect(frames).toHaveLength(8);
    expect(frames[0]).toMatch(/^polygon\(/);
    expect(frames[0].split(',')).toHaveLength(72);
    expect(frames[0]).toContain('200px 120px');
    expect(frames[frames.length - 1]).not.toBe(frames[0]);

    const animateMock = vi.fn().mockReturnValue({
      finished: Promise.resolve(),
    });
    Object.defineProperty(document.documentElement, 'animate', {
      configurable: true,
      writable: true,
      value: animateMock,
    });

    const transitionFinished = Promise.resolve();
    const startViewTransitionSpy = vi.fn((cb: () => void) => {
      cb();
      return {
        ready: Promise.resolve(),
        finished: transitionFinished,
        updateCallbackDone: Promise.resolve(),
      };
    });
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: startViewTransitionSpy,
    });

    const firstMount = render(
      <ThemeProvider>
        <ThemeToggleButton />
      </ThemeProvider>,
    );

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    const toggleBtn = screen.getByRole('button', { name: /Switch to Dark Mode/i });
    fireEvent.click(toggleBtn, { clientX: 320, clientY: 42 });

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('dark');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(localStorage.getItem('careflow_theme')).toBe('dark');
    });

    expect(startViewTransitionSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Switch to Light Mode/i })).toBeInTheDocument();

    firstMount.unmount();

    // Verify persisted dark theme restores on subsequent mount
    const secondMount = render(
      <ThemeProvider>
        <ThemeToggleButton compact />
      </ThemeProvider>,
    );
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: /Switch to Light Mode/i })).toBeInTheDocument();
    secondMount.unmount();

    // Restore clean default state
    delete (document as { startViewTransition?: unknown }).startViewTransition;
    localStorage.removeItem('careflow_theme');
    document.documentElement.dataset.theme = 'light';
    document.documentElement.classList.remove('dark');
  });

  it('syncs hero showcase video playback with workflow stepper, playback/mute controls, live cards, and vector fallback', async () => {
    (window as unknown as { __CAREFLOW_APK__?: boolean }).__CAREFLOW_APK__ = false;
    vi.spyOn(apiClient, 'getPublicQueueBoard').mockResolvedValue({
      date: todayIsoDate(),
      now_serving: [],
      waiting_queue: [],
      total_active: 0,
    });
    vi.spyOn(apiClient, 'getDepartments').mockResolvedValue([]);
    vi.spyOn(apiClient, 'getDoctors').mockResolvedValue([]);

    const { container } = renderWithProviders('/');

    const heroVideo = screen.getByLabelText(
      /CareFlow Hospital Outpatient Platform Showcase Video/i,
    ) as HTMLVideoElement;
    expect(heroVideo).toBeInTheDocument();
    expect(heroVideo.getAttribute('src')).toBe('/videos/careflow-hero.mp4');
    expect(heroVideo.autoplay).toBe(true);
    expect(heroVideo.loop).toBe(true);
    expect(heroVideo.muted).toBe(true);

    // Click Receptionist in stepper -> seeks video to Reception Desk chapter (7.8s)
    const tablist = screen.getByRole('tablist', { name: /Patient flow steps/i });
    const receptionistBtn = Array.from(tablist.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Receptionist',
    )!;
    fireEvent.click(receptionistBtn);
    expect(screen.getByText(/03 • Reception Desk/i)).toBeInTheDocument();
    expect(Math.abs(heroVideo.currentTime - 7.8)).toBeLessThan(0.1);

    // Simulate timeupdate reaching 17.5s -> syncs chapter 6 and Role Panel highlight
    Object.defineProperty(heroVideo, 'duration', { value: 20, configurable: true });
    Object.defineProperty(heroVideo, 'currentTime', { value: 17.5, configurable: true, writable: true });
    fireEvent.timeUpdate(heroVideo);
    expect(await screen.findByText(/06 • Unified Portals/i)).toBeInTheDocument();
    expect(container.querySelector('.role-panel')?.className).toContain('is-video-synced');

    // Toggle audio mute state
    const muteToggle = screen.getByRole('button', { name: /Unmute hero video sound/i });
    fireEvent.click(muteToggle);
    expect(screen.getByRole('button', { name: /Mute hero video sound/i })).toBeInTheDocument();
    expect(heroVideo.muted).toBe(false);

    // Switch to interactive vector scene and back to video
    fireEvent.click(screen.getByRole('button', { name: /3D Scene/i }));
    expect(
      screen.getByRole('img', { name: /Hospital reception desk with physician/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Play Motion Video/i }));
    expect(
      screen.getByLabelText(/CareFlow Hospital Outpatient Platform Showcase Video/i),
    ).toBeInTheDocument();
  });
});
