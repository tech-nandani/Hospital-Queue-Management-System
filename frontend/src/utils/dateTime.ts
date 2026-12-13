import { BOOKING_TIME_SLOTS } from '../types/careflow';

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIsoDate(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function parseSlotDateTime(slot: string, isoDate: string): Date | null {
  try {
    const trimmed = slot.trim();
    const parts = trimmed.split(' ');
    if (parts.length !== 2) return null;
    const [hh, mm] = parts[0].split(':').map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
    let hour = hh;
    const isPm = parts[1].toUpperCase() === 'PM';
    if (isPm && hour < 12) hour += 12;
    if (!isPm && hour === 12) hour = 0;
    const [y, m, d] = isoDate.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, hour, mm, 0, 0);
  } catch {
    return null;
  }
}

export function isSlotInPast(slot: string, isoDate: string): boolean {
  const now = new Date();
  const today = todayIsoDate();
  if (isoDate < today) return true;
  if (isoDate > today) return false;
  const slotDt = parseSlotDateTime(slot, isoDate);
  if (!slotDt) return false;
  return slotDt.getTime() < now.getTime();
}

export function getDefaultSlotForDate(
  isoDate: string,
  slots: readonly string[] = BOOKING_TIME_SLOTS,
): string | null {
  const today = todayIsoDate();
  if (isoDate > today) {
    return slots.length > 0 ? slots[0] : null;
  }
  for (const slot of slots) {
    if (!isSlotInPast(slot, isoDate)) {
      return slot;
    }
  }
  return null;
}

export function to24HourTime(slotOrTime: string): string {
  const trimmed = slotOrTime.trim();
  if (!trimmed.includes('AM') && !trimmed.includes('PM')) {
    return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
  }
  const [timePart, meridiem] = trimmed.split(' ');
  const [hStr, mStr] = timePart.split(':');
  let hour = Number(hStr);
  const minute = Number(mStr);
  const upper = meridiem.toUpperCase();
  if (upper === 'PM' && hour < 12) hour += 12;
  if (upper === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
}

export function to12HourSlot(time24: string): string {
  if (!time24) return '';
  if (time24.includes('AM') || time24.includes('PM')) return time24;
  const [hStr, mStr] = time24.split(':');
  let hour = Number(hStr);
  const minute = Number(mStr || '0');
  if (Number.isNaN(hour) || Number.isNaN(minute)) return time24;
  const period = hour >= 12 ? 'PM' : 'AM';
  if (hour === 0) hour = 12;
  else if (hour > 12) hour -= 12;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

export function formatReadableDate(isoDate?: string | null): string {
  if (!isoDate) return 'Not provided';
  const parsed = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortDateParts(isoDate: string): {
  dayNum: string;
  monthShort: string;
  weekdayShort: string;
} {
  const parsed = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { dayNum: '--', monthShort: '---', weekdayShort: '---' };
  }
  return {
    dayNum: String(parsed.getDate()).padStart(2, '0'),
    monthShort: parsed.toLocaleDateString('en-US', { month: 'short' }),
    weekdayShort: parsed.toLocaleDateString('en-US', { weekday: 'short' }),
  };
}
