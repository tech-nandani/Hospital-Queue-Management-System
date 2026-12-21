import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Bot,
  CalendarCheck,
  CalendarPlus,
  ChevronDown,
  FileText,
  Headphones,
  Home,
  LogOut,
  Menu,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { apiClient, tokenStore } from '../../services/apiClient';
import {
  createInitialSession,
  generateSessionTitle,
  sendAiChatMessage,
} from '../../services/symptomAssistantService';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import {
  AIChatSession,
  Appointment,
  AppointmentQueueStatus,
  NotificationItem,
} from '../../types/careflow';
import { formatReadableDate, to12HourSlot } from '../../utils/dateTime';
import {
  CareFlowCrossLogo,
  KineticDiagArrow,
  KineticRightArrow,
  derivePatientCode,
} from '../../utils/patientVisuals';
import { EmergencyModal, HelpSupportModal } from '../../components/common/CareFlowModals';
import { FloatingAiWidget } from '../../components/common/FloatingAiWidget';
import { ObsidianAmbientBg } from '../../components/common/ObsidianPortalPrimitives';
import { PublicQueueBoardModal } from '../../components/common/PublicQueueBoardModal';
import { ThemeToggleButton } from '../../components/common/ThemeToggleButton';
import { PatientGlobalSearchBar } from '../../components/patient/PatientGlobalSearchBar';
import { PatientAiCareTab } from '../../components/patient/PatientAiCareTab';
import {
  BookingDeepLinkTarget,
  PatientBookAppointmentTab,
} from '../../components/patient/PatientBookAppointmentTab';
import { PatientVisitsTab } from '../../components/patient/PatientVisitsTab';
import {
  PatientProfileTab,
  PatientRecordsTab,
} from '../../components/patient/PatientRecordsAndProfileTabs';
import { PatientQrPassModal } from '../../components/patient/PatientQrPassModal';

export type PatientTabKey = 'home' | 'assistant' | 'book' | 'visits' | 'records' | 'profile';

interface LocationBookingState {
  initialTab?: PatientTabKey;
  bookingDept?: string;
  bookingDoctor?: string;
}

const ACTIVE_VISIT_STATUSES = ['calling', 'in_consultation', 'waiting', 'checked_in', 'upcoming'];

const DEPT_PULSE_ITEMS = [
  { name: 'General Medicine', doctor: 'Dr. Priya Sharma', wait: 6 },
  { name: 'Cardiology', doctor: 'Dr. Vikram Sen', wait: 8 },
  { name: 'Neurology', doctor: 'Dr. Arjun Mehta', wait: 11 },
  { name: 'Orthopedics', doctor: 'Dr. Rajesh Khanna', wait: 14 },
];

/**
 * Full-width sweep ECG cardiac monitor matching the Clinical Telemetry panel.
 */
const ClinicalTelemetryEcg: React.FC = () => {
  const { isDark } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 420;
    let h = 96;
    let headX = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.floor(rect.width);
      h = Math.floor(rect.height);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ecgSample = (t: number) => {
      if (t > 0.14 && t < 0.22) return -0.17 * Math.sin(((t - 0.14) / 0.08) * Math.PI);
      if (t > 0.26 && t < 0.29) return 0.22 * Math.sin(((t - 0.26) / 0.03) * Math.PI);
      if (t >= 0.29 && t < 0.34) return -0.92 * Math.sin(((t - 0.29) / 0.05) * Math.PI);
      if (t >= 0.34 && t < 0.39) return 0.5 * Math.sin(((t - 0.34) / 0.05) * Math.PI);
      if (t > 0.47 && t < 0.59) return -0.25 * Math.sin(((t - 0.47) / 0.12) * Math.PI);
      return 0;
    };

    const drawStatic = (sweepHead: number) => {
      const dark = isDarkRef.current;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.07)' : 'rgba(15, 41, 66, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 16; x < w; x += 16) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
      }
      for (let y = 16; y < h; y += 16) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();

      const midY = h * 0.55;
      const amp = h * 0.38;
      const cycle = Math.max(130, Math.min(185, w * 0.38));

      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const y = midY + ecgSample((x % cycle) / cycle) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = dark ? 'rgba(45, 212, 191, 0.16)' : 'rgba(15, 118, 110, 0.18)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      const trail = Math.min(200, w * 0.55);
      for (let i = 0; i < trail; i += 2) {
        const x1 = sweepHead - i;
        const x2 = x1 - 2;
        if (x1 < 0 || x2 < 0) continue;
        const ratio = 1 - i / trail;
        const alpha = Math.pow(ratio, 1.7) * 0.95;
        ctx.beginPath();
        ctx.moveTo(x1, midY + ecgSample((x1 % cycle) / cycle) * amp);
        ctx.lineTo(x2, midY + ecgSample((x2 % cycle) / cycle) * amp);
        ctx.strokeStyle = dark
          ? ratio > 0.55
            ? `rgba(52, 211, 153, ${alpha.toFixed(3)})`
            : `rgba(45, 212, 191, ${alpha.toFixed(3)})`
          : ratio > 0.55
            ? `rgba(4, 120, 87, ${alpha.toFixed(3)})`
            : `rgba(15, 118, 110, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }

      if (sweepHead <= w) {
        const hy = midY + ecgSample((sweepHead % cycle) / cycle) * amp;
        const g = ctx.createRadialGradient(sweepHead, hy, 0, sweepHead, hy, 12);
        g.addColorStop(0, dark ? 'rgba(255,255,255,1)' : 'rgba(15,118,110,1)');
        g.addColorStop(0.35, dark ? 'rgba(45,212,191,0.9)' : 'rgba(4,120,87,0.75)');
        g.addColorStop(1, 'rgba(15,118,110,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sweepHead, hy, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    resize();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(resize);
      observer.observe(wrap);
    }

    if (prefersReducedMotion) {
      drawStatic(w * 0.65);
      return () => observer?.disconnect();
    }

    let rafId = 0;
    const render = () => {
      drawStatic(headX);
      headX = headX > w + 20 ? 0 : headX + 1.8;
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="h-[96px] w-full overflow-hidden rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] dark:border-slate-800 dark:bg-[#0B131C]/90"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="Live ECG waveform" />
    </div>
  );
};

interface AnimatedSidebarNavProps {
  navItems: Array<{
    key: PatientTabKey;
    label: string;
    short: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
  activeTab: PatientTabKey;
  collapsed: boolean;
  upcomingCount: number;
  sessions: AIChatSession[];
  activeSessionId?: string;
  onSelectTab: (tab: PatientTabKey) => void;
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
}

const AnimatedSidebarNav: React.FC<AnimatedSidebarNavProps> = ({
  navItems,
  activeTab,
  collapsed,
  upcomingCount,
  sessions,
  activeSessionId,
  onSelectTab,
  onNewChat,
  onSelectSession,
}) => {
  const navRef = useRef<HTMLElement>(null);
  const btnRefs = useRef<Partial<Record<PatientTabKey, HTMLButtonElement | null>>>({});
  const [glider, setGlider] = useState({ top: 0, height: 44, ready: false });

  const recentChats = sessions.filter((s) => s.messages.length > 0).slice(0, 4);
  const aiExpanded = !collapsed && activeTab === 'assistant';

  const measureGlider = useCallback(() => {
    const activeBtn = btnRefs.current[activeTab];
    const navEl = navRef.current;
    if (!activeBtn || !navEl) return;
    const navRect = navEl.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const offsetTop = btnRect.top - navRect.top;
    if (btnRect.height > 0) {
      setGlider({ top: offsetTop, height: btnRect.height, ready: true });
    } else {
      setGlider({ top: activeBtn.offsetTop, height: activeBtn.offsetHeight || 44, ready: true });
    }
  }, [activeTab]);

  useLayoutEffect(() => {
    measureGlider();
    const t = window.setTimeout(measureGlider, 290);
    return () => window.clearTimeout(t);
  }, [measureGlider, collapsed, aiExpanded, upcomingCount, recentChats.length]);

  useEffect(() => {
    window.addEventListener('resize', measureGlider);
    return () => window.removeEventListener('resize', measureGlider);
  }, [measureGlider]);

  return (
    <div className="w-full min-w-0 space-y-2">
      {!collapsed && (
        <div className="px-3 text-[10px] font-extrabold tracking-[0.14em] text-[#647B8F] uppercase dark:text-slate-500">
          Patient Workspace
        </div>
      )}
      <nav ref={navRef} className="relative w-full min-w-0 space-y-1.5" aria-label="Workspace navigation">
        {/* Gliding Clinical Indicator */}
        <div
          aria-hidden="true"
          className="sidebar-active-glider"
          style={{
            transform: `translate3d(0, ${glider.top}px, 0)`,
            height: `${glider.height}px`,
            opacity: glider.ready ? 1 : 0,
          }}
        />

        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          const isAi = item.key === 'assistant';

          return (
            <div key={item.key} className="relative w-full min-w-0">
              <button
                ref={(el) => {
                  btnRefs.current[item.key] = el;
                }}
                type="button"
                title={item.label}
                onClick={() => onSelectTab(item.key)}
                className={`sidebar-nav-btn flex w-full min-w-0 items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/60 ${
                  collapsed ? 'justify-center px-2 py-2' : 'justify-between px-2.5 py-2'
                } gap-2 rounded-2xl text-[13px] font-bold ${
                  active
                    ? 'is-active text-[#0F766E] dark:text-teal-200'
                    : 'text-[#334E68] hover:text-[#0F2438] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <span
                  className={`flex items-center ${
                    collapsed ? 'justify-center' : 'min-w-0 gap-3'
                  }`}
                >
                  <span
                    className={`sidebar-icon-well flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                      active
                        ? 'border-[#0F766E]/30 bg-[#0F766E] text-white dark:border-teal-400/35 dark:bg-teal-500/20 dark:text-teal-200'
                        : 'border-[#D8E2E9] bg-[#F7FAFC] text-[#4E6478] dark:border-slate-800/80 dark:bg-[#0E1722] dark:text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                  </span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>

                {!collapsed && (
                  <span className="flex shrink-0 items-center gap-1.5 pr-1">
                    {isAi && (
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[9px] font-extrabold transition ${
                          active
                            ? 'border-[#0F766E]/30 bg-[#0F766E]/15 text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/20 dark:text-teal-100'
                            : 'border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200'
                        }`}
                      >
                        ML
                      </span>
                    )}
                    {item.key === 'visits' && upcomingCount > 0 && (
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[9.5px] font-extrabold tabular-nums ${
                          active
                            ? 'border-emerald-600/30 bg-emerald-600/15 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/25 dark:text-emerald-100'
                            : 'border-emerald-600/25 bg-emerald-50 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-200'
                        }`}
                      >
                        {upcomingCount}
                      </span>
                    )}
                    {isAi && (
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-300 ${
                          aiExpanded
                            ? 'rotate-180 text-[#0F766E] dark:text-teal-200'
                            : active
                              ? 'text-[#0F766E] dark:text-teal-200'
                              : 'text-[#647B8F] dark:text-slate-500'
                        }`}
                      />
                    )}
                    {active && !isAi && (
                      <span className="dot-live h-1.5 w-1.5 rounded-full bg-[#0F766E] dark:bg-teal-300" />
                    )}
                  </span>
                )}
              </button>

              {/* Smooth Accordion Inline Submenu for AI Assistant */}
              {!collapsed && isAi && (
                <div className={`sidebar-accordion ${aiExpanded ? 'is-open' : ''}`}>
                  <div className="sidebar-accordion-inner">
                    <div className="mt-1.5 ml-4 space-y-1.5 border-l border-[#0F766E]/30 py-0.5 pl-3 dark:border-teal-400/30">
                      <button
                        type="button"
                        onClick={onNewChat}
                        className="flex w-full items-center gap-2 rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-bold text-[#0F766E] transition hover:bg-[#0F766E]/18 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-100 dark:hover:bg-teal-500/25"
                      >
                        <span>+</span>
                        <span className="truncate">New Chat</span>
                      </button>
                      {recentChats.length > 0 && (
                        <div className="space-y-0.5 pt-1">
                          <div className="px-2 pb-0.5 text-[9.5px] font-bold tracking-wider text-[#647B8F] uppercase dark:text-slate-500">
                            RECENT CHATS
                          </div>
                          {recentChats.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => onSelectSession(s.id)}
                              className={`flex w-full min-w-0 items-center rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                                s.id === activeSessionId
                                  ? 'border border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-100'
                                  : 'border border-transparent text-[#4E6478] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
                              }`}
                            >
                              <span className="block w-full truncate">{s.title}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
};

export const PatientDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { patient, refreshPatientProfile, logoutPatient } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<PatientTabKey>('home');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [homeForceEmpty, setHomeForceEmpty] = useState(false);
  const [liveBpm, setLiveBpm] = useState(72);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [activeQueueStatus, setActiveQueueStatus] = useState<AppointmentQueueStatus | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const [helpOpen, setHelpOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [queueBoardOpen, setQueueBoardOpen] = useState(false);
  const [floatingAiOpen, setFloatingAiOpen] = useState(false);
  const [qrPassAppt, setQrPassAppt] = useState<Appointment | null>(null);

  const [deepLink, setDeepLink] = useState<BookingDeepLinkTarget | null>(null);
  const [allDoctorsSignal, setAllDoctorsSignal] = useState(0);

  const [sessions, setSessions] = useState<AIChatSession[]>(() => [createInitialSession()]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [aiSending, setAiSending] = useState(false);

  const accountDropdownRef = useRef<HTMLDivElement>(null);
  const initialLoadedRef = useRef(false);

  useEffect(() => {
    if (!activeSessionId && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSessionId, sessions]);

  // Honor redirect query / state params (?tab=book or PatientLoginPage booking intent)
  useEffect(() => {
    const state = (location.state as LocationBookingState | null) || null;
    const queryTab = searchParams.get('tab') as PatientTabKey | null;

    if (state?.initialTab) {
      setActiveTab(state.initialTab);
      if (state.bookingDept || state.bookingDoctor) {
        setDeepLink({
          departmentName: state.bookingDept || 'General Medicine',
          doctorName: state.bookingDoctor,
          nonce: Date.now(),
        });
      }
      navigate('/patient', { replace: true, state: null });
      return;
    }

    if (
      queryTab &&
      ['home', 'assistant', 'book', 'visits', 'records', 'profile'].includes(queryTab)
    ) {
      setActiveTab(queryTab);
      const next = new URLSearchParams(searchParams);
      next.delete('tab');
      setSearchParams(next, { replace: true });
    }
  }, [location.state, searchParams, navigate, setSearchParams]);

  // Gentle live BPM pulse when viewing Home telemetry
  useEffect(() => {
    if (activeTab !== 'home') return;
    const seq = [72, 73, 72, 71, 72, 72, 73, 71];
    let idx = 0;
    const timer = window.setInterval(() => {
      idx = (idx + 1) % seq.length;
      setLiveBpm(seq[idx]);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [activeTab]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (accountDropdownRef.current && !accountDropdownRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const loadPatientData = useCallback(async () => {
    if (!tokenStore.getPatientAccess()) return;
    try {
      const [appts, notifs] = await Promise.all([
        apiClient.getPatientAppointments(),
        apiClient.getNotifications('patient').catch(() => []),
      ]);
      setAppointments(appts);
      setNotifications(notifs);
      const nextActive = appts.find((a: Appointment) => ACTIVE_VISIT_STATUSES.includes(a.status));
      if (nextActive) {
        apiClient
          .getAppointmentQueueStatus(nextActive.id)
          .then((q) => setActiveQueueStatus(q))
          .catch(() => setActiveQueueStatus(null));
      } else {
        setActiveQueueStatus(null);
      }
    } catch {
      // Retain state cleanly on transient error
    }
  }, []);

  useEffect(() => {
    if (!tokenStore.getPatientAccess()) {
      navigate('/patient/login', { replace: true });
      return;
    }
    if (!initialLoadedRef.current) {
      initialLoadedRef.current = true;
      refreshPatientProfile();
      loadPatientData();
    }
    const poll = window.setInterval(loadPatientData, 15000);
    return () => window.clearInterval(poll);
  }, [navigate, refreshPatientProfile, loadPatientData]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId],
  );

  const handleSendAiMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || aiSending || !activeSession) return;

    const targetId = activeSession.id;
    const priorMessages = activeSession.messages;
    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user' as const,
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextTitle =
      activeSession.title === 'New conversation'
        ? generateSessionTitle(trimmed)
        : activeSession.title;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetId
          ? {
              ...s,
              title: nextTitle,
              messages: [...s.messages, userMsg],
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    );
    setAiSending(true);

    try {
      const aiMsg = await sendAiChatMessage({
        text: trimmed,
        sessionMessages: priorMessages,
      });
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetId
            ? {
                ...s,
                messages: [...s.messages, { ...aiMsg, sourceQuery: trimmed }],
                updatedAt: new Date().toISOString(),
              }
            : s,
        ),
      );
    } catch {
      const errMsg = {
        id: `err-${Date.now()}`,
        sender: 'ai' as const,
        text: 'Unable to reach CareFlow AI right now. Check connection or retry below.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isError: true,
        sourceQuery: trimmed,
      };
      setSessions((prev) =>
        prev.map((s) => (s.id === targetId ? { ...s, messages: [...s.messages, errMsg] } : s)),
      );
    } finally {
      setAiSending(false);
    }
  };

  const handleRetryAi = async () => {
    if (!activeSession) return;
    const lastErr = [...activeSession.messages].reverse().find((m) => m.isError && m.sourceQuery);
    if (!lastErr?.sourceQuery) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, messages: s.messages.filter((m) => m.id !== lastErr.id) }
          : s,
      ),
    );
    await handleSendAiMessage(lastErr.sourceQuery);
  };

  const handleAiFeedback = async (messageId: string, helpful: boolean) => {
    if (!activeSession) return;
    const targetMsg = activeSession.messages.find((m) => m.id === messageId);
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              messages: s.messages.map((m) =>
                m.id === messageId ? { ...m, feedbackHelpful: helpful } : m,
              ),
            }
          : s,
      ),
    );
    try {
      const msgIdx = activeSession.messages.findIndex((m) => m.id === messageId);
      const precedingUserMsg =
        msgIdx > 0
          ? [...activeSession.messages.slice(0, msgIdx)].reverse().find((m) => m.sender === 'user')
          : undefined;
      await apiClient.submitAiFeedback({
        query_text:
          targetMsg?.sourceQuery || precedingUserMsg?.text || targetMsg?.text || 'Patient triage feedback',
        predicted_department: targetMsg?.recommendation?.department || undefined,
        confidence: targetMsg?.confidence,
        helpful,
      });
    } catch {
      // Non-critical feedback sync
    }
    showToast(helpful ? 'Thanks! Positive feedback logged for ML triage.' : 'Feedback recorded.');
  };

  const handleNewChat = () => {
    const fresh = createInitialSession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setActiveTab('assistant');
    setMobileDrawerOpen(false);
  };

  const handleClearChat = () => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              title: 'New conversation',
              messages: [],
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    );
    showToast('Conversation cleared', 'success');
  };

  const handleLogout = () => {
    logoutPatient();
    showToast('Signed out from CareFlow Patient Portal', 'info');
    navigate('/patient/login', { replace: true });
  };

  const handleQuickSymptomToAi = (prompt: string) => {
    setActiveTab('assistant');
    setFloatingAiOpen(false);
    handleSendAiMessage(prompt);
  };

  const patientName = patient?.name || 'Patient';
  const firstName = patientName.split(' ')[0] || 'Patient';
  const patientCode = derivePatientCode(patient?.email);
  const initials = patientName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const upcomingVisits = useMemo(
    () => appointments.filter((a) => ACTIVE_VISIT_STATUSES.includes(a.status)),
    [appointments],
  );
  const activeVisit = upcomingVisits[0];
  const heroVisit = homeForceEmpty ? null : activeVisit;

  const estWaitMinutes =
    activeQueueStatus?.estimated_wait_minutes ?? activeVisit?.estimated_wait_minutes ?? 8;
  const aheadCount = activeQueueStatus?.ahead_count ?? 0;

  // Compute live ML wait countdown ring strokeDashoffset
  const waitProgress = heroVisit ? Math.max(15, Math.min(92, Math.round((1 - estWaitMinutes / 20) * 100))) : 0;
  const ringDash = 226;
  const ringOffset = Math.round(ringDash * (1 - waitProgress / 100));

  // Extract latest recorded clinical vitals when present
  const latestWithVitals = useMemo(
    () => appointments.find((a) => a.vital_bp || a.vital_spo2 || a.vital_temp || a.vital_pulse),
    [appointments],
  );
  const displayBp = latestWithVitals?.vital_bp || '122/78';
  const displaySpo2 = latestWithVitals?.vital_spo2 || '99%';
  const displayTemp = latestWithVitals?.vital_temp || '98.4°F';
  const pulseFromVisit = Number.parseInt(latestWithVitals?.vital_pulse || '', 10);
  const shownBpm = Number.isFinite(pulseFromVisit) && pulseFromVisit > 0 ? pulseFromVisit : liveBpm;

  const navItems: Array<{
    key: PatientTabKey;
    label: string;
    short: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'home', label: 'Home', short: 'Home', icon: Home },
    { key: 'assistant', label: 'AI Assistant', short: 'AI', icon: Sparkles },
    { key: 'book', label: 'Book Appointment', short: 'Book', icon: CalendarCheck },
    { key: 'visits', label: 'My Visits', short: 'Visits', icon: CalendarPlus },
    { key: 'records', label: 'Medical Records', short: 'Records', icon: FileText },
    { key: 'profile', label: 'Profile', short: 'Profile', icon: User },
  ];

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div
      className={`flex h-full w-full flex-col justify-between overflow-x-hidden overflow-y-auto ${
        collapsed ? 'px-2.5 py-4' : 'p-4'
      }`}
    >
      <div className="min-w-0 space-y-5">
        {/* Brand Row */}
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between px-1'}`}>
          <button
            type="button"
            title="CareFlow Home"
            onClick={() => {
              setActiveTab('home');
              setMobileDrawerOpen(false);
            }}
            className="group flex min-w-0 items-center gap-2.5 text-left"
          >
            <CareFlowCrossLogo
              uid={isMobile ? 'mob' : 'desk'}
              className="h-8 w-8 transition-transform duration-300 group-hover:scale-105"
            />
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <div className="truncate text-base font-extrabold tracking-tight text-[#0F2438] dark:text-white">
                  CareFlow
                </div>
                <div className="truncate text-[10px] font-semibold tracking-wider text-[#0F766E] uppercase dark:text-teal-300/80">
                  Patient Portal
                </div>
              </div>
            )}
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF3F6] text-[#334E68] transition hover:text-[#0F2438] dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Live Telemetry Space Pill */}
        {!collapsed && (
          <div className="flex items-center justify-between rounded-2xl border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-2 text-[11px] dark:border-slate-800/80 dark:bg-[#0D1621]/80">
            <span className="inline-flex items-center gap-2 font-bold text-[#334E68] dark:text-slate-300">
              <span className="dot-live h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              <span>OPD Connected</span>
            </span>
            <span className="font-mono text-[10px] font-bold text-[#0F766E] dark:text-teal-300">
              {patientCode}
            </span>
          </div>
        )}

        {/* Animated Gliding Primary Navigation */}
        <AnimatedSidebarNav
          navItems={navItems}
          activeTab={activeTab}
          collapsed={collapsed}
          upcomingCount={upcomingVisits.length}
          sessions={sessions}
          activeSessionId={activeSession?.id}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setMobileDrawerOpen(false);
          }}
          onNewChat={handleNewChat}
          onSelectSession={(id) => {
            setActiveSessionId(id);
            setActiveTab('assistant');
            setMobileDrawerOpen(false);
          }}
        />
      </div>

      {/* Bottom Area: Pinned Active Token + Help & Logout */}
      <div className="min-w-0 space-y-3 pt-5">
        {activeVisit &&
          (collapsed ? (
            <button
              type="button"
              title={`Active Token #${activeVisit.queue_token} — Show QR`}
              onClick={() => setQrPassAppt(activeVisit)}
              className="flex w-full items-center justify-center rounded-2xl border border-emerald-600/25 bg-emerald-50 py-2.5 font-mono text-[11px] font-extrabold text-emerald-700 transition hover:scale-[1.03] hover:bg-emerald-100 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
            >
              #{activeVisit.queue_token}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setQrPassAppt(activeVisit);
                setMobileDrawerOpen(false);
              }}
              className="group w-full rounded-2xl border border-emerald-600/25 bg-emerald-50/80 p-3 text-left transition hover:-translate-y-0.5 hover:border-emerald-600/45 hover:bg-emerald-100/70 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:hover:border-emerald-400/50 dark:hover:bg-emerald-500/15"
            >
              <div className="flex items-center justify-between text-[9.5px] font-extrabold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="dot-live h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                  ACTIVE TOKEN
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <span>QR</span>
                  <KineticDiagArrow className="h-3 w-3" />
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-mono text-lg font-extrabold text-[#0F2438] dark:text-white">
                  #{activeVisit.queue_token}
                </span>
                <span className="text-[11px] font-bold text-emerald-700 tabular-nums dark:text-emerald-200">
                  ~{estWaitMinutes}m
                </span>
              </div>
              <div className="truncate text-[11px] text-[#4E6478] dark:text-slate-300">
                {activeVisit.department} &bull;{' '}
                {activeVisit.doctor_details?.name || 'OPD Counter'}
              </div>
            </button>
          ))}

        <div className="space-y-1 border-t border-[#D8E2E9] pt-3 text-xs font-bold dark:border-slate-800">
          <button
            type="button"
            title="Help & Support"
            onClick={() => {
              setHelpOpen(true);
              setMobileDrawerOpen(false);
            }}
            className={`flex w-full items-center ${
              collapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
            } rounded-xl py-2 text-[#334E68] transition hover:translate-x-0.5 hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white`}
          >
            <Headphones className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
            {!collapsed && <span className="truncate">Help &amp; Support</span>}
          </button>
          <button
            type="button"
            title="Logout"
            onClick={handleLogout}
            className={`flex w-full items-center ${
              collapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
            } rounded-xl py-2 text-rose-600 transition hover:translate-x-0.5 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">Logout</span>}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="careflow-patient-root relative flex min-h-screen w-full overflow-x-clip">
      <ObsidianAmbientBg />

      {/* Desktop Sidebar (264px expanded / 80px collapsed rail) */}
      <aside
        className={`glass-sidebar sticky top-0 z-20 hidden h-screen shrink-0 overflow-x-hidden overflow-y-auto transition-[width,min-width,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block ${
          sidebarOpen
            ? 'w-[264px] min-w-[264px] max-w-[264px]'
            : 'w-[80px] min-w-[80px] max-w-[80px]'
        }`}
      >
        {renderSidebarContent(!sidebarOpen, false)}
      </aside>

      {/* Slide-Over Mobile Drawer (<1024px) */}
      {mobileDrawerOpen && (
        <div className="drawer-backdrop fixed inset-0 z-50 flex bg-slate-900/50 backdrop-blur-sm dark:bg-black/70 lg:hidden">
          <aside className="drawer-panel glass-sidebar h-full w-[276px] shrink-0 overflow-x-hidden overflow-y-auto shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
          <div className="flex-1" onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Sticky 68px Frosted Top Header */}
        <header className="glass-header sticky top-0 z-40 flex h-[68px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1024) setSidebarOpen((p) => !p);
                else setMobileDrawerOpen(true);
              }}
              aria-label="Toggle navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] text-[#334E68] transition hover:border-[#0F766E]/45 hover:bg-[#E2EAF0] hover:text-[#0F2438] dark:border-slate-700/60 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-teal-400/40 dark:hover:bg-slate-800/80 dark:hover:text-teal-200"
            >
              <Menu className="h-4 w-4" />
            </button>

            <PatientGlobalSearchBar
              variant="obsidian"
              onSelectDoctor={(doctorId, departmentId, departmentName) => {
                setDeepLink({
                  departmentName,
                  departmentId: departmentId || undefined,
                  doctorId,
                  nonce: Date.now(),
                });
                setActiveTab('book');
              }}
              onSelectDepartment={(departmentId, departmentName) => {
                setDeepLink({
                  departmentName,
                  departmentId,
                  nonce: Date.now(),
                });
                setActiveTab('book');
              }}
              onOpenVisits={() => setActiveTab('visits')}
              onOpenRecords={() => setActiveTab('records')}
            />
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <ThemeToggleButton compact />

            {/* OPD LIVE Badge */}
            <button
              type="button"
              onClick={() => setQueueBoardOpen(true)}
              className="hidden items-center gap-2 rounded-full border border-emerald-600/25 bg-emerald-50 px-3.5 py-1.5 text-[11px] font-extrabold tracking-wider text-emerald-800 uppercase transition hover:bg-emerald-100 dark:border-emerald-400/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20 md:inline-flex"
            >
              <span className="dot-live h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              <span>OPD LIVE</span>
            </button>

            {/* SOS Crimson Button */}
            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              aria-label="Emergency SOS"
              className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100 sm:w-auto sm:px-3.5 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
            >
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              <span className="hidden sm:inline">SOS</span>
            </button>

            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => {
                setNotifOpen(true);
                setAccountMenuOpen(false);
                for (const n of notifications.filter((item) => !item.is_read)) {
                  apiClient.markNotificationRead(n.id, 'patient').catch(() => {});
                }
                setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
              }}
              aria-label="Notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] text-[#334E68] transition hover:border-[#0F766E]/45 hover:bg-[#E2EAF0] hover:text-[#0F2438] dark:border-slate-700/60 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-teal-400/40 dark:hover:bg-slate-800/80 dark:hover:text-teal-200"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#0F766E] px-1 text-[10px] font-extrabold text-white dark:bg-teal-400 dark:text-slate-950">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Account Pill + Dropdown */}
            <div ref={accountDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((p) => !p)}
                className="flex items-center gap-2 rounded-2xl border border-[#CBD8E1] bg-[#EEF3F6] px-2 py-1.5 transition hover:border-[#0F766E]/45 hover:bg-[#E2EAF0] dark:border-slate-700/60 dark:bg-slate-900/70 dark:hover:border-teal-400/40 dark:hover:bg-slate-800/80"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0F766E] text-[11px] font-extrabold text-white dark:bg-[#0D9488]">
                  {initials || 'PT'}
                </span>
                <span className="hidden text-left leading-tight lg:block">
                  <span className="block max-w-[120px] truncate text-xs font-bold text-[#0F2438] dark:text-white">
                    {patientName}
                  </span>
                  <span className="block text-[10px] text-[#4E6478] dark:text-slate-400">
                    {patientCode}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#4E6478] dark:text-slate-400" />
              </button>

              {accountMenuOpen && (
                <div className="glass-popover modal-pop absolute right-0 top-[50px] z-50 w-52 rounded-2xl p-1.5">
                  <div className="mb-1 border-b border-[#D8E2E9] px-3 py-2 dark:border-slate-800">
                    <div className="truncate text-xs font-bold text-[#0F2438] dark:text-white">
                      {patientName}
                    </div>
                    <div className="truncate text-[11px] text-[#4E6478] dark:text-slate-400">
                      {patient?.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setActiveTab('profile');
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#334E68] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setActiveTab('visits');
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#334E68] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    My Visits
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setActiveTab('records');
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#334E68] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    Medical Records
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setQueueBoardOpen(true);
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E]/10 dark:text-teal-300 dark:hover:bg-teal-500/15"
                  >
                    Live OPD Queue
                  </button>
                  <div className="my-1 h-px bg-[#D8E2E9] dark:bg-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      handleLogout();
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Workspace Viewport */}
        <main className="mx-auto w-full max-w-[1360px] min-w-0 flex-1 p-4 pb-24 sm:p-6 lg:pr-[92px] lg:pb-24">
          {activeTab === 'home' && (
            <div className="tab-enter space-y-6">
              {/* Greeting & Hero Mode Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-[#0F2438] sm:text-3xl dark:text-white">
                    Hello, {firstName}
                  </h1>
                  <p className="text-sm text-[#4E6478] dark:text-slate-400">
                    Your live queue position, AI symptom triage, and clinical records in one place.
                  </p>
                </div>
                {activeVisit && (
                  <div className="inline-flex items-center gap-1 rounded-full border border-[#CBD8E1] bg-white p-1 text-[11px] font-bold dark:border-slate-700/70 dark:bg-[#0E1722]/90">
                    <span className="px-2 text-[#4E6478] dark:text-slate-400">Hero:</span>
                    <button
                      type="button"
                      onClick={() => setHomeForceEmpty(false)}
                      className={`rounded-full border px-2.5 py-1 transition ${
                        !homeForceEmpty
                          ? 'border-[#0F766E]/35 bg-[#0F766E]/12 text-[#0F766E] dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-200'
                          : 'border-transparent text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      Active Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => setHomeForceEmpty(true)}
                      className={`rounded-full border px-2.5 py-1 transition ${
                        homeForceEmpty
                          ? 'border-[#0F766E]/35 bg-[#0F766E]/12 text-[#0F766E] dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-200'
                          : 'border-transparent text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      Empty
                    </button>
                  </div>
                )}
              </div>

              {/* Top Bento Grid: Clinical Queue Boarding Card (7 cols) + Live Clinical Telemetry (5 cols) */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  {heroVisit ? (
                    <div className="hero-queue flex h-full flex-col justify-between gap-5 rounded-3xl p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-600/25 bg-emerald-50 px-3 py-1 text-[10.5px] font-extrabold tracking-widest text-emerald-800 uppercase dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                            <span className="dot-live h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                            <span>
                              LIVE QUEUE &bull;{' '}
                              {(activeQueueStatus?.status || heroVisit.status).replace('_', ' ')}
                            </span>
                          </div>
                          <div className="mt-3 flex flex-wrap items-baseline gap-3">
                            <span className="font-mono text-4xl font-extrabold tracking-tight token-glow sm:text-5xl">
                              #{heroVisit.queue_token}
                            </span>
                            <span className="rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-0.5 text-xs font-bold text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200">
                              {aheadCount} ahead
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-bold text-[#0F2438] dark:text-white">
                            {heroVisit.department} &bull;{' '}
                            {activeQueueStatus?.doctor_name ||
                              heroVisit.doctor_details?.name ||
                              'Assigned Doctor'}
                          </p>
                          <p className="mt-0.5 text-xs text-[#4E6478] dark:text-slate-300">
                            {formatReadableDate(heroVisit.appointment_date)} at{' '}
                            {to12HourSlot(heroVisit.appointment_time)}
                          </p>
                        </div>

                        {/* Circular SVG ML Wait Countdown Ring */}
                        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                          <svg className="h-24 w-24 -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
                            <circle
                              cx="42"
                              cy="42"
                              r="36"
                              fill="none"
                              stroke="rgba(15, 118, 110, 0.16)"
                              strokeWidth="6"
                            />
                            <circle
                              cx="42"
                              cy="42"
                              r="36"
                              fill="none"
                              stroke="#0F766E"
                              strokeWidth="6"
                              strokeLinecap="round"
                              strokeDasharray={ringDash}
                              strokeDashoffset={ringOffset}
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                            <span className="text-lg leading-none font-extrabold text-[#0F2438] tabular-nums dark:text-white">
                              ~{estWaitMinutes}m
                            </span>
                            <span className="mt-1 text-[9.5px] font-bold tracking-wider text-[#0F766E] uppercase dark:text-teal-300">
                              ML Wait
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 4-Stage Journey Capsule */}
                      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[#D8E2E9] bg-[#EEF3F6] p-2 text-center text-[10px] font-bold dark:border-slate-800 dark:bg-[#0B131C]/75">
                        <div className="rounded-xl bg-emerald-100 py-1.5 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200">
                          1. Booked
                        </div>
                        <div
                          className={`rounded-xl py-1.5 ${
                            heroVisit.status === 'checked_in' ||
                            heroVisit.status === 'waiting' ||
                            heroVisit.status === 'calling' ||
                            heroVisit.status === 'in_consultation'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'
                              : 'border border-[#0F766E]/30 bg-[#0F766E]/12 text-[#0F766E] dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-100'
                          }`}
                        >
                          2. Verified
                        </div>
                        <div
                          className={`rounded-xl py-1.5 ${
                            heroVisit.status === 'calling' || heroVisit.status === 'in_consultation'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'
                              : heroVisit.status === 'waiting' || heroVisit.status === 'checked_in'
                                ? 'border border-[#0F766E]/30 bg-[#0F766E]/12 text-[#0F766E] dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-100'
                                : 'text-[#647B8F] dark:text-slate-400'
                          }`}
                        >
                          3. Live Queue
                        </div>
                        <div
                          className={`rounded-xl py-1.5 ${
                            heroVisit.status === 'in_consultation'
                              ? 'border border-[#0F766E]/30 bg-[#0F766E]/12 text-[#0F766E] dark:border-teal-400/40 dark:bg-teal-500/20 dark:text-teal-100'
                              : 'text-[#647B8F] dark:text-slate-500'
                          }`}
                        >
                          4. Consult
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setQrPassAppt(heroVisit)}
                          className="cta-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold text-white transition"
                        >
                          Show QR Pass
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('visits')}
                          className="group inline-flex items-center gap-1.5 rounded-xl border border-[#CBD8E1] bg-white px-4 py-2.5 text-xs font-bold text-[#0F2438] transition hover:bg-[#EEF3F6] dark:border-slate-700/70 dark:bg-slate-800/80 dark:text-white dark:hover:bg-slate-700/80"
                        >
                          <span>View Details</span>
                          <KineticRightArrow className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="hero-empty flex h-full flex-col justify-between gap-6 rounded-3xl p-7">
                      <div className="max-w-md space-y-2.5">
                        <span className="inline-flex rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-1 text-[10px] font-extrabold tracking-wider text-[#0F766E] uppercase dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200">
                          NO ACTIVE TOKEN
                        </span>
                        <h2 className="text-2xl font-extrabold text-[#0F2438] sm:text-3xl dark:text-white">
                          Ready for your next visit
                        </h2>
                        <p className="text-sm leading-relaxed text-[#4E6478] dark:text-slate-300">
                          Book a 30-minute specialist slot to get an instant digital QR token and
                          live ML wait countdown, or ask CareFlow AI for triage guidance.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab('book')}
                          className="cta-primary rounded-xl px-5 py-2.5 text-xs font-extrabold text-white transition"
                        >
                          Book Appointment
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('assistant')}
                          className="rounded-xl border border-[#0F2942]/25 bg-white px-5 py-2.5 text-xs font-bold text-[#0F2942] transition hover:bg-[#EEF3F6] dark:border-teal-400/35 dark:bg-teal-500/12 dark:text-teal-100 dark:hover:bg-teal-500/22"
                        >
                          Ask CareFlow AI
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Clinical Telemetry Panel (5 cols) */}
                <div className="glass-card flex flex-col justify-between gap-4 rounded-3xl p-5 lg:col-span-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold tracking-widest text-[#0F766E] uppercase dark:text-teal-300">
                        CLINICAL TELEMETRY
                      </div>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-300">
                          {shownBpm}
                        </span>
                        <span className="text-xs font-bold text-[#4E6478] dark:text-slate-400">
                          BPM
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-1 text-[10px] font-bold text-[#0F766E] uppercase dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E] dark:bg-teal-400" />
                      Synced
                    </span>
                  </div>

                  <ClinicalTelemetryEcg />

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3 dark:border-slate-800 dark:bg-[#0D1621]/90">
                      <div className="text-[10px] font-semibold text-[#4E6478] dark:text-slate-400">
                        Blood Pressure
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-[#0F2438] tabular-nums dark:text-white">
                        {displayBp}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Normal
                      </div>
                    </div>
                    <div className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3 dark:border-slate-800 dark:bg-[#0D1621]/90">
                      <div className="text-[10px] font-semibold text-[#4E6478] dark:text-slate-400">
                        SpO&#8322;
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-[#0F2438] tabular-nums dark:text-white">
                        {displaySpo2}
                      </div>
                      <div className="text-[10px] font-semibold text-[#0F766E] dark:text-teal-300">
                        Optimal
                      </div>
                    </div>
                    <div className="rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-3 dark:border-slate-800 dark:bg-[#0D1621]/90">
                      <div className="text-[10px] font-semibold text-[#4E6478] dark:text-slate-400">
                        Temp
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-[#0F2438] tabular-nums dark:text-white">
                        {displayTemp}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Clear
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Care Promo Banner with Quick Chips */}
              <div className="ai-promo flex flex-col justify-between gap-4 rounded-3xl p-5 lg:flex-row lg:items-center">
                <div className="space-y-2.5">
                  <div className="text-sm font-extrabold text-[#0F2438] sm:text-base dark:text-white">
                    Not sure which doctor to choose? Ask CareFlow AI.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {['I have a fever', 'I have a headache', 'I have stomach pain'].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => handleQuickSymptomToAi(prompt)}
                        className="rounded-full border border-[#CBD8E1] bg-white px-3 py-1 text-xs font-semibold text-[#334E68] transition hover:border-[#0F766E]/55 hover:text-[#0F766E] dark:border-slate-700/70 dark:bg-[#0D1621]/80 dark:text-slate-200 dark:hover:border-teal-400/60 dark:hover:text-teal-200"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('assistant')}
                  className="cta-primary group inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl px-5 py-2.5 text-xs font-extrabold text-white transition lg:self-center"
                >
                  <span>Ask AI Studio</span>
                  <KineticRightArrow className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* 2x2 Quick Actions Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('book')}
                  className="group glass-card glass-hover flex items-center justify-between rounded-2xl p-5 text-left"
                >
                  <div>
                    <div className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                      Book Visit
                    </div>
                    <div className="mt-0.5 text-xs text-[#4E6478] dark:text-slate-400">
                      Schedule from 16 daily 30-min slots
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-xl border border-[#0F2942]/20 bg-[#0F2942]/8 px-3 py-1.5 text-xs font-bold text-[#0F2942] dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-300">
                    <span>Book</span>
                    <KineticDiagArrow className="h-3.5 w-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('visits')}
                  className="group glass-card glass-hover flex items-center justify-between rounded-2xl p-5 text-left"
                >
                  <div>
                    <div className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                      My Queue
                    </div>
                    <div className="mt-0.5 text-xs text-[#4E6478] dark:text-slate-400">
                      Active token &amp; {appointments.length} total visits
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-600/25 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <span>View</span>
                    <KineticDiagArrow className="h-3.5 w-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAllDoctorsSignal((n) => n + 1);
                    setActiveTab('book');
                  }}
                  className="group glass-card glass-hover flex items-center justify-between rounded-2xl p-5 text-left"
                >
                  <div>
                    <div className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                      Find Doctors
                    </div>
                    <div className="mt-0.5 text-xs text-[#4E6478] dark:text-slate-400">
                      Browse all 15 hospital departments
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-1.5 text-xs font-bold text-[#0F766E] dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300">
                    <span>Browse</span>
                    <KineticDiagArrow className="h-3.5 w-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setQueueBoardOpen(true)}
                  className="group glass-card glass-hover flex items-center justify-between rounded-2xl p-5 text-left"
                >
                  <div>
                    <div className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                      Wait Times
                    </div>
                    <div className="mt-0.5 text-xs text-[#4E6478] dark:text-slate-400">
                      Live public OPD display board
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-xl border border-amber-600/25 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300">
                    <span>Live</span>
                    <KineticDiagArrow className="h-3.5 w-3.5" />
                  </span>
                </button>
              </div>

              {/* Bottom Row: Live Department Wait Pulse (7 cols) + Emergency Desk (5 cols) */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="glass-card space-y-3 rounded-3xl p-5 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                      Live Department Wait Pulse
                    </h3>
                    <button
                      type="button"
                      onClick={() => setQueueBoardOpen(true)}
                      className="text-xs font-bold text-[#0F766E] hover:underline dark:text-teal-300"
                    >
                      Full Board
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {DEPT_PULSE_ITEMS.map((dept) => {
                      const pct = Math.min(95, dept.wait * 6);
                      return (
                        <button
                          key={dept.name}
                          type="button"
                          onClick={() => {
                            setDeepLink({
                              departmentName: dept.name,
                              doctorName: dept.doctor,
                              nonce: Date.now(),
                            });
                            setActiveTab('book');
                          }}
                          className="group w-full text-left"
                        >
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-bold text-[#0F2438] transition group-hover:text-[#0F766E] dark:text-slate-200 dark:group-hover:text-teal-200">
                              {dept.name}{' '}
                              <span className="font-normal text-[#647B8F] dark:text-slate-500">
                                &bull; {dept.doctor}
                              </span>
                            </span>
                            <span className="font-mono font-bold text-[#0F766E] tabular-nums dark:text-teal-300">
                              ~{dept.wait}m
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2EAF0] dark:bg-slate-800/90">
                            <div
                              className="h-full rounded-full bg-[#0F766E] dark:bg-[#0D9488]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-4 rounded-3xl border border-rose-200 bg-rose-50/75 p-5 lg:col-span-5 dark:border-rose-500/35 dark:bg-rose-950/25">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-rose-800 uppercase dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-200">
                      24/7 Emergency Desk
                    </span>
                    <h3 className="mt-2 text-base font-extrabold text-rose-950 dark:text-white">
                      Experiencing urgent symptoms?
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-rose-900/80 dark:text-rose-100/80">
                      Chest pain, breathing difficulty, or sudden dizziness require immediate
                      medical dispatch.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmergencyOpen(true)}
                    className="w-full rounded-xl bg-rose-600 py-3 text-xs font-extrabold text-white transition hover:bg-rose-700"
                  >
                    Emergency Assistance (Call 108 / 112)
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'assistant' && activeSession && (
            <div className="tab-enter">
              <PatientAiCareTab
                activeSession={activeSession}
                sending={aiSending}
                onSendMessage={handleSendAiMessage}
                onRetryLast={handleRetryAi}
                onFeedback={handleAiFeedback}
                onNewChat={handleNewChat}
                onClearChat={handleClearChat}
                onBookAppointment={(dept, doctor) => {
                  setDeepLink({
                    departmentName: dept,
                    doctorName: doctor,
                    nonce: Date.now(),
                  });
                  setActiveTab('book');
                }}
                onOpenQueueBoard={() => setQueueBoardOpen(true)}
                onOpenRecords={() => setActiveTab('records')}
              />
            </div>
          )}

          {activeTab === 'book' && (
            <div className="tab-enter">
              <PatientBookAppointmentTab
                appointments={appointments}
                deepLink={deepLink}
                patientName={patientName}
                patientEmail={patient?.email}
                onAppointmentsChanged={loadPatientData}
                onViewAllVisits={() => setActiveTab('visits')}
                onOpenQrPass={(appt) => setQrPassAppt(appt)}
                openAllDoctorsSignal={allDoctorsSignal}
              />
            </div>
          )}

          {activeTab === 'visits' && (
            <div className="tab-enter">
              <PatientVisitsTab
                appointments={appointments}
                onRefresh={loadPatientData}
                onOpenQrPass={(appt) => setQrPassAppt(appt)}
                onBookVisit={() => setActiveTab('book')}
                onViewRecords={() => setActiveTab('records')}
                onAddFeedbackNotification={(rating, appt) => {
                  setNotifications((prev) => [
                    {
                      id: Date.now(),
                      title: `Thank you for rating ${appt.department} (${rating}★)`,
                      message: `Your review for ${appt.doctor_details?.name || 'your doctor'} has been shared with Patient Care.`,
                      is_read: false,
                      created_at: new Date().toISOString(),
                    },
                    ...prev,
                  ]);
                }}
              />
            </div>
          )}

          {activeTab === 'records' && (
            <div className="tab-enter">
              <PatientRecordsTab appointments={appointments} />
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="tab-enter">
              <PatientProfileTab
                appointments={appointments}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onLogout={handleLogout}
              />
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom 6-Tab Navigation (<1024px) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[#D8E2E9] bg-white/95 px-1 py-1.5 backdrop-blur-xl lg:hidden dark:border-slate-800/90 dark:bg-[#0B131C]/95"
        aria-label="Mobile Patient Navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`relative flex min-w-[52px] flex-col items-center gap-0.5 rounded-xl border px-2 py-1.5 text-[10px] font-bold transition-all duration-200 ${
                active
                  ? 'border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-200'
                  : 'border-transparent text-[#4E6478] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute -top-[7px] h-[2.5px] w-6 rounded-full bg-[#0F766E] dark:bg-teal-300"
                />
              )}
              <Icon className={`h-4 w-4 transition-transform duration-200 ${active ? 'scale-110' : ''}`} />
              <span>{item.short}</span>
            </button>
          );
        })}
      </nav>

      {/* Circular 56x56px Floating AI Care Orb */}
      {!floatingAiOpen && activeTab !== 'assistant' && (
        <button
          type="button"
          onClick={() => setFloatingAiOpen(true)}
          aria-label="Open Floating CareFlow AI"
          className="fixed bottom-20 right-4 z-40 flex h-14 w-14 flex-col items-center justify-center rounded-full border border-white/25 bg-[#0F766E] text-white shadow-xl transition hover:scale-105 hover:bg-[#115E59] lg:bottom-5 lg:right-4 dark:bg-[#0D9488] dark:hover:bg-[#0F766E]"
        >
          <span className="dot-live absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <Bot className="h-5 w-5" />
          <span className="mt-0.5 text-[9px] font-extrabold tracking-tight">AI Care</span>
        </button>
      )}

      {/* Clinical Notifications Modal */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNotifOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
        >
          <div className="glass-modal modal-pop w-full max-w-[440px] rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#0F766E] dark:bg-teal-400" />
                <h3 className="text-base font-extrabold text-[#0F2438] dark:text-white">
                  Notifications
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                aria-label="Close notifications"
                className="text-[#4E6478] transition hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#4E6478] dark:text-slate-400">
                No new notifications.
              </div>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-0.5">
                {notifications.slice(0, 8).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl border border-[#D8E2E9] bg-[#EEF3F6] p-3.5 dark:border-slate-800 dark:bg-[#0D1621]/90"
                  >
                    <div className="text-xs font-extrabold text-[#0F2438] dark:text-white">
                      {n.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4E6478] dark:text-slate-400">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setNotifOpen(false)}
              className="mt-4 w-full rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] py-2.5 text-xs font-bold text-[#0F2438] transition hover:bg-[#E2EAF0] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Modals & AI Slide-Over Drawer */}
      <FloatingAiWidget
        role="Patient"
        variant="obsidian"
        open={floatingAiOpen}
        onClose={() => setFloatingAiOpen(false)}
        onExpand={() => {
          setFloatingAiOpen(false);
          setActiveTab('assistant');
        }}
        contextSummary={
          activeVisit
            ? `Active Queue Token #${activeVisit.queue_token} in ${activeVisit.department}`
            : undefined
        }
      />

      <PatientQrPassModal appointment={qrPassAppt} onClose={() => setQrPassAppt(null)} />

      <PublicQueueBoardModal
        open={queueBoardOpen}
        variant="obsidian"
        highlightTokens={upcomingVisits.map((v) => v.queue_token)}
        onClose={() => setQueueBoardOpen(false)}
      />

      <HelpSupportModal open={helpOpen} variant="obsidian" onClose={() => setHelpOpen(false)} />

      <EmergencyModal
        open={emergencyOpen}
        variant="obsidian"
        onClose={() => setEmergencyOpen(false)}
      />
    </div>
  );
};
