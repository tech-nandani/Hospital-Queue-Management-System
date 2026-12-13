import React, { useMemo, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import { Appointment, BOOKING_TIME_SLOTS } from '../../types/careflow';
import {
  addDaysIsoDate,
  formatReadableDate,
  isSlotInPast,
  to12HourSlot,
  todayIsoDate,
} from '../../utils/dateTime';
import { KineticRightArrow } from '../../utils/patientVisuals';
import { ConfirmModal } from '../common/CareFlowModals';
import { ObsidianDatePicker } from '../common/ObsidianInputs';

interface PatientVisitsTabProps {
  appointments: Appointment[];
  onRefresh: () => Promise<void>;
  onAddFeedbackNotification: (rating: number, appt: Appointment) => void;
  onOpenQrPass?: (appt: Appointment) => void;
  onBookVisit?: () => void;
  onViewRecords?: () => void;
}

type VisitFilter = 'All' | 'Upcoming' | 'Completed' | 'Cancelled';

function statusRank(status: string): number {
  if (status === 'calling' || status === 'in_consultation') return 0;
  if (status === 'waiting' || status === 'checked_in') return 1;
  if (status === 'upcoming') return 2;
  if (status === 'completed') return 3;
  return 4;
}

export const PatientVisitsTab: React.FC<PatientVisitsTabProps> = ({
  appointments,
  onRefresh,
  onAddFeedbackNotification,
  onOpenQrPass,
  onBookVisit,
  onViewRecords,
}) => {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<VisitFilter>('All');
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [clearAllConfirm, setClearAllConfirm] = useState(false);

  const [reschedTarget, setReschedTarget] = useState<Appointment | null>(null);
  const today = todayIsoDate();
  const maxDate = addDaysIsoDate(today, 90);
  const [reschedDate, setReschedDate] = useState(today);
  const [reschedSlot, setReschedSlot] = useState<string>(BOOKING_TIME_SLOTS[0]);
  const [reschedOccupied, setReschedOccupied] = useState<string[]>([]);

  const [ratingTarget, setRatingTarget] = useState<Appointment | null>(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [localRatings, setLocalRatings] = useState<Record<number, number>>({});

  const counts = useMemo(() => {
    const upcoming = appointments.filter((a) =>
      ['calling', 'in_consultation', 'waiting', 'checked_in', 'upcoming'].includes(a.status),
    ).length;
    const completed = appointments.filter((a) => a.status === 'completed').length;
    const cancelled = appointments.filter((a) => a.status === 'cancelled').length;
    return { All: appointments.length, Upcoming: upcoming, Completed: completed, Cancelled: cancelled };
  }, [appointments]);

  const filtered = useMemo(() => {
    const list = appointments.filter((a) => {
      if (filter === 'Upcoming') {
        return ['calling', 'in_consultation', 'waiting', 'checked_in', 'upcoming'].includes(
          a.status,
        );
      }
      if (filter === 'Completed') return a.status === 'completed';
      if (filter === 'Cancelled') return a.status === 'cancelled';
      return true;
    });
    return [...list].sort((a, b) => statusRank(a.status) - statusRank(b.status));
  }, [appointments, filter]);

  const openReschedule = async (appt: Appointment) => {
    setReschedTarget(appt);
    const startD = appt.appointment_date >= today ? appt.appointment_date : today;
    setReschedDate(startD);
    setReschedSlot(to12HourSlot(appt.appointment_time) || BOOKING_TIME_SLOTS[0]);
    try {
      const occ = await apiClient.getOccupiedSlots({ doctor: appt.doctor, date: startD });
      setReschedOccupied(occ.occupied_slots.map(to12HourSlot));
    } catch {
      setReschedOccupied([]);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">My Visits</h1>
          <p className="text-sm text-slate-400">
            Track active queue tokens, reschedule upcoming visits, or review completed summaries.
          </p>
        </div>
        {counts.Cancelled > 0 && (
          <button
            type="button"
            onClick={() => setClearAllConfirm(true)}
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-extrabold text-rose-300 transition hover:bg-rose-500/20"
          >
            Clear cancelled ({counts.Cancelled})
          </button>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['All', 'Upcoming', 'Completed', 'Cancelled'] as VisitFilter[]).map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                active
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700/75 bg-[#060f22]/80 text-slate-400 hover:text-white'
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          );
        })}
      </div>

      {counts.Cancelled > 0 && (filter === 'All' || filter === 'Cancelled') && (
        <div className="rounded-2xl border border-slate-800 bg-[#060f22]/75 px-4 py-2.5 text-xs text-slate-400">
          Cancelled visits auto-clean after 7 days, or you can remove them anytime.
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <p className="text-sm font-bold text-white">No visits in {filter}.</p>
          <p className="mt-1 text-xs text-slate-400">
            Your scheduled and completed outpatient visits appear here.
          </p>
          {onBookVisit && (
            <button
              type="button"
              onClick={onBookVisit}
              className="mt-4 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950"
            >
              Book an Appointment
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => {
            const isActive = ['upcoming', 'waiting', 'checked_in', 'calling', 'in_consultation'].includes(
              a.status,
            );
            const spine =
              a.status === 'cancelled'
                ? 'border-l-rose-500'
                : a.status === 'completed'
                  ? 'border-l-emerald-400'
                  : 'border-l-cyan-400';
            const pill =
              a.status === 'cancelled'
                ? 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                : a.status === 'completed'
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                  : 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200';
            const rated = localRatings[a.id];

            return (
              <div
                key={a.id}
                className={`glass-card flex flex-col justify-between gap-4 rounded-2xl border-l-4 ${spine} p-5 sm:flex-row sm:items-center`}
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#050c1d] font-mono">
                    <span className="text-[9px] text-slate-400 uppercase">TOKEN</span>
                    <span className="text-sm font-extrabold text-white">#{a.queue_token}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-white">{a.department}</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold capitalize ${pill}`}
                      >
                        {a.status.replace('_', ' ')}
                      </span>
                      {rated && (
                        <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-200">
                          Rated {rated}&#9733;
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-slate-300">
                      {a.doctor_details?.name || 'Assigned Doctor'} &bull;{' '}
                      {formatReadableDate(a.appointment_date)} at {to12HourSlot(a.appointment_time)}
                    </div>
                    <div className="text-xs text-slate-400">
                      {a.priority} Priority
                      {isActive ? ` • ~${a.estimated_wait_minutes} min estimated wait` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isActive && onOpenQrPass && (
                    <button
                      type="button"
                      onClick={() => onOpenQrPass(a)}
                      className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      QR Pass
                    </button>
                  )}
                  {isActive && (
                    <>
                      <button
                        type="button"
                        onClick={() => openReschedule(a)}
                        className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:border-cyan-400/40"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelTarget(a)}
                        className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {a.status === 'completed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRatingTarget(a);
                          setRatingStars(rated || 5);
                        }}
                        className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        {rated ? `Rated ${rated}★` : 'Rate Visit'}
                      </button>
                      {onViewRecords && (
                        <button
                          type="button"
                          onClick={onViewRecords}
                          className="group inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-cyan-400/40"
                        >
                          <span>View Rx</span>
                          <KineticRightArrow className="h-3 w-3" />
                        </button>
                      )}
                    </>
                  )}
                  {a.status === 'cancelled' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.deleteCancelledAppointment(a.id);
                        await onRefresh();
                        showToast('Cancelled visit removed.', 'info');
                      }}
                      className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-300 hover:border-rose-400/40 hover:text-rose-300"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      {reschedTarget && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReschedTarget(null);
          }}
        >
          <div className="glass-modal modal-pop w-full max-w-[460px] rounded-3xl p-6">
            <h3 className="text-base font-extrabold text-white">
              Reschedule Visit (#{reschedTarget.queue_token})
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {reschedTarget.department} &bull; {reschedTarget.doctor_details?.name}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">New Date</label>
                <ObsidianDatePicker
                  value={reschedDate}
                  min={today}
                  max={maxDate}
                  ariaLabel="New Appointment Date"
                  onChange={async (d) => {
                    setReschedDate(d);
                    try {
                      const occ = await apiClient.getOccupiedSlots({
                        doctor: reschedTarget.doctor,
                        date: d,
                      });
                      setReschedOccupied(occ.occupied_slots.map(to12HourSlot));
                    } catch {
                      setReschedOccupied([]);
                    }
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-300">
                  New Time Slot
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {BOOKING_TIME_SLOTS.map((slot) => {
                    const busy = reschedOccupied.includes(slot) || isSlotInPast(slot, reschedDate);
                    const active = reschedSlot === slot && !busy;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={busy}
                        onClick={() => setReschedSlot(slot)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                          active
                            ? 'border-cyan-400 bg-cyan-400 font-extrabold text-slate-950'
                            : busy
                              ? 'border-slate-800 bg-slate-900 text-slate-600 line-through'
                              : 'border-slate-700 text-slate-300 hover:border-cyan-400/50'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReschedTarget(null)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiClient.rescheduleAppointment(reschedTarget.id, {
                      appointment_date: reschedDate,
                      appointment_time: reschedSlot,
                    });
                    setReschedTarget(null);
                    await onRefresh();
                    showToast('Visit rescheduled', 'success');
                  } catch (err) {
                    showToast(
                      err instanceof Error ? err.message : 'Unable to reschedule',
                      'error',
                    );
                  }
                }}
                className="rounded-xl bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-cyan-300"
              >
                Save New Slot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rate Visit Modal */}
      {ratingTarget && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRatingTarget(null);
          }}
        >
          <div className="glass-modal modal-pop w-full max-w-[380px] rounded-3xl p-6 text-center">
            <h3 className="text-base font-extrabold text-white">Rate Your Consultation</h3>
            <p className="mt-1 text-xs text-slate-400">
              {ratingTarget.department} &bull; {ratingTarget.doctor_details?.name}
            </p>
            <div className="my-5 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRatingStars(n)}
                  aria-label={`${n} stars`}
                  className={`text-3xl transition ${
                    n <= ratingStars ? 'scale-110 text-amber-400' : 'text-slate-700'
                  }`}
                >
                  &#9733;
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalRatings((prev) => ({ ...prev, [ratingTarget.id]: ratingStars }));
                  onAddFeedbackNotification(ratingStars, ratingTarget);
                  showToast(`Submitted ${ratingStars}★ consultation rating!`, 'success');
                  setRatingTarget(null);
                }}
                className="flex-1 rounded-xl bg-cyan-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-300"
              >
                Submit Rating
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        variant="obsidian"
        title="Cancel Appointment?"
        message="This releases your queue token and frees your time slot for other waiting patients."
        confirmLabel="Yes, Cancel"
        destructive
        onConfirm={async () => {
          if (!cancelTarget) return;
          try {
            await apiClient.cancelAppointment(cancelTarget.id, 'patient');
            setCancelTarget(null);
            await onRefresh();
            showToast('Appointment cancelled and slot released.', 'info');
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Unable to cancel', 'error');
          }
        }}
        onCancel={() => setCancelTarget(null)}
      />

      <ConfirmModal
        open={clearAllConfirm}
        variant="obsidian"
        title="Clear cancelled visits?"
        message="All cancelled entries will be permanently removed from your visit history."
        confirmLabel="Clear All"
        destructive
        onConfirm={async () => {
          setClearAllConfirm(false);
          const res = await apiClient.clearCancelledAppointments();
          await onRefresh();
          showToast(`Removed ${res.deleted_count} cancelled visit(s)`, 'info');
        }}
        onCancel={() => setClearAllConfirm(false)}
      />
    </div>
  );
};
