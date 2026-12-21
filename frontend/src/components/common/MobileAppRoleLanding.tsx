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
import { ThemeToggleButton } from './ThemeToggleButton';

interface MobileAppRoleLandingProps {
  board: PublicQueueBoardResponse | null;
  onOpenQueue: () => void;
  onOpenHelp: () => void;
  onOpenEmergency: () => void;
}

/**
 * Full mobile-application experience rendered automatically inside Android APK / Capacitor shells.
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
      iconClass: 'bg-[#0F766E] text-white dark:bg-[#0D9488]',
      onClick: () => navigate('/patient/login'),
    },
    {
      title: 'Doctor',
      subtitle: 'Treat patients, consultations, clinical notes & prescriptions',
      icon: Stethoscope,
      iconClass: 'bg-[#0F2942] text-white dark:bg-[#1E496E]',
      onClick: () => navigate('/staff/login?role=doctor'),
    },
    {
      title: 'Receptionist',
      subtitle: 'Patient registration, token generation, triage & availability',
      icon: Headphones,
      iconClass: 'bg-[#0369A1] text-white dark:bg-[#0284C7]',
      onClick: () => navigate('/staff/login?role=receptionist'),
    },
    {
      title: 'Admin',
      subtitle: 'Review and approve professional accounts',
      icon: ShieldCheck,
      iconClass: 'bg-[#B45309] text-white dark:bg-[#D97706]',
      onClick: () => navigate('/admin/login'),
    },
  ];

  return (
    <div className="careflow-landing-root flex min-h-screen flex-col justify-between px-4 pt-5 pb-20">
      <div className="mx-auto w-full max-w-md space-y-5">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-sm dark:bg-[#0D9488]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold text-[#0F2438] dark:text-white">CareFlow</div>
              <div className="text-[11px] font-semibold text-[#0F766E] dark:text-teal-300">
                Mobile Application
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggleButton compact />
            <button
              type="button"
              onClick={onOpenQueue}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold tracking-wider text-emerald-800 uppercase dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <span className="dot-live h-2 w-2 rounded-full bg-emerald-500" />
              Live Queue
            </button>
          </div>
        </header>

        <div
          onClick={onOpenQueue}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onOpenQueue()}
          className="glass-card card-queue cursor-pointer rounded-2xl p-4"
        >
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-[#0F766E] uppercase dark:text-teal-300">
            <span>NOW SERVING • OPD LIVE</span>
            <span className="rounded-full bg-[#0F766E]/10 px-2 py-0.5 text-[#0F766E] dark:bg-teal-500/20 dark:text-teal-200">
              Wait {waitText}
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="neon-token text-3xl font-extrabold">{tokenText}</span>
            <div className="text-right">
              <div className="text-xs font-bold text-[#0F2438] dark:text-white">{doctorText}</div>
              <div className="text-[11px] text-[#5A7288] dark:text-slate-300">{deptText}</div>
            </div>
          </div>
        </div>

        <div className="security-banner flex items-center gap-2.5 rounded-xl px-3.5 py-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
          <span className="text-xs font-semibold text-[#0F2438] dark:text-slate-100">
            Tap your workspace to continue inside CareFlow App.
          </span>
        </div>

        <div className="space-y-3">
          {roles.map((r) => {
            const Icon = r.icon;
            return (
              <button
                key={r.title}
                type="button"
                onClick={r.onClick}
                className="role-option group flex w-full items-center gap-3.5 p-3.5 text-left"
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs ${r.iconClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-[#0F2438] dark:text-white">
                    {r.title}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#5A7288] dark:text-slate-300/80">
                    {r.subtitle}
                  </div>
                </div>
                <span className="role-arrow flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D8E2E9] bg-white text-[#334E68] group-hover:border-[#0F766E]/45 group-hover:text-[#0F766E] dark:border-white/15 dark:bg-white/10 dark:text-slate-200 dark:group-hover:border-teal-400/40">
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

      <nav className="glass-header fixed right-0 bottom-0 left-0 z-30 border-t px-4 py-2.5">
        <div className="mx-auto flex max-w-md items-center justify-around text-[11px] font-bold">
          <button
            type="button"
            onClick={onOpenQueue}
            className="flex flex-col items-center gap-1 text-[#0F766E] dark:text-teal-300"
          >
            <Radio className="h-4 w-4" />
            <span>Queue Board</span>
          </button>
          <button
            type="button"
            onClick={onOpenHelp}
            className="flex flex-col items-center gap-1 text-[#334E68] dark:text-slate-300"
          >
            <LifeBuoy className="h-4 w-4" />
            <span>Help Desk</span>
          </button>
          <button
            type="button"
            onClick={onOpenEmergency}
            className="flex flex-col items-center gap-1 text-rose-600 dark:text-rose-400"
          >
            <PhoneCall className="h-4 w-4" />
            <span>Emergency</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
