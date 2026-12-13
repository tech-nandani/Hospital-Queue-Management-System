import React from 'react';
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  HeartPulse,
  Hospital,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';

export type WorkflowVisualMode =
  | 'patientWorkflow'
  | 'patientRegistration'
  | 'staffRegistration';

interface HospitalWorkflowVisualProps {
  mode?: WorkflowVisualMode;
  activeToken?: string;
  doctorName?: string;
  departmentName?: string;
  estimatedWaitMinutes?: number;
  showHeader?: boolean;
  isCompact?: boolean;
}

export const HospitalWorkflowVisual: React.FC<HospitalWorkflowVisualProps> = ({
  mode = 'patientWorkflow',
  activeToken = 'A-104',
  doctorName = 'Dr. Sarah Jenkins',
  departmentName = 'Cardiology & OPD',
  estimatedWaitMinutes = 8,
  showHeader = true,
  isCompact = false,
}) => {
  const isStaffMode = mode === 'staffRegistration';
  const isRegMode = mode === 'patientRegistration';

  if (isCompact) {
    return (
      <div
        className="relative flex w-full flex-col justify-between overflow-hidden rounded-b-3xl p-5 text-white"
        style={{
          background:
            'linear-gradient(135deg, #0A192F 0%, #0F2642 40%, #143154 78%, #0D223B 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
              <Hospital className="h-5 w-5 text-[#38EF7D]" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">CareFlow Telemetry</div>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#38EF7D]" />
                {isStaffMode ? 'Staff Onboarding Sync' : 'Live OPD Token Sync'}
              </div>
            </div>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-sky-200 ring-1 ring-white/15">
            #{activeToken}
          </span>
        </div>

        <svg viewBox="0 0 360 44" className="mt-3 h-10 w-full">
          <path
            d="M 0 24 L 60 24 L 78 24 L 88 18 L 96 28 L 106 6 L 116 38 L 126 16 L 136 24 L 220 24 L 238 24 L 248 18 L 256 28 L 266 6 L 276 38 L 286 16 L 296 24 L 360 24"
            fill="none"
            stroke="#38EF7D"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.85"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden p-8 text-white"
      style={{
        background:
          'linear-gradient(135deg, #0A192F 0%, #0F2642 35%, #143154 75%, #0D223B 100%)',
      }}
    >
      {/* Subtle architectural background circles */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#3D7BFF]/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[#38EF7D]/10 blur-3xl" />

      {/* Top Status Bar */}
      {showHeader ? (
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur-sm">
              <HeartPulse className="h-5 w-5 text-[#38EF7D]" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide text-white">CAREFLOW SMART OPD</div>
              <div className="text-xs text-sky-200/80">
                {isStaffMode
                  ? 'STAFF ACCESS • VERIFIED CREDENTIALS'
                  : isRegMode
                    ? 'PATIENT ACCESS • DIGITAL CHECK-IN'
                    : 'OPD LIVE • QUEUE TELEMETRY'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full bg-emerald-500/15 px-3.5 py-1.5 ring-1 ring-emerald-400/35">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#38EF7D]" />
            <span className="text-xs font-bold tracking-wider text-emerald-300">SYNCED</span>
          </div>
        </div>
      ) : (
        <div />
      )}

      {/* Center Stage: Live Telemetry & Floating Clinical Cards */}
      <div className="relative z-10 my-auto flex flex-col gap-5 py-6">
        {/* Live ECG Telemetry Strip */}
        <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#38EF7D]" />
              <span className="text-xs font-bold tracking-wider text-sky-100">
                72 BPM • SMART CLINICAL TELEMETRY
              </span>
            </div>
            <span className="rounded-md bg-[#38EF7D]/15 px-2 py-0.5 text-[11px] font-semibold text-[#38EF7D]">
              ML ACTIVE
            </span>
          </div>
          <svg viewBox="0 0 460 64" className="h-16 w-full">
            <defs>
              <linearGradient id="ecg-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38EF7D" stopOpacity="0.2" />
                <stop offset="60%" stopColor="#38EF7D" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#60A5FA" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path
              d="M 0 34 L 70 34 L 90 28 L 102 34 L 112 10 L 122 56 L 132 22 L 144 34 L 220 34 L 240 28 L 252 34 L 262 10 L 272 56 L 282 22 L 294 34 L 380 34 L 400 28 L 412 34 L 422 14 L 432 48 L 442 34 L 460 34"
              fill="none"
              stroke="url(#ecg-grad)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Two Floating HUD Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="cf-float rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-sky-300">
                {isStaffMode ? 'VERIFIED PHYSICIAN' : isRegMode ? 'NEW PATIENT PASS' : 'QUEUE BOARD'}
              </span>
              <CheckCircle2 className="h-4 w-4 text-[#38EF7D]" />
            </div>
            <div className="text-2xl font-extrabold tracking-tight text-white">
              #{isRegMode ? 'PT-NEW' : activeToken}
            </div>
            <div className="mt-1 text-xs text-sky-200/80">
              {isStaffMode
                ? '15 Departments • Live Consultation Room'
                : `${departmentName} • ~${estimatedWaitMinutes}m est. wait`}
            </div>
          </div>

          <div
            className="cf-float rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-md"
            style={{ animationDelay: '0.8s' }}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-sky-300">
                {isStaffMode ? 'CLINICAL SUITE' : 'OPD ASSIGNMENT'}
              </span>
              <CalendarClock className="h-4 w-4 text-sky-300" />
            </div>
            <div className="truncate text-base font-bold text-white">{doctorName}</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Symptom Triage & Live Slots</span>
            </div>
          </div>
        </div>

        {/* Workflow Pipeline Ribbon */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/12 bg-[#071A2D]/60 px-4 py-3 text-[11px] font-bold tracking-wider text-sky-200">
          <span className="flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-[#38EF7D]" /> PATIENT
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-white/40" />
          <span>RECEPTION</span>
          <ChevronRight className="h-3.5 w-3.5 text-white/40" />
          <span>LIVE QUEUE</span>
          <ChevronRight className="h-3.5 w-3.5 text-white/40" />
          <span className="text-[#38EF7D]">DOCTOR CARE</span>
        </div>
      </div>

      {/* Bottom Trust Banner */}
      <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-sky-200/75">
        <span className="flex items-center gap-2 font-semibold">
          <ShieldCheck className="h-4 w-4 text-[#38EF7D]" />
          Role-Based JWT Security • ML Queue Prediction
        </span>
        <span className="font-bold text-white/60">v2.1</span>
      </div>
    </div>
  );
};
