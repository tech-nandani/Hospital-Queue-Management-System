import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Appointment } from '../../types/careflow';
import { useToast } from '../../context/ToastContext';
import { formatReadableDate, to12HourSlot } from '../../utils/dateTime';
import { CareFlowQrCode, KineticDiagArrow, derivePatientCode } from '../../utils/patientVisuals';

interface PatientQrPassModalProps {
  appointment: Appointment | null;
  onClose: () => void;
}

export const PatientQrPassModal: React.FC<PatientQrPassModalProps> = ({
  appointment,
  onClose,
}) => {
  const { showToast } = useToast();

  useEffect(() => {
    if (!appointment) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [appointment, onClose]);

  if (!appointment) return null;

  const displayDate = formatReadableDate(appointment.appointment_date);
  const timeSlot = to12HourSlot(appointment.appointment_time);
  const doctorName = appointment.doctor_details?.name || 'Assigned Doctor';
  const patientName = appointment.patient_name || 'Verified Patient';
  const patientId = derivePatientCode(appointment.patient_email);
  const seed = `CAREFLOW OPD | Token #${appointment.queue_token} | ${patientName} (${patientId}) | ${appointment.department} | ${doctorName} | ${appointment.appointment_date} ${timeSlot}`;

  const handleCopyPass = () => {
    const text = `CareFlow Pass #${appointment.queue_token} | ${patientName} (${patientId}) | ${appointment.department} (${doctorName}) | ${displayDate} ${timeSlot}`;
    navigator.clipboard?.writeText(text).catch(() => undefined);
    showToast(`Copied QR Pass #${appointment.queue_token} details.`, 'success');
  };

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm dark:bg-black/75"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Digital OPD QR Boarding Pass"
    >
      <div className="glass-modal modal-pop w-full max-w-[360px] rounded-3xl p-6 text-center">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[10px] font-extrabold tracking-widest text-[#0F766E] uppercase dark:text-teal-300">
            OPD Boarding Pass
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-[#4E6478] transition hover:text-[#0F2438] dark:text-slate-400 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="font-mono text-3xl font-extrabold token-glow">
          #{appointment.queue_token}
        </div>
        <div className="mt-1 text-xs font-bold text-[#0F2438] dark:text-white">{patientName}</div>
        <div className="text-[11px] text-[#4E6478] dark:text-slate-400">
          {appointment.department} &bull; {doctorName}
        </div>

        <div className="my-5 flex justify-center">
          <CareFlowQrCode
            seed={seed}
            size={148}
            ariaLabel={`QR Code for token ${appointment.queue_token}`}
          />
        </div>

        <div className="space-y-1 rounded-2xl border border-[#D8E2E9] bg-[#EEF3F6] p-3 text-xs text-[#334E68] dark:border-slate-800 dark:bg-[#0D1621]/90 dark:text-slate-300">
          <div>
            <strong className="text-[#0F2438] dark:text-white">Slot:</strong> {displayDate} &bull;{' '}
            {timeSlot}
          </div>
          <div>
            <strong className="text-[#0F2438] dark:text-white">Priority:</strong>{' '}
            {appointment.priority} &bull; Est. Wait ~{appointment.estimated_wait_minutes}m
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyPass}
          className="cta-primary group mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold text-white transition"
        >
          <span>Copy Digital Pass</span>
          <KineticDiagArrow className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
