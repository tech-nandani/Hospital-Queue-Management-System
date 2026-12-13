import React from 'react';
import { Activity, BadgeCheck, Lock, Monitor, ShieldAlert, Users } from 'lucide-react';

export const AdminCommandVisual: React.FC<{ isCompact?: boolean }> = ({ isCompact = false }) => {
  if (isCompact) {
    return (
      <div
        className="flex w-full items-center justify-between rounded-b-3xl px-5 py-4 text-white"
        style={{
          background:
            'linear-gradient(135deg, #071728 0%, #0C243B 45%, #103352 80%, #0A1E33 100%)',
        }}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
            <Lock className="h-5 w-5 text-emerald-300" />
          </div>
          <div>
            <div className="text-sm font-extrabold">Hospital Control Center</div>
            <div className="text-xs text-sky-200/80">256-Bit Audit Active</div>
          </div>
        </div>
        <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
          ADMIN
        </span>
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden p-8 text-white"
      style={{
        background:
          'linear-gradient(135deg, #071728 0%, #0C243B 35%, #103352 75%, #0A1E33 100%)',
      }}
    >
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />

      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
            <Monitor className="h-5 w-5 text-sky-300" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wider">HOSPITAL CONTROL CENTER</div>
            <div className="text-xs text-sky-200/75">LIVE GOVERNANCE & AUDIT</div>
          </div>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/35">
          SYSTEM SECURE
        </span>
      </div>

      <div className="relative z-10 my-auto flex flex-col gap-4 py-6">
        {/* KPI Control Strip */}
        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-md">
          <div>
            <div className="text-[11px] font-semibold text-sky-200/75">STAFF ON DUTY</div>
            <div className="mt-1 text-2xl font-extrabold">18</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-sky-200/75">ACTIVE DEPARTMENTS</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-300">15</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-sky-200/75">DISPATCH SLA</div>
            <div className="mt-1 text-2xl font-extrabold text-sky-300">98%</div>
          </div>
        </div>

        {/* Verification & Security Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="cf-float rounded-2xl border border-white/15 bg-white/[0.08] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-amber-300">
                STAFF VERIFICATION
              </span>
              <BadgeCheck className="h-4 w-4 text-amber-300" />
            </div>
            <div className="text-sm font-bold">License & Credential Review</div>
            <div className="mt-1 text-xs text-sky-200/80">
              Approve or reject Doctor & Receptionist registrations
            </div>
          </div>

          <div
            className="cf-float rounded-2xl border border-white/15 bg-white/[0.08] p-4"
            style={{ animationDelay: '0.6s' }}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-emerald-300">
                ROLE-BASED GUARD
              </span>
              <ShieldAlert className="h-4 w-4 text-emerald-300" />
            </div>
            <div className="text-sm font-bold">256-Bit SSL • Audit Active</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-sky-200/80">
              <Users className="h-3.5 w-3.5" /> Counters 01–04 Monitored
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-bold tracking-wider text-sky-200/75">
        <span className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-emerald-300" /> ADMINISTRATIVE CONTROL CONSOLE
        </span>
        <span>SYSTEM RESTRICTED</span>
      </div>
    </div>
  );
};
