# CareFlow — Complete System Features & UI/UX Page Blueprint

> **Purpose of This Document:** Feed this specification (in whole or page-by-page) into **Gemini** to design modern UI/UX screens in HTML + Tailwind CSS / React JSX for every page, tab, card, chart, and modal in **CareFlow**. Once generated, every interactive element described below maps cleanly to existing React state handlers and Django REST API endpoints so zero functionality is lost during integration.

---

## 1. Tech Stack & Project Architecture

| Layer | Technology | Location |
| :--- | :--- | :--- |
| **Frontend Web App** | React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + React Router v7 + Lucide Icons + Recharts | [frontend/](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend) (`http://127.0.0.1:3001/`) |
| **Backend REST API** | Django + Django REST Framework + SimpleJWT (`30m` access / `7d` refresh) + scikit-learn ML | [backend/](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/backend) (`http://127.0.0.1:8001/api/patient`) |
| **Mobile App Target** | Responsive Mobile Website (`/`) + APK Mobile Shell ([MobileAppRoleLanding.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/common/MobileAppRoleLanding.tsx), activated via Capacitor/WebView/`?app=apk`) | [platform.ts](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/utils/platform.ts) |

### Master Route Sitemap ([App.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/App.tsx))
| Route | Page Component | Audience |
| :--- | :--- | :--- |
| `/` | `RoleSelectionPage` (Website Landing + Role Portal; `MobileAppRoleLanding` when in APK) | Public / All Roles |
| `/splash` | `SplashScreen` | App Startup (auto-redirects to `/` after `1100ms`) |
| `/patient/login` | `PatientLoginPage` | Patient |
| `/patient/register` | `PatientRegisterPage` | Patient |
| `/patient` | `PatientDashboardPage` (6 Workspace Tabs + Modals) | Authenticated Patient (`JWT`) |
| `/staff/login` | `StaffLoginPage` (supports `?role=doctor` and `?role=receptionist`) | Doctor / Nurse / Receptionist |
| `/staff/register` | `StaffRegisterPage` (3 Roles + 3 Document Uploads) | Prospective Medical Staff |
| `/doctor` | `DoctorDashboardPage` (11 Workspace Tabs + Analytics + e-Rx) | Authenticated Doctor |
| `/nurse` | `NurseDashboardPage` (4 Tabs + Triage & Vitals Escalation) | Authenticated Nurse / Staff |
| `/receptionist` | `ReceptionistDashboardPage` (9 Tabs + Token Slip Print + Desk Modals) | Authenticated Receptionist |
| `/admin/login` | `AdminLoginPage` | Hospital Administrator |
| `/admin` | `AdminDashboardPage` (5 Tabs + Credential Approvals + AI ML Console) | Authenticated Admin |

---

## 2. Prompt Rules for Gemini When Generating UI/UX

When asking Gemini to generate UI for any screen below, instruct it:
1. **Output Framework:** Provide clean HTML with Tailwind CSS (or React JSX + Tailwind classes) and self-contained SVG icons/illustrations.
2. **Preserve Every Data Element & Action:** Every input field, filter chip, status badge, button, table column, modal trigger, and empty state listed under a page **must exist visually** in the generated design so existing click handlers and API calls attach cleanly.
3. **Theme Consistency Option:** Choose either:
   - **Option A — Unified Dark Obsidian Glassmorphism (Matching the Landing Page):** Background radial `#050a16` → `#0d1c3d`, frosted glass cards `rgba(12, 22, 46, 0.58)` with `backdrop-filter: blur(18px)`, luminous cyan (`#22d3ee`), electric indigo (`#6366f1`), violet (`#a855f7`), emerald (`#34d399`), Plus Jakarta Sans typography.
   - **Option B — Clinical Light Dashboards + Obsidian Auth/Landing:** Keep `/` and auth entry screens dark obsidian (`#071A2D` / `#050a16`) and internal clinical dashboards crisp slate light mode (`#F8FAFC` / `#0F172A` sidebar / `#2563EB` blue primary / `#7C5CFC` Patient AI accent / `#0D9488` Nurse Teal).
4. **Responsive Requirements:** Every page must render cleanly at both **Desktop (`1280px+`)** and **Mobile Web (`390px`)** with zero horizontal scroll overflow (`overflow-x: clip`), mobile drawer or bottom quick navigation bar, and bottom padding clearance where a floating **AI Care** orb (`fixed bottom-6 right-7`) is present.

---

## 3. Clinical Domain Reference Data ([careflow.ts](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/types/careflow.ts))

### 3.1 15 Hospital Departments & Default Specialist Roster
| Department | Default Physician | Department | Default Physician |
| :--- | :--- | :--- | :--- |
| General Medicine | Dr. Priya Sharma | ENT | Dr. Meera Iyer |
| Cardiology | Dr. Vikram Sen | Dentistry | Dr. Nisha Kapoor |
| Neurology | Dr. Arjun Mehta | Pulmonology | Dr. Rohan Nair |
| Pediatrics | Dr. Sneha Roy | Gastroenterology | Dr. Emily Joseph |
| Orthopedics | Dr. Rajesh Khanna | Psychiatry | Dr. Devika Menon |
| Dermatology | Dr. Kavita Shukla | Oncology | Dr. Aditya Rao |
| Gynecology | Dr. Sunita Rao | Emergency Medicine | Emergency Response Team |
| Ophthalmology | Dr. Kabir Verma | — | — |

### 3.2 16 Booking Time Slots (30-Minute Intervals)
`09:00 AM`, `09:30 AM`, `10:00 AM`, `10:30 AM`, `11:00 AM`, `11:30 AM`, `12:00 PM`, `12:30 PM`, `02:00 PM`, `02:30 PM`, `03:00 PM`, `03:30 PM`, `04:00 PM`, `04:30 PM`, `05:00 PM`, `05:30 PM`.

### 3.3 Seeded Demo Accounts (Shown as Quick Fill / Documentation Helpers)
- **Doctor Demo:** `priya.sharma@hospital.org` / `DoctorPass123!`
- **Receptionist Demo:** `receptionist@hospital.org` / `ReceptionPass123!`
- **Admin Console:** `admin@hospital.com` / `admin123`

---

## 4. Detailed Page-by-Page Feature Specifications

---

### Page 0: Splash Screen (`/splash`)
- Centered branded CareFlow emblem (`HeartPulse`), `"CareFlow"` title, `"Smart Hospital Queue & Outpatient Portal"` subtitle, `"Enter CareFlow"` CTA button, auto-redirects to `/` after `1100ms`.

---

### Page 1: Public Website Landing & Role Portal (`/`)
**Files:** [RoleSelectionPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/auth/RoleSelectionPage.tsx), [ReceptionHeroIllustration.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/common/ReceptionHeroIllustration.tsx), [WebsiteLandingSections.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/common/WebsiteLandingSections.tsx)

#### A. Above-the-Fold Obsidian Hero + Role Launcher
1. **Sticky Top Website Header Bar (`Overview`, `Workflow`, `AI Care`, `Physicians`, `FAQ`, `Support`):**
   - Left: Brand emblem (glowing cyan medical cross SVG) + `"CareFlow / Smart Reception & Patient Flow"`.
   - Center (Desktop): Website section links (`Overview`, `Workflow`, `AI Care`, `Physicians`, `FAQ`, plus `Support` modal trigger).
   - Right: **`OPD LIVE`** pulsating emerald pill button → opens Live Queue modal, **Notifications Bell** with cyan unread indicator + frosted **`Live Alerts`** popover + **`Mark all read`** action, and Quick Sign-In avatar (`CF`) → `/patient/login`.
2. **Hero Stage & Interactive Process Stepper:**
   - Eyebrow `"GOOD TO SEE YOU BACK,"`, Gradient Hero Headline `"CareFlow Reception"`, subtitle `"Manage patients, queue, and appointments — all in one place."`.
   - Capsule Stepper: **`Patient › Receptionist › Queue › Doctor`** — clicking any step triggers a focus pulse ring on matching cards & illustration characters.
   - Custom layered SVG scene (indoor plant, Doctor with tablet & stethoscope, Receptionist behind luminous cross desk `"RECEPTION & APPOINTMENTS"`, Patient holding QR pass phone, glowing orbital floor ellipses).
   - **3 Floating Telemetry Cards (Synced to `GET /queue-board/` with `A-104` fallback):**
     - **Queue Board Card:** `COUNTER 02`, `NOW SERVING`, neon token `#A-104`, Doctor name, `Next: ...`, `Wait ~ ... min` pill (clicking opens Live Queue modal).
     - **Token Issued Card:** Green check badge, Cyan QR icon tile, `#A-104 • Check-In`, `Receptionist Verified • Queue Assigned`.
     - **Appointment Card:** Emerald calendar icon tile, `10:30 AM`, Doctor name, Department name.
3. **Live Clinical Telemetry Bar:**
   - Heartbeat pulse icon + oscillating BPM readout (`71–73 BPM SMART CLINICAL TELEMETRY`), animated HTML5 Canvas ECG trace with glowing moving dot, `SYNCED` pill.
4. **Right Floating Role Selection Panel:**
   - Mini brand header, **`Live Queue`** button, **`Copy Portal Link`** clipboard button, `"Choose how you want to continue"`, Cyan Security Shield Banner (`"Secure access for every member of your care team."`).
   - **4 Role Cards (Hover glow + arrow transition):**
     1. **Patient** (`→ /patient/login`): Book appointments, track live queue & medical records.
     2. **Doctor** (`→ /staff/login?role=doctor`): Treat patients, consultations, clinical notes & prescriptions.
     3. **Receptionist** (`→ /staff/login?role=receptionist`): Patient registration, token generation, triage & doctor availability.
     4. **Admin** (`→ /admin/login`): Review and approve professional accounts.

#### B. Scrollable Website Sections Below the Hero Fold
6. **Section 1 — Hospital Telemetry Metrics Strip (`#hospital-stats`):** 4 glass metric cards (`15+ Specialties`, `Active OPD Queue` with Live Board link, `AI Care Engine ML Active`, `24 / 7 Emergency Desk` opening Emergency Modal).
7. **Section 2 — End-to-End Workflow (`#how-it-works`):** `"How CareFlow Eliminates Waiting Confusion"` + 4 numbered feature cards (`01 AI Triage & Smart Booking`, `02 Instant QR Token & Reception`, `03 Vitals Triage & Wait ML`, `04 Digital Consult & e-Rx`) + `"Book an Appointment"` CTA.
8. **Section 3 — Interactive AI Symptom Care Assistant (`#ai-care-section`):** Quick clickable symptom chips (`Severe headache and dizziness`, `Itching and red rash on arms`, `Chest pain and shortness of breath`, `Toothache with gum swelling`), text input + `Analyze` CTA calling `POST /ai/chat/` (with offline engine fallback), displaying suggested department card, recommended doctor, urgency badge, clinical explanation, and `"Sign In & Book Visit →"` button.
9. **Section 4 — Specialties & Live Physicians Directory (`#specialties-doctors`):** Filter chips (`All` + departments from `/departments/`), responsive 3-column physician card grid fetched from `/doctors/` showing green/red duty dot, doctor name, specialty, qualification, `"Available Today" / "Away"`, and `"Book →"` CTA, plus `"New Patient? Register Account"` link.
10. **Section 5 — Role Workspaces Ecosystem (`#portal-features`):** 3 highlight cards covering Patient Portal, Doctor & Nurse Suite, and Reception & Admin Governance.
11. **Section 6 — Interactive FAQ Accordion & Website Footer (`#faq-footer`):** 4 expandable Q&A items, quick buttons (`View Live Queue Display`, `Help & Support`), and Footer quick links (`Patient Portal`, `Doctor Sign In`, `Reception Desk`, `Admin Console`).

#### C. Dedicated APK Mode (`MobileAppRoleLanding` — when `isNativeApkApp()` is true)
- Native compact header (`CareFlow / Mobile Application` + `LIVE QUEUE`), tap-to-open `NOW SERVING • OPD LIVE` card, security prompt banner, 4 compact role tiles, and pinned 3-button bottom app bar (`Queue Board`, `Help Desk`, `Emergency`).

---

### Page 2: Patient Login (`/patient/login`)
**File:** [PatientLoginPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/auth/PatientLoginPage.tsx)
- **Split Desktop Layout / Compact Mobile Hero Visual:** Left auth card (`max-w-[440px]`) + Right `HospitalWorkflowVisual` showcase (`#PT-101`).
- **UI Elements & Controls:**
  - Top bar: `← Roles` back button + `PATIENT PORTAL` badge.
  - Inline error alert box.
  - Inputs: **Email or Mobile Number** (pre-filled from remembered email), **Password** (with Clear `X` button + Eye show/hide toggle).
  - Actions: **`Forgot Password?`** (opens `ForgotPasswordModal`), **`Sign In`** primary button (`POST /auth/login/`), **`OR`** divider, **`Continue with Google`** button (opens `GoogleAccountPickerModal` checking `/auth/google/config/` + quick email link / OAuth login via `POST /auth/google/`), and footer link **`Create Account`** (`→ /patient/register`).

---

### Page 3: Patient Registration (`/patient/register`)
**File:** [PatientRegisterPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/auth/PatientRegisterPage.tsx)
- **Form Fields & Live Validation:**
  - `Full Name *`, `Email Address *`, `Mobile Number *`, `Gender` (`Select / Male / Female / Other`), `Date of Birth` (`date` max today), `Password *` (min 8 chars + live length meter badge), `Confirm Password *` (live `"Passwords match"` / `"Passwords do not match"` feedback).
  - Primary CTA: **`Create Account`** (`POST /auth/register/`) → opens registration success confirmation modal leading to `/patient/login`.
  - Secondary CTA: **`Sign up with Google`** button → `GoogleAccountPickerModal`.

---

### Page 4: Staff Login (`/staff/login`)
**File:** [StaffLoginPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/auth/StaffLoginPage.tsx)
- **Query Param Awareness:** Reads `?role=doctor` or `?role=receptionist` to pre-fill demo email automatically.
- **UI Elements & Controls:**
  - `← Roles` back button + `STAFF PORTAL` badge, `"Clinical Staff Sign In"` heading (`Doctor, Receptionist & Nurse workspace access`).
  - Inputs: `Email or Mobile Number`, `Password` (Clear + Visibility toggle).
  - **`Forgot Password?`** (`ForgotPasswordModal` with `isStaff` instructions), **`Create Account`** link (`→ /staff/register`), **`Sign In to Workspace`** submit (`POST /auth/staff-login/` with verification gating), routing by role to `/doctor`, `/receptionist`, or `/nurse`.
  - **Quick Demo Credentials Box:** `Doctor Demo` fill button, `Receptionist Demo` fill button, and `Open Nurse Triage Desk` direct button.

---

### Page 5: Staff Registration (`/staff/register`)
**File:** [StaffRegisterPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/auth/StaffRegisterPage.tsx)
- **Multi-Field Verification Form (`POST /auth/staff-register/`):**
  - **Role Card Selector (`3` cards):** `Doctor`, `Receptionist`, `Nurse`.
  - **Department Dropdown:** All 15 `HOSPITAL_DEPARTMENTS`.
  - **Profile Fields:** `Full Name *`, `Professional Email *`, `Mobile Number *`, `Hospital / Clinic Name`, `City / Location`, `Medical License Number *` (or `Staff / Employee ID Number *` for Receptionist/Nurse).
  - **3 Document Upload / Reference Inputs (`accept=".pdf,.jpg,.jpeg,.png"`):**
    1. `Degree / Qualification Certificate Reference *` + `Upload` button
    2. `Government Identity Proof Reference *` + `Upload` button
    3. `Professional / Employment Registration Certificate *` + `Upload` button
  - **Security:** `Password *` (min 8 chars), `Confirm Password *`.
  - Submitting saves a `pending` application for Admin approval and displays confirmation modal.

---

### Page 6: Admin Login (`/admin/login`)
**File:** [AdminLoginPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/auth/AdminLoginPage.tsx)
- **Split Layout:** Left Admin sign-in card + Right `AdminCommandVisual` dashboard preview graphic.
- **Controls:** `← Roles`, `ADMIN PORTAL` badge, `Admin Email`, `Password` (Clear + Show/Hide), **`Access Admin Console`** button, **`Fill Admin Demo (admin@hospital.com)`** helper link, security footer.

---

### Page 7: Patient Dashboard (`/patient`)
**Files:** [PatientDashboardPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/patient/PatientDashboardPage.tsx), [PatientGlobalSearchBar.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientGlobalSearchBar.tsx), [PatientAiCareTab.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientAiCareTab.tsx), [PatientBookAppointmentTab.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientBookAppointmentTab.tsx), [PatientVisitsTab.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientVisitsTab.tsx), [PatientRecordsAndProfileTabs.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientRecordsAndProfileTabs.tsx)

#### Global Shell (Persistent Around All 6 Tabs)
- **Collapsible Sidebar (`250px` desktop / slide-over mobile drawer / mobile bottom nav):** Brand header, `New AI Chat` shortcut, 6 workspace tabs (**Home**, **AI Assistant**, **Book Appointment**, **My Visits**, **Medical Records**, **Profile**), **Recent AI Chats** nested session history switcher under AI Assistant, **Help & Support** modal trigger, **Patient Account** & **Logout**.
- **Top Header:** Sidebar toggle button, **Global Search Bar** (`GET /search/?q=...` debounced 300ms returning categorized results: Doctors, Departments, Appointments, Medical Records with direct deep-links), **Emergency** SOS trigger (`EmergencyModal`), **Notifications Bell** (unread badge + Notifications modal), **Account Avatar Dropdown** (My Profile, My Visits, Medical Records, Live OPD Queue modal, Logout).
- **Floating AI Care Orb (`fixed bottom-6 right-7`, hidden on `AI Assistant` tab):** Opens slide-over `FloatingAiWidget`.

#### 6 Patient Workspace Tabs
1. **Home Tab:**
   - Personalized greeting (`Hello, <FirstName>`).
   - **Hero Live Queue Card:** If active visit exists → displays Department, Token `#`, Doctor name, Time slot, People Ahead count, Predicted Wait Minutes, Live Status badge (`calling` / `waiting` / `upcoming`), and Triage Alerts if recorded; otherwise renders quick CTA to book or consult AI.
   - **Quick Action Cards (4):** `AI Symptom Care`, `Book Appointment`, `Live OPD Queue Board`, `Medical Records`.
   - **Care Guide & Upcoming Visit Preview.**
2. **AI Assistant Tab (`AI Care Studio`):**
   - Header bar: New Chat (`+`), Clear Chat confirmation, Guide Drawer toggle (`Care Guide` right panel with quick links to Live Queue, Records, Direct Booking, Hospital Helpline).
   - Empty State: 4 symptom cards (`I have a fever`, `I have a headache`, `I have stomach pain`, `I'm having breathing problems`) + 4 quick FAQ chips.
   - Conversation Thread: User & AI bubbles (`POST /ai/chat/`), Emergency Red-Flag Alert Cards with **`Call 108`** action, Structured **Specialist Recommendation Card** (Department, Suggested Physician, Urgency badge, Reasoning bullets, **`Book Appointment →`** deep-link pre-selecting that exact department & doctor), **`Copy`** guidance, **`Helpful / Not Helpful`** ML feedback thumbs (`POST /ai/feedback/`), clickable **Follow-up Suggestion Chips**, retry action on errors, and Medical Disclaimer footer.
3. **Book Appointment Tab (5-Step Wizard):**
   - **Left Wizard (`~65%`):**
     - *Step 1 — Select Department:* Horizontal scrollable department cards + **`View all departments →`** searchable modal.
     - *Step 2 — Select Doctor:* Doctor cards showing qualification, specialty, availability status + **`View all doctors →`** searchable modal with department filter.
     - *Step 3 — Select Date:* Horizontal date picker pills + native `<input type="date">` (`today` to `+90 days`).
     - *Step 4 — Select Time Slot:* Grid of 16 slots (`GET /appointments/occupied_slots/` disables occupied slots and past slots on today cleanly; displays `"No slots left today"` banner if after 5:30 PM).
     - *Step 5 — Visit Notes & Confirm:* Notes textarea + **`Confirm Appointment`** (`POST /appointments/`, handles `409` conflict banner & slots refresh cleanly) → swaps/shows Confirmed Queue Token Ticket Card!
   - **Right Summary Sidebar (`~35%`):** Live Upcoming Visits quick list (with quick Reschedule & Cancel modal actions) + Recent Completed/Cancelled snapshot.
4. **My Visits Tab:**
   - Filter chips with live counts: **`All`**, **`Upcoming`**, **`Completed`**, **`Cancelled`**.
   - Auto-clean banner when cancelled visits exist (`"Cancelled visits auto-clean after 7 days, or you can remove them anytime."`) + **`Clear cancelled (N)`** bulk delete button (`POST /appointments/clear_cancelled/`).
   - Visit Cards sorted by priority status rank (`calling` → `in_consultation` → `waiting` → `checked_in` → `upcoming` → `completed` → `cancelled`) displaying Token `#`, Department, Doctor, Hospital/Clinic, Date & Time, Predicted Wait, Vitals summary (if recorded), and contextual actions:
     - Active visits: **`Reschedule`** modal (`POST /appointments/{id}/reschedule/`), **`Cancel Visit`** confirm modal (`POST /appointments/{id}/cancel/`).
     - Completed visits: **`Rate Care (1–5★)`** modal + **`View Rx / Summary`** modal.
     - Cancelled visits: **`Remove`** single item (`DELETE /appointments/{id}/`).
5. **Medical Records Tab:**
   - Segmented switcher: **`Visits`**, **`Prescriptions`**, **`Reports`** populated from patient consultations/records, plus detail inspection modal.
6. **Profile Tab:**
   - Profile Hero Card (Avatar initial, Patient badge, **`Edit Profile`** modal editing `name`, `mobile`, `gender`, `date_of_birth`, `address` saved via `PATCH /profile/`, plus **`Sign Out`** button).
   - Personal Information grid (`Full Name`, `Email`, `Mobile`, `DOB`, `Gender`, `Address`), Quick Actions panel, and bottom `"Your Health Matters"` Preventive Checkup CTA (must maintain bottom-right clearance from Floating AI Care orb).

---

### Page 8: Doctor Suite Dashboard (`/doctor`)
**Files:** [DoctorDashboardPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/doctor/DoctorDashboardPage.tsx), [DoctorQueueAndAppointments.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/doctor/DoctorQueueAndAppointments.tsx), [DoctorPatientsAndRecords.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/doctor/DoctorPatientsAndRecords.tsx), [DoctorConsultationTab.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/doctor/DoctorConsultationTab.tsx), [DoctorScheduleTab.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/doctor/DoctorScheduleTab.tsx), [DoctorAnalyticsAndExtras.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/doctor/DoctorAnalyticsAndExtras.tsx)

- **Shell:** Dark `#0F172A` collapsible 11-item sidebar + mobile drawer & mobile quick bottom nav; Top Bar with live queue search, Doctor On Duty / Off Duty availability toggle (`POST /staff/doctors/{id}/toggle-availability/`), refresh, Notifications bell badge, and doctor profile pill; Floating `AI Care` Co-Pilot (`FloatingAiWidget` with `role="Doctor"`).
- **11 Doctor Tabs:**
  1. **Dashboard Overview (Tab 0):** Gradient clinical welcome banner + KPI cards (`Today's Queue`, `Waiting / Calling`, `Completed`, `Avg Est. Wait`) + Live Consultation Queue preview (`Call` & `Consult` buttons) + Recharts **Queue Composition Donut** + **Priority Escalations** red alert list.
  2. **Today's Queue (Tab 1):** Waiting vs Called/Active sub-tabs, Priority & Status filter dropdowns, search, paginated table with **Inspect Vitals** modal, **`Call`** (`POST /appointments/{id}/call/`), **`No Show`** (`POST /appointments/{id}/no_show/`), and **`Consult`** (`POST /appointments/{id}/start_consultation/`) + Queue tips modal.
  3. **Appointments (Tab 2):** Date range pills (`Today`, `Tomorrow`, `Week`, `Month`, `All`), Status/Priority/Department filters, search, table actions (`Check-in`, `Call`, `Consult`, `Cancel`).
  4. **Patients (Tab 3):** Summary metrics + Search/Gender/Age/Department filters + Paginated Patient Table + Patient Detail Drawer (`All Visits History`, `Schedule Follow-Up` modal via `POST /staff/doctor-patients/add-follow-up/`, `Register Walk-in Patient` modal via `POST /staff/generate-token/`, jump directly to active Consult).
  5. **Consultation Workspace (Tab 4):** Active Queue Selector + Patient Context Card (Allergies alert strip, Chronic Conditions, Current Medications, Vitals Summary, Prior Visits Timeline) + Clinical Form (`Chief Symptoms`, `Duration`, `Severity`, quick template chips, `Diagnosis`, `Additional Diagnosis`, `Investigations / Lab Tests` checklist, structured `e-Prescription` Medicine Builder + common Rx presets, `Treatment Advice`, `Next Steps`, `Follow-Up Date & Time`, **`Save Draft`** `save_draft/` & **`Complete Consultation`** `complete_consultation/`).
  6. **Medical Records (Tab 5):** Filterable repository (`GET /staff/medical-records/`) across Records, Recent Prescriptions, Lab Investigations, and Patient Timeline + Printable Record Inspection Modal.
  7. **Prescriptions (Tab 6):** e-Prescription Studio composer (patient selector, diagnosis, dynamic medicine table `name / dosage / frequency / duration`, instructions, **`Issue e-Prescription`**, **`Print Rx Preview`**, and Session Issued History feed).
  8. **Schedule (Tab 7):** Summary KPIs, interactive Month Calendar with Open/Booked/Break/Unavailable indicator dots, Quick Stats Utilization Donut, Weekly Working Hours summary, Daily Slot Timeline (Appointment / Break / Unavailable / Available / Past slots with `Consult` CTA), Recent Schedule Updates feed, and 5 interactive modals (**Set 7-Day Working Hours**, **Add Break**, **Mark Unavailable**, **Add Extra Availability**, **AI Schedule Optimization**).
  9. **Reports & Analytics (Tab 8):** Range selector (`Today`, `Last 7 Days`, `Last 30 Days`, `This Month`, `This Year`), 5 KPI Growth Cards with directional trends, 4 Recharts charts (`Patients Over Time` AreaChart, `Avg Wait Time Trend` LineChart, `Peak Clinic Hours` BarChart, `Appointment Distribution` PieChart), Recent Clinical Insights list, Detailed Daily Report table, **Export CSV / Print Preview** modal, and **AI Practice Insights** modal.
  10. **Notifications (Tab 9):** Staff notification list with individual Mark Read + **`Mark All Read`**.
  11. **Settings (Tab 10):** Auto-call next toggle, emergency alert sound toggle, IT & Help Desk modal, Sign Out.

---

### Page 9: Nurse Triage & Care Center (`/nurse`)
**File:** [NurseDashboardPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/nurse/NurseDashboardPage.tsx)
- **Shell:** Dark `#0F172A` Teal-accented Sidebar + responsive mobile horizontal pills + refresh & Sign Out.
- **4 Tabs:**
  1. **Dashboard:** 4 KPIs (`Active Queue`, `Pending Triage`, `Vitals Recorded`, `Critical / High`), Patients Awaiting Pre-Consult Triage queue preview with **`Prepare / Vitals`** quick button.
  2. **Patients:** Full today's OPD queue list showing vitals completion status badges (`Vitals OK (BP)` vs `Needs Vitals`) and **`Record Vitals`** button.
  3. **Triage & Vitals:** Queue appointment dropdown + 6 vitals inputs (**Blood Pressure mmHg**, **Pulse bpm**, **Temperature °F**, **SpO₂ %**, **Weight kg**, **Height cm**) + **`Auto-escalate appointment priority if critical vitals are detected`** checkbox → `POST /appointments/{id}/record_vitals/` + Live Triage Evaluation panel displaying `triage_analysis.recommended_priority`, escalation notification (`previous_priority → appointment.priority`), and critical clinical alerts.
  4. **Shift & Availability:** Live Doctor Roster & Duty Status grid (`On Duty` / `Unavailable`) from `GET /staff/doctor-availability/`.

---

### Page 10: Receptionist Front Desk (`/receptionist`)
**File:** [ReceptionistDashboardPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/receptionist/ReceptionistDashboardPage.tsx)
- **Shell:** Dark `#0F172A` Sidebar with Amber Desk badge across **9 Tabs** + Top search (`patient, mobile, or token #`), quick **`Walk-in Token`** CTA, refresh, profile badge, and Floating `AI Care` Co-Pilot (`role="Receptionist"`).
- **9 Tabs & Core Modals:**
  1. **Dashboard:** 4 KPI cards (`Patients Today`, `Today's Appts`, `Currently Waiting`, `Checked-In`), **4 Quick Action Cards/Modals** (**Register Patient** `registerPatientAtDesk`, **Book Appointment** `bookStaffAppointment` `?for_staff=true` with past/occupied slot guards, **Generate Walk-In Token** `generateWalkInToken`, **Quick Check-In**), **Today's Live Queue** table with Department filter (`Check-In`, `Call`, `Cancel`), **Upcoming Schedule** card, and **Desk Activity Feed**.
  2. **Patient Registration:** Inline full registration form (`Full Name *`, `Mobile *`, `Email`, `Gender`, `Age`, `Blood Group`, `Allergies`, `Address`).
  3. **Appointments:** Search & Status filter table across all hospital appointments + `Check-In`, printable `Slip`, and `+ New Booking`.
  4. **Queue & Token:** Dedicated Walk-in Queue Token Generator form + Active Queue Board (`Call`) + **Printable Token Ticket Slip Modal** (`window.print()`, dashed clinic slip layout with `#token`, patient, doctor, department, priority, est wait).
  5. **Patient Directory:** Searchable registered patient cards with instant **`Book Appointment`** trigger.
  6. **Doctors & Departments:** Doctor cards with interactive **Available / Unavailable** live toggle switch (`POST /staff/doctors/{id}/toggle-availability/`).
  7. **Notifications:** Staff notifications + **`Mark All Read`**.
  8. **Settings:** Auto-open printable token slip toggle + queue call sound chime toggle.
  9. **My Profile:** Staff identity, IT Help Desk modal, Sign Out.

---

### Page 11: Admin Command Console (`/admin`)
**File:** [AdminDashboardPage.tsx](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/admin/AdminDashboardPage.tsx)
- **Shell:** `#0F172A` Command Top Header with 5 pill navigation tabs (`Overview`, `Staff Approvals` with pending count badge, `Queue Monitor`, `Appointments`, `Reports & AI ML`) + refresh + **`Exit Admin`**.
- **5 Tabs:**
  1. **Overview:** 4 KPIs (`Active Hospital Queue`, `Pending Verifications`, `Verified Staff Accounts`, `AI Model Accuracy %`), Staff Verification preview list, Live OPD Token Snapshot.
  2. **Staff Approvals:** Status filter tabs (`all`, `pending`, `approved`, `rejected`), application cards displaying Name, Role, Department, Email, Mobile, Medical License, City, Status pill, **`Inspect Docs`** modal (viewing License Number, Degree Certificate, Gov Identity Proof, Registration Certificate, Hospital & City), **`Approve`**, and **`Reject`** (updates local store + backend `/staff/applications/{id}/decision/`).
  3. **Queue Monitor:** Filter chips (`All`, `Waiting`, `In Consultation`, `Emergency`) showing hospital-wide tokens & status.
  4. **Appointments:** Staff Queue & Hospital Appointments overview feed.
  5. **Reports & AI ML:** Live `GET /ai/metrics/` cards (**Triage Intent Classifier** Algorithm, Accuracy %, Weighted F1, Samples, Classes count; **Wait-Time Regressor** MAE min, Algorithm, R² Score, Samples; **Patient Feedback Loop** Helpful ratings count, Total logged, Needs improvement, Model Version) + **`Retrain ML Models`** button (`POST /ai/metrics/`).

---

## 5. Complete Shared Modals Registry
| Modal | Triggered From | Key Interactive Features |
| :--- | :--- | :--- |
| **`PublicQueueBoardModal`** | Role Landing (`OPD LIVE` / `Live Queue`), Patient Topbar, AI Guide | Filter by department, Now Serving vs Waiting cards, active wait estimates, auto/manual refresh (`GET /queue-board/`) |
| **`GoogleAccountPickerModal`** | Patient Login & Register (`Continue with Google`) | OAuth config status badge, Quick Account Link (Email + Name) or Suggested Email shortcut (`POST /auth/google/`) |
| **`ForgotPasswordModal`** | Patient Login, Staff Login | Identifier input + Patient Helpline / Staff IT recovery workflow |
| **`HelpSupportModal`** | Landing Sidebar, Website Footer, Patient Sidebar, Doctor/Desk Settings | Click-to-call `1800-419-7890`, Emergency `108 / 112`, Email `support@hqm-health.org` (with clipboard copy fallback) |
| **`EmergencyModal`** | Landing Stats Strip, Patient Topbar | Urgent symptom warning + `Call 108` & `SOS — 112` triggers |
| **`FloatingAiWidget`** | Patient (non-AI tabs), Doctor Dashboard, Receptionist Desk | Compact floating chat drawer (`role`-specific starter prompts + `POST /ai/chat/`) |

---

## 6. Complete Backend API Contract Summary (`http://127.0.0.1:8001/api/patient`)

Verified directly against [backend/patients/urls.py](file:///D:/ANTIGRAVITY%20PROJECTS/Nandini/backend/patients/urls.py):

- **Authentication & Profile:** `POST /auth/register/`, `POST /auth/login/`, `POST /auth/google/`, `GET /auth/google/config/`, `POST /auth/staff-login/`, `POST /auth/staff-register/`, `GET/PATCH /profile/`, `POST /api/auth/token/refresh/`
- **Public Discovery & Search:** `GET /departments/`, `GET /doctors/`, `GET /queue-board/`, `GET /search/?q=...`
- **AI ML Care Engine:** `POST /ai/chat/`, `POST /ai/feedback/`, `GET/POST /ai/metrics/`
- **Patient Appointments & Queue:** `GET/POST /appointments/`, `DELETE /appointments/{id}/`, `POST /appointments/clear_cancelled/`, `GET /appointments/occupied_slots/`, `POST /appointments/{id}/cancel/`, `POST /appointments/{id}/reschedule/`, `GET /appointments/{id}/queue_status/`, `GET /notifications/`, `POST /notifications/{id}/mark_read/`
- **Clinical & Reception Operations:** `GET/POST /staff/queue/`, `POST /staff/generate-token/`, `POST /appointments/{id}/call/`, `POST /appointments/{id}/check_in/`, `POST /appointments/{id}/no_show/`, `POST /appointments/{id}/record_vitals/`, `POST /appointments/{id}/start_consultation/`, `GET /appointments/{id}/consultation_context/`, `POST /appointments/{id}/save_draft/`, `POST /appointments/{id}/complete_consultation/`, `GET /staff/receptionist-dashboard/`, `POST /staff/register-patient/`, `POST /staff/mark-all-notifications-read/`, `GET /staff/doctor-availability/`, `POST /staff/doctors/{pk}/toggle-availability/`, `GET /staff/doctor-patients/`, `POST /staff/doctor-patients/add-follow-up/`, `GET /staff/medical-records/`, `GET/POST /staff/doctor-schedule/`, `GET /staff/doctor-analytics/`
- **Admin Governance:** `GET /staff/applications/`, `POST /staff/applications/{pk}/decision/`

---

## 7. Ready-to-Use Gemini Prompt Template (For Generating Each Page UI)

Copy and paste this into Gemini along with any single Page section from Section 4 above:

> *"Design a responsive Desktop (`1280px+`) and Mobile Web (`390px`) UI in **React + Tailwind CSS v4 (single self-contained preview or JSX component + clean HTML preview)** for the **CareFlow `[INSERT PAGE NAME]`** below.*
>
> *Visual Direction: High-trust futuristic healthcare UI (Dark Obsidian `#050a16` → `#0d1c3d` frosted glass cards with neon cyan `#22d3ee`, electric blue `#3b82f6`, violet `#a855f7`, emerald `#34d399` accents — matching our landing page — OR clean clinical light mode with crisp contrast). Ensure zero horizontal scroll overflow on mobile, polished micro-interactions, clear status pills, and include EVERY form field, filter, chart container, table column, button, and modal specified below so our React developers can directly bind existing event handlers and Django REST API calls without removing any functionality.*
>
> *[PASTE SPECIFIC PAGE SECTION FROM SECTION 4 HERE]"*
