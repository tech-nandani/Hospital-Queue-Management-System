import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { CareFlowCrossLogo } from '../../utils/patientVisuals';

export const DARK_GRID_STROKE = 'rgba(148, 163, 184, 0.14)';
export const DARK_AXIS_TICK = { fill: '#94a3b8', fontSize: 11 };
export const DARK_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: 'rgba(9, 19, 40, 0.96)',
  border: '1px solid rgba(56, 189, 248, 0.3)',
  borderRadius: '14px',
  color: '#f8fafc',
  fontSize: '12px',
  boxShadow: '0 20px 44px -16px rgba(0, 0, 0, 0.85)',
};

/**
 * Reusable Obsidian dot grid, ambient nebula blobs, and silk SVG ribbon waves
 * matching the Patient Portal across Doctor, Nurse, Receptionist, and Admin views.
 */
export const ObsidianAmbientBg: React.FC<{ idPrefix: string }> = ({ idPrefix }) => (
  <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
    <div className="ambient-dots absolute inset-0 opacity-20" />
    <div className="absolute -top-40 left-10 h-[500px] w-[500px] rounded-full bg-indigo-600/15 blur-[140px]" />
    <div className="absolute -right-24 top-16 h-[520px] w-[520px] rounded-full bg-violet-600/15 blur-[140px]" />
    <div className="absolute -bottom-32 right-24 h-[400px] w-[500px] rounded-full bg-cyan-500/10 blur-[140px]" />
    <svg
      className="absolute inset-0 h-full w-full opacity-40"
      viewBox="0 0 1600 960"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`${idPrefix}_Cyan`} x1="0%" y1="0%" x2="100%" y2="70%">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
          <stop offset="35%" stopColor="#22d3ee" stopOpacity="0.26" />
          <stop offset="70%" stopColor="#6366f1" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${idPrefix}_Violet`} x1="10%" y1="100%" x2="95%" y2="0%">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0" />
          <stop offset="45%" stopColor="#6366f1" stopOpacity="0.2" />
          <stop offset="78%" stopColor="#a855f7" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
        </linearGradient>
        <filter id={`${idPrefix}_Blur`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>
      <path
        d="M120,-60 C420,95 620,210 1050,185 C1310,170 1490,80 1680,-30 L1680,120 C1420,230 1150,260 860,225 C540,185 360,65 80,-45 Z"
        fill={`url(#${idPrefix}_Cyan)`}
        filter={`url(#${idPrefix}_Blur)`}
      />
      <path
        d="M940,1010 C1180,800 1340,600 1500,350 C1570,245 1620,165 1680,100 L1680,340 C1570,475 1450,655 1275,870 C1210,945 1160,990 1100,1015 Z"
        fill={`url(#${idPrefix}_Violet)`}
        filter={`url(#${idPrefix}_Blur)`}
      />
    </svg>
  </div>
);

export interface StaffSidebarNavItem {
  id: number;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface ObsidianStaffSidebarProps {
  brandTitle: string;
  brandSubtitle: string;
  workspaceLabel: string;
  accent?: 'cyan' | 'teal' | 'amber';
  navItems: readonly StaffSidebarNavItem[];
  activeTab: number;
  onSelectTab: (id: number) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  staffName: string;
  staffDepartment?: string;
  onLogout: () => void;
  onLogoClick?: () => void;
  uid: string;
}

const ACCENT_ACTIVE_ICON: Record<'cyan' | 'teal' | 'amber', string> = {
  cyan: 'border-cyan-300/60 bg-gradient-to-br from-cyan-400/25 to-indigo-500/35 text-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.28)]',
  teal: 'border-teal-300/60 bg-gradient-to-br from-teal-400/25 to-cyan-500/35 text-teal-200 shadow-[0_0_14px_rgba(45,212,191,0.28)]',
  amber: 'border-amber-300/60 bg-gradient-to-br from-amber-400/25 to-orange-500/35 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.28)]',
};

const ACCENT_SUB_TEXT: Record<'cyan' | 'teal' | 'amber', string> = {
  cyan: 'text-cyan-300',
  teal: 'text-teal-300',
  amber: 'text-amber-300',
};

/**
 * Shared animated Dark-Obsidian Staff Sidebar with sliding active glider,
 * illuminated icon wells, collapsible desktop rail, and mobile slide-over drawer.
 */
export const ObsidianStaffSidebar: React.FC<ObsidianStaffSidebarProps> = ({
  brandTitle,
  brandSubtitle,
  workspaceLabel,
  accent = 'cyan',
  navItems,
  activeTab,
  onSelectTab,
  collapsed = false,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  staffName,
  staffDepartment,
  onLogout,
  onLogoClick,
  uid,
}) => {
  const navRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [glider, setGlider] = useState<{ top: number; height: number; ready: boolean }>({
    top: 0,
    height: 44,
    ready: false,
  });

  const measureGlider = useCallback(() => {
    const activeBtn = btnRefs.current[activeTab];
    const container = navRef.current;
    if (!activeBtn || !container) return;
    setGlider({
      top: activeBtn.offsetTop,
      height: activeBtn.offsetHeight,
      ready: true,
    });
  }, [activeTab]);

  useLayoutEffect(() => {
    measureGlider();
    const raf = requestAnimationFrame(measureGlider);
    const t = window.setTimeout(measureGlider, 290);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [measureGlider, collapsed, mobileOpen]);

  useEffect(() => {
    window.addEventListener('resize', measureGlider);
    return () => window.removeEventListener('resize', measureGlider);
  }, [measureGlider]);

  const staffInitial = (staffName || brandTitle || 'S').trim().charAt(0).toUpperCase();

  const renderInner = (isCollapsed: boolean, forMobile: boolean) => (
    <div
      className={`flex h-full w-full flex-col justify-between overflow-x-hidden overflow-y-auto ${
        isCollapsed ? 'no-scrollbar px-2.5 py-4' : 'p-4'
      }`}
    >
      <div className="min-w-0 space-y-5">
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between gap-2 px-1'}`}>
          <button
            type="button"
            title={brandTitle}
            onClick={() => {
              onLogoClick?.();
              onSelectTab(0);
              onCloseMobile();
            }}
            className={`group flex min-w-0 items-center ${isCollapsed ? 'justify-center' : 'gap-2.5 text-left'}`}
          >
            <CareFlowCrossLogo
              uid={`${uid}_${forMobile ? 'mob' : 'desk'}`}
              className="h-8 w-8 shrink-0 transition-transform duration-300 group-hover:scale-105"
            />
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="truncate text-[15px] font-extrabold tracking-tight text-white">
                  {brandTitle}
                </div>
                <div
                  className={`truncate text-[9.5px] font-extrabold tracking-[0.14em] uppercase ${ACCENT_SUB_TEXT[accent]}`}
                >
                  {brandSubtitle}
                </div>
              </div>
            )}
          </button>

          {forMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800/80 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {isCollapsed ? (
          <div
            title={`${staffName}${staffDepartment ? ` • ${staffDepartment}` : ''}`}
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800/90 bg-[#050b18]/85 text-xs font-extrabold text-slate-200 relative"
          >
            <span>{staffInitial}</span>
            <span className="dot-live absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400" />
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-slate-800/90 bg-[#050b18]/80 px-3 py-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-slate-200">
              <span className="dot-live h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              <span className="truncate">{staffName}</span>
            </span>
            {staffDepartment && (
              <span className="ml-2 max-w-[92px] truncate font-mono text-[10px] font-semibold text-cyan-300">
                {staffDepartment}
              </span>
            )}
          </div>
        )}

        <div className="w-full min-w-0 space-y-2">
          {!isCollapsed && (
            <div className="px-3 text-[10px] font-extrabold tracking-[0.14em] text-slate-500 uppercase">
              {workspaceLabel}
            </div>
          )}
          <nav
            ref={forMobile ? undefined : navRef}
            className="relative w-full min-w-0 space-y-1.5"
            aria-label={`${brandTitle} navigation`}
          >
            {!forMobile && (
              <div
                aria-hidden="true"
                className="sidebar-active-glider"
                style={{
                  transform: `translate3d(0, ${glider.top}px, 0)`,
                  height: `${glider.height}px`,
                  opacity: glider.ready ? 1 : 0,
                }}
              />
            )}

            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    if (!forMobile) btnRefs.current[item.id] = el;
                  }}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => {
                    onSelectTab(item.id);
                    onCloseMobile();
                  }}
                  className={`sidebar-nav-btn flex w-full min-w-0 items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
                    isCollapsed ? 'justify-center px-2 py-2' : 'justify-between px-2.5 py-1.5'
                  } gap-2 rounded-2xl text-[12.5px] font-bold ${
                    active ? 'is-active text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span
                    className={`flex items-center ${
                      isCollapsed ? 'justify-center' : 'min-w-0 gap-2.5'
                    }`}
                  >
                    <span
                      className={`sidebar-icon-well relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                        active
                          ? ACCENT_ACTIVE_ICON[accent]
                          : 'border-slate-800/80 bg-[#050c1d]/80 text-slate-400'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {isCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-500 px-1 text-[8px] font-extrabold text-white">
                          {item.badge}
                        </span>
                      )}
                    </span>
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </span>

                  {!isCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-full border border-rose-400/35 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-200 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="min-w-0 space-y-2 border-t border-slate-800 pt-4">
        {!forMobile && onToggleCollapse && (
          <button
            type="button"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            onClick={onToggleCollapse}
            className={`hidden w-full items-center justify-center rounded-xl border border-slate-800 bg-[#050c1d]/80 py-2 text-[11px] font-bold text-slate-300 transition hover:border-cyan-400/45 hover:text-white lg:flex ${
              isCollapsed ? 'px-2' : 'gap-2 px-3'
            }`}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0 text-cyan-300" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0 text-slate-400" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        )}
        <button
          type="button"
          title="Sign Out"
          aria-label="Sign Out"
          onClick={() => {
            onLogout();
            onCloseMobile();
          }}
          className={`flex w-full items-center ${
            isCollapsed ? 'justify-center px-2' : 'justify-center gap-2 px-3'
          } rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`glass-sidebar sticky top-0 z-20 hidden h-screen shrink-0 overflow-x-hidden overflow-y-auto transition-[width,min-width,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block ${
          collapsed ? 'w-[80px] min-w-[80px] max-w-[80px]' : 'w-[264px] min-w-[264px] max-w-[264px]'
        }`}
      >
        {renderInner(collapsed, false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="drawer-backdrop fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="glass-sidebar drawer-panel relative z-10 h-full w-[280px] max-w-[84vw] shadow-2xl">
            {renderInner(false, true)}
          </aside>
        </div>
      )}
    </>
  );
};
