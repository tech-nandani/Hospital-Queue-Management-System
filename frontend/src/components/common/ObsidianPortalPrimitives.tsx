import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { CareFlowCrossLogo } from '../../utils/patientVisuals';

export const DARK_GRID_STROKE = 'rgba(148, 163, 184, 0.16)';
export const DARK_AXIS_TICK = { fill: '#64748b', fontSize: 11 };
export const DARK_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--cf-popover)',
  border: '1px solid var(--cf-border-strong)',
  borderRadius: '14px',
  color: 'var(--cf-ink)',
  fontSize: '12px',
  boxShadow: 'var(--cf-shadow)',
};

export function getClinicalChartTokens(isDark: boolean) {
  return {
    gridStroke: isDark ? 'rgba(148, 179, 198, 0.14)' : 'rgba(15, 41, 66, 0.09)',
    axisTick: { fill: isDark ? '#8298AA' : '#5A7288', fontSize: 11 },
    pieStroke: isDark ? '#0B131C' : '#FFFFFF',
    primary: isDark ? '#2DD4BF' : '#0F766E',
    navy: isDark ? '#38BDF8' : '#0F2942',
    emerald: isDark ? '#34D399' : '#047857',
    amber: isDark ? '#FBBF24' : '#B45309',
    rose: isDark ? '#FB7185' : '#BE123C',
    tooltipStyle: {
      backgroundColor: isDark ? '#142130' : '#FFFFFF',
      border: isDark ? '1px solid rgba(148, 179, 198, 0.24)' : '1px solid #D8E2E9',
      borderRadius: '14px',
      color: isDark ? '#EEF4F7' : '#0F2438',
      fontSize: '12px',
      boxShadow: isDark
        ? '0 20px 44px -16px rgba(0, 0, 0, 0.82)'
        : '0 14px 32px -12px rgba(15, 41, 66, 0.16)',
    } as React.CSSProperties,
  };
}

/**
 * Calm architectural clinical background grid with whisper-soft medical teal
 * and hospital navy accents (works natively in both Light and Dark themes).
 */
export const ObsidianAmbientBg: React.FC<{ idPrefix?: string }> = ({ idPrefix = 'cf' }) => (
  <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
    <div className="ambient-dots absolute inset-0 opacity-35 dark:opacity-25" />
    <div className="absolute -top-44 left-10 h-[440px] w-[440px] rounded-full bg-teal-500/[0.06] blur-[120px] dark:bg-teal-500/[0.08]" />
    <div className="absolute -right-24 top-16 h-[460px] w-[460px] rounded-full bg-sky-700/[0.05] blur-[120px] dark:bg-sky-600/[0.08]" />
    <svg
      className="absolute inset-0 h-full w-full opacity-[0.18] dark:opacity-[0.22]"
      viewBox="0 0 1600 960"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`${idPrefix}_Teal`} x1="0%" y1="0%" x2="100%" y2="70%">
          <stop offset="0%" stopColor="#0F766E" stopOpacity="0" />
          <stop offset="40%" stopColor="#0F766E" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#1E496E" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M120,-60 C420,95 620,210 1050,185 C1310,170 1490,80 1680,-30 L1680,100 C1420,210 1150,240 860,205 C540,165 360,55 80,-45 Z"
        fill={`url(#${idPrefix}_Teal)`}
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
  cyan: 'border-[#0F766E]/35 bg-[#0F766E]/12 text-[#0F766E] dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200',
  teal: 'border-emerald-600/35 bg-emerald-600/12 text-emerald-700 dark:border-emerald-400/50 dark:bg-emerald-500/20 dark:text-emerald-200',
  amber: 'border-amber-600/35 bg-amber-500/15 text-amber-800 dark:border-amber-400/50 dark:bg-amber-500/20 dark:text-amber-200',
};

const ACCENT_SUB_TEXT: Record<'cyan' | 'teal' | 'amber', string> = {
  cyan: 'text-[#0F766E] dark:text-teal-300',
  teal: 'text-emerald-700 dark:text-emerald-300',
  amber: 'text-amber-700 dark:text-amber-300',
};

/**
 * Shared animated Clinical Staff Sidebar with sliding active glider,
 * clean medical icon wells, collapsible desktop rail, and mobile slide-over drawer.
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
                <div className="truncate text-[15px] font-extrabold tracking-tight text-[#0F2438] dark:text-white">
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
              className="rounded-lg p-1.5 text-[#5A7288] transition hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {isCollapsed ? (
          <div
            title={`${staffName}${staffDepartment ? ` • ${staffDepartment}` : ''}`}
            className="relative mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] text-xs font-extrabold text-[#0F2438] dark:border-slate-700/80 dark:bg-[#0D1621] dark:text-slate-200"
          >
            <span>{staffInitial}</span>
            <span className="dot-live absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500" />
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] px-3 py-2 dark:border-slate-800/90 dark:bg-[#0D1621]/90">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-[#0F2438] dark:text-slate-200">
              <span className="dot-live h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="truncate">{staffName}</span>
            </span>
            {staffDepartment && (
              <span className="ml-2 max-w-[92px] truncate font-mono text-[10px] font-semibold text-[#0F766E] dark:text-teal-300">
                {staffDepartment}
              </span>
            )}
          </div>
        )}

        <div className="w-full min-w-0 space-y-2">
          {!isCollapsed && (
            <div className="px-3 text-[10px] font-extrabold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-500">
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
                  className={`sidebar-nav-btn flex w-full min-w-0 items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/50 ${
                    isCollapsed ? 'justify-center px-2 py-2' : 'justify-between px-2.5 py-1.5'
                  } gap-2 rounded-2xl text-[12.5px] font-bold ${
                    active
                      ? 'is-active text-[#0F766E] dark:text-teal-200'
                      : 'text-[#334E68] hover:text-[#0F2438] dark:text-slate-300 dark:hover:text-white'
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
                          : 'border-[#D8E2E9] bg-[#F6F9FB] text-[#5A7288] dark:border-slate-800/80 dark:bg-[#0D1621] dark:text-slate-400'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {isCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-600 px-1 text-[8px] font-extrabold text-white">
                          {item.badge}
                        </span>
                      )}
                    </span>
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </span>

                  {!isCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-full border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-700 tabular-nums dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-200">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="min-w-0 space-y-2 border-t border-[#D8E2E9] pt-4 dark:border-slate-800">
        {!forMobile && onToggleCollapse && (
          <button
            type="button"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            onClick={onToggleCollapse}
            className={`hidden w-full items-center justify-center rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] py-2 text-[11px] font-bold text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F2438] dark:border-slate-800 dark:bg-[#0D1621] dark:text-slate-300 dark:hover:border-teal-400/45 dark:hover:text-white lg:flex ${
              isCollapsed ? 'px-2' : 'gap-2 px-3'
            }`}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0 text-[#5A7288] dark:text-slate-400" />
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
          } rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20`}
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
            className="drawer-backdrop fixed inset-0 bg-slate-900/50 backdrop-blur-sm dark:bg-black/75"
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
