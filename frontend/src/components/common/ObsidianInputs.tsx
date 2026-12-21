import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import { todayIsoDate } from '../../utils/dateTime';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseIsoParts(iso?: string): { y: number; m: number; d: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [ys, ms, ds] = iso.split('-');
  const y = parseInt(ys, 10);
  const m = parseInt(ms, 10) - 1;
  const d = parseInt(ds, 10);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return null;
  return { y, m, d };
}

function toIsoString(y: number, m: number, d: number): string {
  const mm = String(m + 1).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

function formatDisplayDate(iso?: string): string {
  const parts = parseIsoParts(iso);
  if (!parts) return '';
  return `${String(parts.d).padStart(2, '0')} ${MONTH_SHORT[parts.m]} ${parts.y}`;
}

interface FloatingCoords {
  top: number;
  left: number;
  width: number;
  placement: 'bottom' | 'top';
}

function useFloatingPortalPosition(
  open: boolean,
  triggerRef: React.RefObject<HTMLElement | null>,
  popoverRef: React.RefObject<HTMLDivElement | null>,
  onClose: () => void,
  minWidth = 220,
  estimatedHeight = 280,
) {
  const [coords, setCoords] = useState<FloatingCoords | null>(null);

  const updateCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(vw - 16, Math.max(rect.width, minWidth));
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));

    const popH = popoverRef.current?.offsetHeight || estimatedHeight;
    const spaceBelow = vh - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openUp = spaceBelow < Math.min(popH, 240) && spaceAbove > spaceBelow;
    const rawTop = openUp ? Math.max(8, rect.top - popH - 6) : Math.min(vh - popH - 8, rect.bottom + 6);

    setCoords({
      top: Math.max(8, rawTop),
      left,
      width,
      placement: openUp ? 'top' : 'bottom',
    });
  }, [triggerRef, popoverRef, minWidth, estimatedHeight]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updateCoords();
    const raf = requestAnimationFrame(updateCoords);
    return () => cancelAnimationFrame(raf);
  }, [open, updateCoords]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      onClose();
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open, onClose, updateCoords, triggerRef, popoverRef]);

  return coords;
}

export interface ObsidianSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

export interface ObsidianSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<ObsidianSelectOption | string>;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  icon?: React.ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  headerLabel?: string;
  allowClear?: boolean;
}

/**
 * Portal-anchored Dark-Obsidian Glass Select Menu replacing native browser `<select>`
 * popups site-wide with animated hover states, optional inline search, and cyan accents.
 */
export const ObsidianSelect: React.FC<ObsidianSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select option…',
  searchable,
  searchPlaceholder = 'Search options…',
  icon,
  ariaLabel,
  disabled = false,
  className = '',
  triggerClassName = 'h-10 px-3 text-xs font-bold',
  headerLabel,
  allowClear = false,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [focusIdx, setFocusIdx] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const normalized = useMemo<ObsidianSelectOption[]>(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt,
      ),
    [options],
  );

  const showSearch = searchable ?? normalized.length >= 6;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return normalized;
    return normalized.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)),
    );
  }, [normalized, search]);

  const selectedOption = normalized.find((opt) => opt.value === value);

  const handleClose = useCallback(() => {
    setOpen(false);
    setSearch('');
  }, []);

  const coords = useFloatingPortalPosition(open, triggerRef, popoverRef, handleClose, 220, 260);

  useEffect(() => {
    if (open && showSearch) {
      const t = window.setTimeout(() => searchRef.current?.focus(), 20);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [open, showSearch]);

  const pick = (optValue: string) => {
    onChange(optValue);
    handleClose();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      if (!open) {
        const idx = Math.max(
          0,
          normalized.findIndex((o) => o.value === value),
        );
        setFocusIdx(idx);
        setOpen(true);
      } else if (e.key === 'ArrowDown') {
        setFocusIdx((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        setFocusIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[focusIdx]) {
        pick(filtered[focusIdx].value);
      }
    }
  };

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel || placeholder}
        disabled={disabled}
        onClick={() => !disabled && setOpen((p) => !p)}
        onKeyDown={handleTriggerKeyDown}
        className={`dark-input flex w-full items-center justify-between gap-2 rounded-xl text-left transition select-none disabled:cursor-not-allowed disabled:opacity-55 ${triggerClassName} ${
          open
            ? 'border-[#0F766E] ring-2 ring-[#0F766E]/15 dark:border-teal-400 dark:ring-teal-400/20'
            : 'hover:border-[#0F766E]/45 dark:hover:border-teal-400/45'
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {icon && <span className="shrink-0 text-[#0F766E] dark:text-teal-300">{icon}</span>}
          <span
            className={`min-w-0 flex-1 truncate ${
              selectedOption
                ? 'text-[#0F2438] dark:text-slate-100'
                : 'text-[#5A7288] dark:text-slate-400'
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {allowClear && value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label={`Clear ${ariaLabel || 'selection'}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="flex h-5 w-5 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-3 w-3" />
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-[#5A7288] transition-transform duration-200 dark:text-slate-400 ${
              open ? 'rotate-180 text-[#0F766E] dark:text-teal-300' : ''
            }`}
          />
        </span>
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="listbox"
            aria-label={ariaLabel || placeholder}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              zIndex: 180,
            }}
            className="careflow-obsidian-popover modal-pop rounded-2xl p-1.5"
          >
            {(headerLabel || (allowClear && value)) && (
              <div className="flex items-center justify-between px-2.5 py-1.5">
                <span className="text-[10px] font-bold tracking-[0.14em] text-[#5A7288] uppercase dark:text-slate-400">
                  {headerLabel || 'Select option'}
                </span>
                {allowClear && value && (
                  <button
                    type="button"
                    onClick={() => pick('')}
                    className="text-[11px] font-semibold text-[#0F766E] transition hover:text-[#115E59] dark:text-teal-300 dark:hover:text-teal-200"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            {showSearch && (
              <div className="mb-1.5 flex h-9 items-center gap-2 rounded-xl border border-[#CBD8E2] bg-[#EEF3F6] px-2.5 focus-within:border-[#0F766E] dark:border-slate-700/75 dark:bg-[#0D1621] dark:focus-within:border-teal-400/70">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#5A7288] dark:text-slate-400" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setFocusIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setFocusIdx((i) => Math.min(filtered.length - 1, i + 1));
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setFocusIdx((i) => Math.max(0, i - 1));
                    } else if (e.key === 'Enter' && filtered[focusIdx]) {
                      e.preventDefault();
                      pick(filtered[focusIdx].value);
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-xs text-[#0F2438] placeholder-[#5A7288] outline-none dark:text-white dark:placeholder-slate-500"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="text-[#5A7288] hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            <div className="max-h-[228px] space-y-0.5 overflow-y-auto pr-0.5">
              {filtered.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[#5A7288] dark:text-slate-400">
                  No matching options
                </div>
              ) : (
                filtered.map((opt, idx) => {
                  const active = opt.value === value;
                  const highlighted = idx === focusIdx && !active;
                  return (
                    <button
                      key={`${opt.value}_${idx}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setFocusIdx(idx)}
                      onClick={() => pick(opt.value)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? 'border-[#0F766E]/35 bg-[#0F766E]/10 font-bold text-[#0F766E] dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-200'
                          : highlighted
                            ? 'border-[#D8E2E9] bg-[#EEF3F6] font-medium text-[#0F2438] dark:border-slate-700/70 dark:bg-white/[0.06] dark:text-white'
                            : 'border-transparent font-medium text-[#334E68] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="truncate text-[10.5px] text-[#5A7288] dark:text-slate-400">
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-teal-300" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export interface ObsidianDatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  ariaLabel?: string;
  allowClear?: boolean;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
}

/**
 * Portal-anchored Dark-Obsidian Interactive Calendar Date Picker replacing
 * browser-native `<input type="date">` popups site-wide with Month/Year drilldown
 * and cyan-indigo glass visuals.
 */
export const ObsidianDatePicker: React.FC<ObsidianDatePickerProps> = ({
  value,
  onChange,
  min,
  max,
  placeholder = 'Select date',
  ariaLabel,
  allowClear = false,
  disabled = false,
  className = '',
  triggerClassName = 'h-10 px-3 text-xs font-bold',
}) => {
  const todayIso = useMemo(() => todayIsoDate(), []);
  const todayParts = useMemo(() => parseIsoParts(todayIso)!, [todayIso]);

  const initialParts = parseIsoParts(value) || parseIsoParts(min) || todayParts;
  const [open, setOpen] = useState(false);
  const [calView, setCalView] = useState<'days' | 'months' | 'years'>('days');
  const [calYear, setCalYear] = useState(initialParts.y);
  const [calMonth, setCalMonth] = useState(initialParts.m);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const handleClose = useCallback(() => {
    setOpen(false);
    setCalView('days');
  }, []);

  const coords = useFloatingPortalPosition(open, triggerRef, popoverRef, handleClose, 296, 336);

  useEffect(() => {
    if (!open) return;
    const p = parseIsoParts(value) || parseIsoParts(min) || todayParts;
    setCalYear(p.y);
    setCalMonth(p.m);
    setCalView('days');
  }, [open, value, min, todayParts]);

  const minYear = useMemo(() => parseIsoParts(min)?.y ?? 1920, [min]);
  const maxYear = useMemo(() => Math.max(parseIsoParts(max)?.y ?? todayParts.y + 5, todayParts.y + 5), [max, todayParts.y]);

  const yearsRange = useMemo(() => {
    const out: number[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) out.push(y);
    return out;
  }, [minYear, maxYear]);

  const isDateDisabled = useCallback(
    (iso: string) => Boolean((min && iso < min) || (max && iso > max)),
    [min, max],
  );

  const calendarCells = useMemo(() => {
    const firstDow = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const prevMonthLast = new Date(calYear, calMonth, 0).getDate();

    const cells: Array<{ y: number; m: number; d: number; outside: boolean }> = [];
    for (let i = firstDow - 1; i >= 0; i -= 1) {
      const pm = calMonth - 1 < 0 ? 11 : calMonth - 1;
      const py = calMonth - 1 < 0 ? calYear - 1 : calYear;
      cells.push({ y: py, m: pm, d: prevMonthLast - i, outside: true });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ y: calYear, m: calMonth, d, outside: false });
    }
    while (cells.length < 42) {
      const nextIdx = cells.length - (firstDow + daysInMonth) + 1;
      const nm = calMonth + 1 > 11 ? 0 : calMonth + 1;
      const ny = calMonth + 1 > 11 ? calYear + 1 : calYear;
      cells.push({ y: ny, m: nm, d: nextIdx, outside: true });
    }
    return cells;
  }, [calYear, calMonth]);

  const navigate = (delta: number) => {
    if (calView === 'days') {
      let nextM = calMonth + delta;
      let nextY = calYear;
      if (nextM > 11) {
        nextM = 0;
        nextY += 1;
      } else if (nextM < 0) {
        nextM = 11;
        nextY -= 1;
      }
      if (nextY < minYear || nextY > maxYear) return;
      setCalMonth(nextM);
      setCalYear(nextY);
    } else if (calView === 'months') {
      const nextY = calYear + delta;
      if (nextY < minYear || nextY > maxYear) return;
      setCalYear(nextY);
    } else {
      const nextY = Math.max(minYear, Math.min(maxYear, calYear + delta * 12));
      setCalYear(nextY);
    }
  };

  const formatted = formatDisplayDate(value);

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || placeholder}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => !disabled && setOpen((p) => !p)}
        className={`dark-input flex w-full items-center justify-between gap-2 rounded-xl text-left transition select-none disabled:cursor-not-allowed disabled:opacity-55 ${triggerClassName} ${
          open
            ? 'border-[#0F766E] ring-2 ring-[#0F766E]/15 dark:border-teal-400 dark:ring-teal-400/20'
            : 'hover:border-[#0F766E]/45 dark:hover:border-teal-400/45'
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-teal-300" />
          <span
            className={`truncate ${
              formatted ? 'text-[#0F2438] dark:text-slate-100' : 'text-[#5A7288] dark:text-slate-400'
            }`}
          >
            {formatted || placeholder}
          </span>
        </span>
        {allowClear && value && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            aria-label={`Clear ${ariaLabel || 'date'}`}
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#5A7288] transition hover:bg-slate-200/70 hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-3 w-3" />
          </span>
        )}
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={ariaLabel || 'Select date'}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: Math.min(312, coords.width),
              zIndex: 185,
            }}
            className="careflow-obsidian-popover modal-pop rounded-2xl p-4"
          >
            {/* Header Bar with Month/Year Drilldown */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Previous"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition hover:bg-[#E1EAF0] hover:text-[#0F2438] dark:border-slate-700/60 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.1] dark:hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalView((v) =>
                    v === 'days' ? 'months' : v === 'months' ? 'years' : 'days',
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl border border-transparent px-2.5 py-1 text-xs font-extrabold text-[#0F2438] transition hover:border-[#0F766E]/30 hover:bg-[#0F766E]/10 dark:text-white dark:hover:border-teal-400/35 dark:hover:bg-teal-400/10"
              >
                <span>
                  {calView === 'days'
                    ? `${MONTH_NAMES[calMonth]} ${calYear}`
                    : calView === 'months'
                      ? `${calYear}`
                      : 'Select Year'}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#0F766E] transition-transform dark:text-teal-300 ${
                    calView !== 'days' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={() => navigate(1)}
                aria-label="Next"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D8E2E9] bg-[#EEF3F6] text-[#334E68] transition hover:bg-[#E1EAF0] hover:text-[#0F2438] dark:border-slate-700/60 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.1] dark:hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {calView === 'days' && (
              <div>
                <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#5A7288] uppercase dark:text-slate-400">
                  <span>Su</span>
                  <span>Mo</span>
                  <span>Tu</span>
                  <span>We</span>
                  <span>Th</span>
                  <span>Fr</span>
                  <span>Sa</span>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map(({ y, m, d, outside }) => {
                    const iso = toIsoString(y, m, d);
                    const cellDisabled = isDateDisabled(iso);
                    const isSelected = iso === value;
                    const isToday = iso === todayIso;
                    return (
                      <button
                        key={iso}
                        type="button"
                        disabled={cellDisabled}
                        onClick={() => {
                          onChange(iso);
                          handleClose();
                        }}
                        className={`h-8 rounded-lg text-xs font-semibold tabular-nums transition ${
                          isSelected
                            ? 'bg-[#0F766E] font-extrabold text-white shadow-xs dark:bg-[#0D9488]'
                            : cellDisabled
                              ? 'cursor-not-allowed text-slate-300 dark:text-slate-600/45'
                              : isToday
                                ? 'border border-[#0F766E]/55 text-[#0F766E] hover:bg-[#0F766E]/10 dark:border-teal-400/50 dark:text-teal-200 dark:hover:bg-teal-400/15'
                                : outside
                                  ? 'text-slate-400 hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-600 dark:hover:bg-white/[0.04] dark:hover:text-slate-300'
                                  : 'text-[#0F2438] hover:bg-[#EEF3F6] dark:text-slate-200 dark:hover:bg-white/[0.08] dark:hover:text-white'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {calView === 'months' && (
              <div className="grid grid-cols-3 gap-1.5 py-1">
                {MONTH_SHORT.map((mName, mIdx) => {
                  const active = mIdx === calMonth;
                  return (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => {
                        setCalMonth(mIdx);
                        setCalView('days');
                      }}
                      className={`h-9 rounded-xl text-xs font-semibold transition ${
                        active
                          ? 'bg-[#0F766E] text-white dark:bg-[#0D9488]'
                          : 'border border-[#D8E2E9] bg-[#EEF3F6] text-[#0F2438] hover:bg-[#E1EAF0] dark:border-slate-700/50 dark:bg-white/[0.03] dark:text-slate-200 dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      {mName}
                    </button>
                  );
                })}
              </div>
            )}

            {calView === 'years' && (
              <div className="grid max-h-[212px] grid-cols-4 gap-1.5 overflow-y-auto py-0.5 pr-1">
                {yearsRange.map((y) => {
                  const active = y === calYear;
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => {
                        setCalYear(y);
                        setCalView('months');
                      }}
                      className={`h-8 rounded-lg text-xs font-semibold tabular-nums transition ${
                        active
                          ? 'bg-[#0F766E] text-white dark:bg-[#0D9488]'
                          : 'text-[#334E68] hover:bg-[#EEF3F6] hover:text-[#0F2438] dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
                      }`}
                    >
                      {y}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Footer */}
            <div className="mt-3 flex items-center justify-between border-t border-[#D8E2E9] pt-2.5 dark:border-slate-800/80">
              <div className="flex items-center gap-2">
                {!isDateDisabled(todayIso) && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange(todayIso);
                      handleClose();
                    }}
                    className="rounded-lg border border-[#D8E2E9] bg-[#EEF3F6] px-2.5 py-1 text-[11px] font-bold text-[#0F766E] transition hover:border-[#0F766E]/45 hover:bg-[#0F766E]/10 dark:border-slate-700/70 dark:bg-white/[0.04] dark:text-teal-300 dark:hover:border-teal-400/50 dark:hover:bg-teal-400/10"
                  >
                    Today
                  </button>
                )}
                {allowClear && value && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      handleClose();
                    }}
                    className="text-[11px] font-semibold text-[#5A7288] transition hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-300"
                  >
                    Clear
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg bg-[#0F766E] px-3 py-1 text-[11px] font-bold text-white shadow-xs transition hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
              >
                Done
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
