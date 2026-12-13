import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Headphones,
  LifeBuoy,
  PhoneCall,
  Radio,
  ShieldCheck,
  Stethoscope,
  User,
} from 'lucide-react';
import { PublicQueueBoardResponse } from '../../types/careflow';

interface MobileAppRoleLandingProps {
  board: PublicQueueBoardResponse | null;
  onOpenQueue: () => void;
  onOpenHelp: () => void;
  onOpenEmergency: () => void;
}

/**
 * Full mobile-application experience rendered automatically inside Android APK / Capacitor shells.
 * Regular Desktop & Mobile web browsers render the rich website landing page instead.
 */
export const MobileAppRoleLanding: React.FC<MobileAppRoleLandingProps> = ({
  board,
  onOpenQueue,
  onOpenHelp,
  onOpenEmergency,
}) => {
  const navigate = useNavigate();

  const currentServing = board?.now_serving?.[0];
  const tokenText = currentServing ? `#A-${currentServing.queue_token}` : 'A-104';
  const doctorText = currentServing?.doctor_name || 'Dr. Vikram Sen';
  const deptText = currentServing?.department || 'Cardiology & OPD';
  const waitText = currentServing ? `${currentServing.estimated_wait_minutes} min` : '~4 min';

  const roles = [
    {
      title: 'Patient',
      subtitle: 'Book appointments, track live queue & medical records',
      icon: User,
      gradient: 'from-blue-500 to-sky-600',
      border: 'linear-gradient(135deg, rgba(59,130,246,0.9), rgba(56,189,248,0.5))',
      shadow: '0 10px 28px rgba(59,130,246,0.22)',
      onClick: () => navigate('/patient/login'),
    },
    {
      title: 'Doctor',
      subtitle: 'Treat patients, consultations, clinical notes & prescriptions',
      icon: Stethoscope,
      gradient: 'from-violet-500 to-purple-700',
      border: 'linear-gradient(135deg, rgba(168,85,247,0.9), rgba(129,140,248,0.5))',
      shadow: '0 10px 28px rgba(168,85,247,0.22)',
      onClick: () => navigate('/staff/login?role=doctor'),
    },
    {
      title: 'Receptionist',
      subtitle: 'Patient registration, token generation, triage & availability',
      icon: Headphones,
      gradient: 'from-cyan-500 to-teal-600',
      border: 'linear-gradient(135deg, rgba(34,211,238,0.9), rgba(20,184,166,0.5))',
      shadow: '0 10px 28px rgba(34,211,238,0.22)',
      onClick: () => navigate('/staff/login?role=receptionist'),
    },
    {
      title: 'Admin',
      subtitle: 'Review and approve professional accounts',
      icon: ShieldCheck,
      gradient: 'from-amber-600 to-stone-700',
      border: 'linear-gradient(135deg, rgba(245,158,11,0.85), rgba(180,83,9,0.5))',
      shadow: '0 10px 28px rgba(245,158,11,0.2)',
      onClick: () => navigate('/admin/login'),
    },
  ];

  return (
    <div className="careflow-landing-root flex min-h-screen flex-col justify-between px-4 pt-5 pb-20">
      {/* Top Native App Header */}
      <div className="mx-auto w-full max-w-md space-y-5">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-white shadow-[0_0_20px_rgba(34,211,238,0.45)]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold text-white">CareFlow</div>
              <div className="text-[11px] font-medium text-cyan-300">Mobile Application</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenQueue}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-950/60 px-3 py-1.5 text-[11px] font-bold tracking-wider text-emerald-300 uppercase"
          >
            <span className="dot-live h-2 w-2 rounded-full bg-emerald-400" />
            Live Queue
          </button>
        </header>

        {/* Live OPD Telemetry Compact Mobile App Banner */}
        <div
          onClick={onOpenQueue}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onOpenQueue()}
          className="glass-card card-queue cursor-pointer rounded-2xl p-4"
        >
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
            <span>NOW SERVING • OPD LIVE</span>
            <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
              Wait {waitText}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="neon-token text-3xl font-extrabold">{tokenText}</span>
            <div className="text-right">
              <div className="text-xs font-bold text-white">{doctorText}</div>
              <div className="text-[11px] text-slate-300">{deptText}</div>
            </div>
          </div>
        </div>

        {/* Security Banner */}
        <div className="security-banner flex items-center gap-2.5 rounded-xl px-3.5 py-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-300" />
          <span className="text-xs font-semibold text-slate-100">
            Tap your workspace to continue inside CareFlow App.
          </span>
        </div>

        {/* App Role Selection Tiles */}
        <div className="space-y-3">
          {roles.map((r) => {
            const Icon = r.icon;
            return (
              <button
                key={r.title}
                type="button"
                onClick={r.onClick}
                className="role-option group flex w-full items-center gap-3.5 p-3.5 text-left"
                style={
                  {
                    '--role-border': r.border,
                    '--role-shadow': r.shadow,
                  } as React.CSSProperties
                }
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${r.gradient} text-white shadow-lg`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-white">{r.title}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-300/80">
                    {r.subtitle}
                  </div>
                </div>
                <span className="role-arrow flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-slate-200 backdrop-blur-md group-hover:border-cyan-300/40">
                  <ArrowUpRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    strokeWidth={2.25}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fixed Native Bottom App Quick Bar */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-700/50 bg-[#050b19]/95 px-4 py-2.5 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-around text-[11px] font-bold">
          <button
            type="button"
            onClick={onOpenQueue}
            className="flex flex-col items-center gap-1 text-cyan-300"
          >
            <Radio className="h-4 w-4" />
            <span>Queue Board</span>
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="flex flex-col items-center gap-1 text-slate-300"
          >
            <LifeBuoy className="h-4 w-4" />
            <span>Help Desk</span>
          </button>
          <button
            type="button"
            onClick={onOpenEmergency}
            className="flex flex-col items-center gap-1 text-rose-400"
          >
            <PhoneCall className="h-4 w-4" />
            <span>Emergency</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
