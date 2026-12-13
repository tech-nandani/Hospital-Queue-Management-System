# CareFlow — Complete Patient Portal Dashboard UI/UX Redesign Spec (Post-Login)

> **Purpose:** Feed this complete specification into **Gemini** to design the unified **Dark-Obsidian Glassmorphism** (or refreshed modern) UI/UX for the entire **Patient Dashboard** (`/patient`) — covering the persistent sidebar/top-bar shell, global search bar, all **6 workspace tabs**, the floating AI Care widget, and every modal/drawer — while keeping **100% of existing React state handlers, prop contracts, and Django API endpoints intact**.

---

## 1. Visual Theme & Interaction Rules (Match Auth & Landing Aesthetic)

When asking Gemini to generate the Patient Dashboard UI/UX, enforce these rules:

1. **Unified Dark-Obsidian Glassmorphism Palette (Matching `/`, `/patient/login`, `/patient/register`):**
   - **Canvas Background:** `#050a16` deep obsidian navy with subtle radial corner glows (`#0d1c3d` top-left, indigo/violet top-right, deep emerald/navy bottom) and subtle dot-matrix texture.
   - **Frosted Cards & Surfaces:** `rgba(10, 20, 44, 0.72)` with `backdrop-filter: blur(22px)`, `1px` translucent borders (`rgba(56, 189, 248, 0.20)`), subtle inset top highlight hairline (`rgba(255, 255, 255, 0.08)`), and soft ambient drop shadows.
   - **Accents:**
     - Primary Action / Booking / Queue: Luminous Cyan (`#22d3ee`) → Electric Blue (`#3b82f6`) → Indigo (`#6366f1`)
     - AI Care & Triage Accent: Violet (`#7C5CFC` / `#a855f7`) → Cyan glow
     - Healthy / Live / Confirmed: Emerald (`#34d399`)
     - Emergency / Cancelled / Alert: Rose/Crimson (`#fb7185` / `#E11D48`)
     - Pending / Past Notice: Amber (`#fbbf24`)
2. **Typography:** `Plus Jakarta Sans` (`400`, `500`, `600`, `700`, `800`). Use `tabular-nums` for queue tokens, wait times, dates, and confidence percentages.
3. **Modern Arrows & Pointer Cursors:**
   - Use sleek stroke SVG icons (like diagonal `ArrowUpRight` inside a translucent rounded badge, or `ChevronDown` rotating cleanly on dropdowns/accordions) — **never raw ASCII `→` text arrows**.
   - Every clickable card, tab, button, chip, search result row, star rating button, and dropdown option must show `cursor: pointer`.
4. **Responsive Layout Requirements:**
   - **Desktop (`>= 900px`):** Collapsible `250px` left sidebar rail + sticky `68px` top navbar + scrollable workspace main viewport (`max-w-[1380px]`). Reserve bottom-right clearance where the fixed **AI Care** floating orb sits (`fixed bottom-6 right-7`).
   - **Mobile Web (`390px`):** Single-row sticky top header (Hamburger drawer trigger + Global Search bar + Bell + Profile pill), fixed bottom tab bar (`6` tabs), zero horizontal overflow (`overflow-x: clip`), and slide-out left drawer.
5. **Preserve Every Data Element & Action:** Every input placeholder, filter chip, status badge, button label, modal field, empty state, and confirmation step below maps directly to existing React handlers & Django APIs.

---

## 2. Source Code Map (Existing React Implementation)

- **Main Dashboard Container:** [PatientDashboardPage.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/pages/patient/PatientDashboardPage.tsx)
- **Global Autocomplete Search:** [PatientGlobalSearchBar.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientGlobalSearchBar.tsx)
- **Tab 2 — AI Assistant Workspace:** [PatientAiCareTab.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientAiCareTab.tsx)
- **Tab 3 — Book Appointment & Modals:** [PatientBookAppointmentTab.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientBookAppointmentTab.tsx)
- **Tab 4 — My Visits & Feedback Modals:** [PatientVisitsTab.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientVisitsTab.tsx)
- **Tabs 5 & 6 — Medical Records & Profile:** [PatientRecordsAndProfileTabs.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/patient/PatientRecordsAndProfileTabs.tsx)
- **Shared Overlays:** [FloatingAiWidget.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/common/FloatingAiWidget.tsx), [PublicQueueBoardModal.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/common/PublicQueueBoardModal.tsx), [CareFlowModals.tsx](file:///d:/ANTIGRAVITY%20PROJECTS/Nandini/frontend/src/components/common/CareFlowModals.tsx)

---

## 3. Global Patient Portal Chrome (`PatientDashboardPage.tsx`)

### 3.1 Left Sidebar Navigation (`250px` Desktop Collapsible / `260px` Mobile Drawer)
- **Top Brand Header:** Heart / CareFlow emblem tile + `"CareFlow"` bold title.
- **Space Identity Badge Card:** `"PATIENT SPACE"` eyebrow + `"Your Health, Our Priority"`.
- **6 Primary Tab Navigation Buttons (`activeTab`):**
  1. **Home** (`home`)
  2. **AI Assistant** (`assistant`) — **Inline Submenu when selected:**
     - `"New Chat"` CTA button (`+` icon)
     - `"RECENT CHATS"` list (up to 4 non-empty `AIChatSession` items with chat bubble icon & truncated title; clicking switches active session)
  3. **Book Appointment** (`book`)
  4. **My Visits** (`visits`)
  5. **Medical Records** (`records`)
  6. **Profile** (`profile`)
- **Additional Sidebar Utility Trigger:**
  - **Help & Support** button → opens `HelpSupportModal`.
- **Sidebar Footer Actions:**
  - **Patient Account** shortcut → switches to `profile` tab
  - **Logout** danger-tinted action → clears Patient JWT & navigates to `/`.

### 3.2 Sticky Top Bar (`68px` Height)
- **Left Group:**
  - **Menu Toggle Button:** Collapses/expands sidebar on desktop (`>= 900px`) or opens the slide drawer on mobile (`< 900px`).
  - **Global Search Bar (`PatientGlobalSearchBar`):**
    - Search pill input with placeholder `"Search doctors, appointments, medical records..."` and Clear (`×`) button.
    - Debounced `300ms` autocomplete dropdown querying `apiClient.globalSearch(query)` grouped under 4 color-coded headers:
      1. `DOCTORS & SPECIALISTS`: Doctor name, `department_name • qualification`, right action `"Book"` + modern diagonal arrow → deep-links into Book Appointment tab with that doctor selected.
      2. `DEPARTMENTS`: Department name, right action `"Select"` + modern diagonal arrow → deep-links into Book Appointment tab for that department.
      3. `MY APPOINTMENTS`: `"Token #<token> with <doctor>"`, `"<dept> • <date> • <status>"` → opens `My Visits` tab.
      4. `MY MEDICAL RECORDS`: Diagnosis title, `"Dr. <name> • <date>"` → opens `Medical Records` tab.
    - Also includes Loading spinner (`"Searching records..."`), Error state, and Empty state (`No results found for "..."`).
- **Right Group:**
  - **Notifications Bell Button:** Unread counter pill badge when `unreadCount > 0`. Clicking opens the **Notifications Sheet** (`Notifications` modal/sheet listing up to 6 `NotificationItem` cards, or empty state `"No new notifications. Your appointment updates will appear here."`) and marks unread items read via `apiClient.markNotificationRead(id, 'patient')`.
  - **Account Menu Dropdown Trigger:** Avatar initial circle + Patient Full Name + `"Patient"` subtitle + Chevron. Opens quick popover menu with:
    - `My Profile`
    - `My Visits`
    - `Medical Records`
    - `Live OPD Queue` (opens `PublicQueueBoardModal`)
    - Divider + `Logout` (rose accent)

### 3.3 Mobile Sticky Bottom Navigation (`< 900px`)
- 6 equal-width icon + short-label buttons (`Home`, `AI`, `Book`, `My`, `Medical`, `Profile`).

### 3.4 Floating AI Care Orb (`fixed bottom-6 right-7`, hidden on `AI Assistant` tab)
- Circular glowing gradient button (`Bot` icon + `"AI Care"` micro label + green online dot) → opens `FloatingAiWidget` (`role="Patient"`, quick prompts `"Which doctor should I see for leg pain?"`, `"I have fever and weakness"`, `"How early should I arrive?"`, wired to `apiClient.chatWithAI` with `buildLocalAiResponse` offline fallback).

---

## 4. Tab-by-Tab Complete UI/UX Specifications

---

### Tab 1: `Home` Overview
1. **Personalized Greeting Header:**
   - `"Hello, <FirstName>"` (fallback `"Hello, there"`)
   - Subtitle: `"Manage your visits with less waiting."`
2. **Hero Live Queue Status Banner (Dynamic 2 States):**
   - **State A — Active Visit Exists** (`calling`, `in_consultation`, `waiting`, `checked_in`, or `upcoming`):
     - Eyebrow: `"LIVE QUEUE STATUS"`
     - Neon Queue Number: `"Queue #<token>"`
     - Subtitle: `"<department> • <doctor_name>"`
     - Live Wait Badge: Clock icon + `"<estimated_wait_minutes> min estimated wait • <ahead_count> ahead"`
     - Action Button: `"View details"` → switches to `visits` tab.
   - **State B — No Active Queue:**
     - Title: `"No active queue"`
     - Body: `"Book an appointment to get your live queue token and ML wait estimate."`
     - Action Button: `"Book appointment"` → switches to `book` tab.
3. **AI Care Promo Banner Card:**
   - Gradient AI Sparkle tile + `"Not sure which doctor to choose? Ask the AI Care Assistant."` + `"Instant symptom triage to all 15 hospital departments"`
   - Primary AI CTA: `"Ask AI"` → switches to `assistant` tab.
4. **Full-Width Emergency Assistance Trigger:**
   - `"Emergency Assistance (Call 108 / 112)"` with AlertTriangle icon → opens `EmergencyModal`.
5. **2×2 Quick Actions Card Grid:**
   - **Book visit:** `"Schedule specialist slot"` → switches to `book`
   - **My queue:** `"Active token & visit history"` → switches to `visits`
   - **Find doctors:** `"Browse 15 departments"` → switches to `book`
   - **Wait times:** `"Live OPD display board"` → opens `PublicQueueBoardModal`

---

### Tab 2: `AI Assistant` (`PatientAiCareTab.tsx`)

Responsive two-pane chat container (`Chat Stream + Input Composer` on the left, collapsible `300px` `Care Guide` panel on the right — slide-over drawer on mobile `< 1150px`):

1. **AI Chat Top Header Bar:**
   - Gradient `Bot` avatar tile + `"AI Care Assistant"` + `"Online"` emerald status pill + `"CareFlow ML Triage"` violet badge + `"Describe symptoms to match the right department & specialist"`.
   - Toolbar Buttons:
     - `"Live Queue"` (opens `PublicQueueBoardModal`)
     - Care Guide Panel Toggle button (`PanelRight`)
     - `"New Chat"` button (`+`)
     - Options Menu (`MoreVertical`): `"Start new chat"`, `"Clear conversation"` (opens confirmation dialog), `"Live OPD Queue"`.
2. **Empty Session State (`messages.length === 0`):**
   - Hero Welcome Banner: Gradient `Sparkles` tile, `"Hi! I'm CareFlow AI."`, `"Tell me what symptoms you feel, or ask about appointments, queues, and prep."`, 3 capability pills (`NLP Triage`, `15 Specialties`, `Emergency Check`).
   - **QUICK SUGGESTIONS** 2×2 Grid:
     1. 🤒 `"I have a fever"` (`Body heat, chills or shivering` · badge `General Medicine`)
     2. 🤕 `"I have a headache"` (`Migraine, tension or dizziness` · badge `Neurology`)
     3. 🤢 `"I have stomach pain"` (`Cramps, indigestion or nausea` · badge `Gastroenterology`)
     4. 🫁 `"I'm having breathing problems"` (`Cough, wheezing or breathlessness` · badge `Urgent Triage`)
   - **4 Quick Question Chips:** `"I have skin rash and itching"`, `"What should I bring with me?"`, `"How do I book an appointment?"`, `"What are my active queue updates?"`.
   - Disclaimer text: `"Guidance only — not a substitute for clinical diagnosis."`
3. **Active Message Stream:**
   - **User Message Bubble:** Right-aligned gradient pill + message text + `HH:MM` timestamp.
   - **AI Message Card (3 Variants):**
     - **Standard CareFlow AI Card:** Bot badge (`CareFlow AI`), optional **`ML <XX>%` confidence pill** (when `triageSource === 'ml_nlp_classifier'`), timestamp, Copy-to-Clipboard button (turns into green Check), main explanation text, bullet-point guidance box, **Helpful (`ThumbsUp`) / Not helpful (`ThumbsDown`)** buttons calling `apiClient.submitAiFeedback(...)`, and clickable **Suggested Follow-Up Chips** (chips like `"Book appointment with Dermatology"` deep-link cleanly to `Book Appointment` tab; queue chips open `Live OPD Queue`).
     - **Urgent Medical Attention Card** (`isEmergency === true`): Crimson border/surface, `URGENT MEDICAL ATTENTION` header with `ShieldAlert` icon, bullet points box, plus `"Urgent Care Alert"` inner card with **`Call Emergency — 108`** & **`National SOS — 112`** buttons.
     - **Suggested Department Recommendation Card** (`m.recommendation` present): Header `"Suggested Department"` + Urgency pill (`Urgent / Priority` amber vs `Routine visit` emerald), Department name, `"Physician: Dr. ..."`, clinical explanation, and full-width `"Book Appointment"` CTA button deep-linking department + doctor directly into the Booking Wizard!
     - **Error Card** (`isError === true`): Retry button (`"Retry"` calling `onRetryLast()`).
   - **Typing Indicator:** 3 bouncing dots `"CareFlow AI is thinking"`.
4. **Bottom Message Composer:**
   - Multiline rounded input box (`placeholder="Describe your symptoms (e.g. 'I have stomach pain' or 'my back is paining')..."`, `Enter` to send, `Shift+Enter` newline) + gradient Send (`ArrowUp`) button.
   - Footer note: `"AI guidance only — not a diagnosis. Press Enter to send • Emergencies: call 108 or 112."`
5. **Inline / Drawer `Care Guide` Sidebar:**
   - **Emergency Hotlines Box (Rose tint):** Interactive click-to-call/copy buttons for `Ambulance (108)`, `National SOS (112)`, `Hospital Desk (1800-419-7890)`.
   - **QUICK ACTIONS Box:** `Schedule a Visit`, `Live OPD Queue`, `Medical Records`.
   - **BEFORE YOUR DOCTOR VISIT Box:** 3 preparation bullet tips + `"Your health conversations are confidential and session-isolated."`
6. **Clear Conversation Confirmation Modal:** `"Clear conversation?"` → `Cancel` / `Clear`.

---

### Tab 3: `Book Appointment` (`PatientBookAppointmentTab.tsx`)

Responsive `8-col / 4-col` split layout (`lg:grid-cols-12`):

1. **Left Column (8 Cols) — 5-Step Booking Wizard Card:**
   - **Header:** Calendar icon tile, `"Book an Appointment"`, `"Choose a department, doctor and a convenient time."`, pill badge `"♥ Your Health Our Priority"`.
   - **Step 1 — Select Department:**
     - Number badge `1`, title `"Select Department"`, subtitle `"Choose the department you want to visit"`, header link `"View all departments"` (+ diagonal arrow) opening searchable **All Hospital Departments Modal**.
     - Horizontal scrollable carousel with Left/Right scroll buttons (`ChevronLeft` / `ChevronRight`) containing interactive rounded cards for all 15 hospital departments (`Cardiology`, `Dermatology`, `Neurology`, `General Medicine`, etc.) with specialty Lucide icons and active highlight ring.
   - **Step 2 — Select Doctor:**
     - Number badge `2`, title `"Select Doctor"`, `"Choose a doctor from <selectedDept>"`, header link `"View all doctors"` (+ diagonal arrow) opening searchable **All Doctors Modal**.
     - 2-column grid of selectable doctor cards (`Initial` circle avatar, Doctor Name, `Qualification • Specialty`, active CheckCircle2 badge). Includes clean empty banner if no doctors exist in a department.
   - **Step 3 — Select Date:**
     - Number badge `3`, title `"Select Date"`, subtitle `"Choose your appointment date"`.
     - Date picker constrained `today .. today + 90 days` (automatically queries `apiClient.getOccupiedSlots` to lock booked slots for the chosen doctor + date).
   - **Step 4 — Select Time:**
     - Number badge `4`, title `"Select Time"`, `"Available time slots"`.
     - Warning banner when `"All slots for today have passed"` with 1-click **`Book for Tomorrow`** button.
     - Flex-wrap pill grid of all **16 half-hour slots (`09:00 AM` – `05:30 PM`)** in **4 distinct visual states**:
       1. *Selected:* Filled primary pill with white bold text + glow
       2. *Available:* Frosted border pill
       3. *Already Booked / Occupied (409 conflict guard):* Disabled pill with crimson Lock icon + strikethrough text (`cursor: not-allowed`)
       4. *Past Time Today:* Muted pill with History clock icon + strikethrough (`cursor: not-allowed`).
   - **Step 5 — Add Notes (Optional) & Submit:**
     - Number badge `5`, optional symptom/reason textarea (`"E.g. Briefly describe your symptoms or concern..."`).
     - Action Row: **`Confirm Appointment`** (`CheckCircle2` + loading `"Confirming..."` state, handling 409 slot-conflict gracefully and refreshing occupied slots) + **`Cancel`** (resets notes/date/slot).

2. **Right Column (4 Cols) — Patient Appointment Summary Rail:**
   - **My Upcoming Appointments Card:** Header `"My Upcoming Appointments"` + `"View All"` link. Shows up to 3 upcoming cards, each with Day/Month/Weekday calendar block, Doctor name, `"Confirmed"` emerald pill, `<Department> • Token #<N>`, `<Time> • <Hospital>`, and **`Reschedule`** + **`Cancel`** action buttons. Empty state: `"No upcoming appointments scheduled."`
   - **Past Appointments Card:** Header `"Past Appointments"` + `"View All"` link. Shows up to 3 past cards with status badge (`completed` green / `cancelled` red) and Trash icon delete button on cancelled items. Empty state: `"No past appointments yet."`
   - **Cancellation Policy Card:** Gradient cyan-teal callout card: `"Need to cancel or reschedule?"` — `"You can reschedule or cancel appointments up to 2 hours before your scheduled time with zero penalty."`

3. **5 Modals Inside Booking Workspace:**
   - **All Hospital Departments Modal:** Search input (`"Search departments..."`), 2-column grid of all 15 departments highlighting the active one.
   - **All Doctors Modal:** Search input + cards showing Doctor Name, `Available` green pill, Department, Qualification • Specialty, and `"Select Doctor"` CTA button (auto-switches department & doctor).
   - **Appointment Confirmed Modal:** Emerald Check celebration icon, `"Appointment Confirmed!"`, large **`Queue Token #<N>`**, summary details block (`Doctor`, `Department`, `Date & Time`, `Hospital`, `Estimated Wait`), **`View in My Visits`** + **`Done`** buttons.
   - **Reschedule Appointment Modal:** Date input + 16 Time Slot pills (past-slot disabled) + `Cancel` / `Save New Slot`.
   - **Cancel Appointment ConfirmModal:** `"Cancel appointment?"` / `"Yes, Cancel"`.

---

### Tab 4: `My Visits` (`PatientVisitsTab.tsx`)
1. **Header Row:**
   - `"My visits"` / `"Track active queues and appointment history."`
   - Conditional Danger Action (visible when cancelled count > 0): **`Clear cancelled (N)`** button (`Trash2` icon) opening ConfirmModal.
2. **Filter Pills Bar (With Live Counts):**
   - `All (N)`, `Upcoming (N)`, `Completed (N)`, `Cancelled (N)`.
3. **Auto-Clean Policy Notice:** Shown when cancelled visits exist (`"Cancelled visits auto-clean after 7 days, or you can remove them anytime."`).
4. **Sorted Visits Card List** (`calling / in_consultation` → `waiting / checked_in` → `upcoming` → `completed` → `cancelled`):
   - Calendar icon tile, Department Title, Status pill (`upcoming` / `waiting` / `checked_in` / `calling` / `completed` / `cancelled`), `"<Doctor> • <Date> • <12h Time>"`, Clinic location (`MapPin`) + Live Queue tag (`Clock`: `"Queue #<token> • <M> min estimated wait"`).
   - Contextual Row Buttons:
     - Active visits: **`Reschedule`** (opens Reschedule modal) + **`Cancel`** (opens Cancel ConfirmModal).
     - Completed visits: **`Rate visit`** (`Star` icon → opens **Rate your visit** 1–5 interactive Star Rating dialog submitting toast & inbox notification).
     - Cancelled visits: **`Remove`** (`Trash2` button removing the individual cancelled visit).
   - Empty State (`filtered.length === 0`): `"No visits in <filter>."`.

---

### Tab 5: `Medical Records` (`PatientRecordsTab`)
1. **Header & Segmented Filter Control:**
   - `"Medical records"` / `"Your visit documents will be available here after consultation."`
   - 3-Option Segmented Pill Switcher: **`Visits`** | **`Prescriptions`** | **`Reports`** (automatically compiled from completed consultations containing diagnosis, clinical notes, prescription items/treatment advice, or lab investigations).
2. **Record Cards List:**
   - `FileText` icon tile, Title (e.g., `Cardiology Visit — Diagnosis`, `Prescription — ...`, `Lab / Investigations — ...`), 1-line truncated clinical summary, `"<Doctor> • <Date>"`, and **Inspect (`Eye`)** button.
   - Empty State (`visible.length === 0`): `FolderOpen` icon + `"No records available yet."` + `"Prescriptions and reports shared by your doctor will appear here."`.
3. **Record Viewer Modal (`selected`):**
   - Title, Close (`×`), Doctor & Date subtitle, full pre-formatted clinical notes / prescription / lab description block, and `Close` button.

---

### Tab 6: `Profile` (`PatientProfileTab`)
1. **Header Row:**
   - `"My Profile"` / `"Keep your contact details ready for every visit."`
   - Decorative Wellness Pill: `HeartPulse` icon + `"Good Health • Brighter Tomorrows"`.
2. **Hero Profile Card:**
   - Large `84px` Initial Avatar with floating `Camera` button (`onClick` opens Edit Health Profile modal).
   - Patient Full Name + `"Patient"` badge, `"Member since 07 Sept 2025"`, health quote.
   - Action Buttons: **`Edit Profile`** + **`Sign Out`**.
3. **2-Column Profile Body (`7 + 5` Split):**
   - **Personal Information Card (`7 cols`):** Header + `"Edit"` link + 2-column grid of read-only tiles for: `Full Name`, `Email`, `Mobile Number`, `Date of Birth` (formatted readable date), `Gender`, `Address`.
   - **Quick Actions Card (`5 cols`):** 4 clean action rows (`Book New Appointment`, `View My Visits`, `Access Medical Records`, `Update Profile`).
4. **Bottom Health Promo Banner:**
   - Eyebrow `"Your Health Matters"`, headline `"Stay Healthy, Stay Happy ♡"`, CTA button **`Book Preventive Checkup`** (routes to `book` tab).
5. **`Edit Health Profile` Modal:**
   - Fields: `Full Name *`, `Mobile Number *`, `Gender` (`Male`, `Female`, `Other`), `Date of Birth` (`max = today`), `Address` (textarea) + `Cancel` / `Save Changes` calling `apiClient.updatePatientProfile(...)` and updating local Auth context immediately.

---

## 5. Prompt Starter You Can Copy-Paste Into Gemini

> **Copy & paste this prompt together with Sections 1–4 above into Gemini:**
>
> *"Design a complete, responsive HTML + Tailwind CSS prototype (single self-contained HTML file with top preview switcher for Tabs: Home, AI Assistant, Book Appointment, My Visits, Medical Records, Profile, plus Modals & Mobile 390px Drawer) for the **CareFlow Patient Portal Dashboard (`/patient`)** following Section 1's **Dark-Obsidian Glassmorphism** visual language (`#050a16` canvas, frosted cards `rgba(10,20,44,0.72)`, cyan `#22d3ee`, electric indigo `#6366f1`, violet `#7C5CFC`, emerald `#34d399`, Plus Jakarta Sans, modern SVG `ArrowUpRight` icons, smooth grid-row accordions, zero plain text arrows `→`, and `cursor: pointer` on all interactive elements). Include every exact section, tab, search bar, widget, card state, slot state, and modal documented in Sections 3 & 4 without omitting any field or action."*
