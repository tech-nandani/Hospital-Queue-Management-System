import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FlaskConical,
  Pill,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { todayIsoDate } from '../../utils/dateTime';
import {
  Appointment,
  ConsultationContext,
  PrescriptionItemInput,
} from '../../types/careflow';
import { AiFormattedResponse, formatTriageSourceBadge } from '../common/AiFormattedResponse';
import { ObsidianDatePicker, ObsidianSelect } from '../common/ObsidianInputs';

interface DoctorConsultationTabProps {
  queue: Appointment[];
  selectedAppointment: Appointment | null;
  onSelectAppointment: (appt: Appointment | null) => void;
  onCompleted: () => Promise<void>;
}

const CLINICAL_TEMPLATES = [
  'Patient alert, oriented, vitals stable; systemic exam unremarkable.',
  'Mild pharyngeal erythema noted without cervical lymphadenopathy.',
  'Abdomen soft, non-tender; bowel sounds normal.',
  'Localized tenderness on palpation; full range of motion preserved.',
];

const COMMON_RX_PRESETS: PrescriptionItemInput[] = [
  {
    name: 'Paracetamol 650mg',
    dosage: '1 tablet',
    frequency: 'SOS / TDS after food',
    duration: '3 days',
    instructions: 'For fever or body ache',
  },
  {
    name: 'Pantoprazole 40mg',
    dosage: '1 tablet',
    frequency: 'OD before breakfast',
    duration: '7 days',
    instructions: 'Empty stomach',
  },
  {
    name: 'Cetirizine 10mg',
    dosage: '1 tablet',
    frequency: 'HS (Bedtime)',
    duration: '5 days',
    instructions: 'For allergic itching or rhinitis',
  },
];

const NEXT_STEPS_OPTIONS = [
  'Continue prescribed medication and rest',
  'Upload pending blood / imaging reports',
  'Return immediately if red-flag symptoms occur',
  'Follow-up review consultation scheduled',
];

export const DoctorConsultationTab: React.FC<DoctorConsultationTabProps> = ({
  queue,
  selectedAppointment,
  onSelectAppointment,
  onCompleted,
}) => {
  const { showToast } = useToast();
  const { isDark } = useTheme();
  const aiMode = isDark ? 'obsidian' : 'light';
  const [contextData, setContextData] = useState<ConsultationContext | null>(null);
  const [saving, setSaving] = useState(false);

  // Clinical form state
  const [symptoms, setSymptoms] = useState('');
  const [newSymptom, setNewSymptom] = useState('');
  const [duration, setDuration] = useState('');
  const [severity, setSeverity] = useState('Moderate');
  const [notes, setNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [additionalDx, setAdditionalDx] = useState<string[]>([]);
  const [newDx, setNewDx] = useState('');

  const [rxItems, setRxItems] = useState<PrescriptionItemInput[]>([]);
  const [advice, setAdvice] = useState('');
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [customTest, setCustomTest] = useState('');
  const [nextSteps, setNextSteps] = useState<string[]>([]);

  const [bp, setBp] = useState('');
  const [pulse, setPulse] = useState('');
  const [temp, setTemp] = useState('');
  const [spo2, setSpo2] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');

  const [scheduleFollowUp, setScheduleFollowUp] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('10:00 AM');
  const [followUpNotes, setFollowUpNotes] = useState('');

  const [aiReply, setAiReply] = useState('');
  const [aiMeta, setAiMeta] = useState<{
    bulletPoints?: string[];
    followUps?: string[];
    triageSource?: string;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const activeAppt = selectedAppointment || queue.find((a) => a.status !== 'completed') || queue[0] || null;

  useEffect(() => {
    if (!activeAppt) return;
    apiClient
      .getConsultationContext(activeAppt.id)
      .then((ctx) => {
        setContextData(ctx);
        const a = ctx.appointment;
        setSymptoms(a.symptoms || a.reason || '');
        setDuration(a.symptom_duration || '');
        setSeverity(a.symptom_severity || 'Moderate');
        setNotes(a.clinical_notes || '');
        setDiagnosis(a.diagnosis || '');
        setAdditionalDx(a.additional_diagnosis ? a.additional_diagnosis.split(',').map((s) => s.trim()).filter(Boolean) : []);
        setAdvice(a.treatment_advice || '');
        setSelectedTests(a.investigations ? a.investigations.split(',').map((s) => s.trim()).filter(Boolean) : []);
        setNextSteps(a.next_steps ? a.next_steps.split(';').map((s) => s.trim()).filter(Boolean) : []);
        setBp(a.vital_bp || '');
        setPulse(a.vital_pulse || '');
        setTemp(a.vital_temp || '');
        setSpo2(a.vital_spo2 || '');
        setWeight(a.vital_weight || '');
        setHeight(a.vital_height || '');
        setFollowUpDate(a.follow_up_date || '');
        setFollowUpTime(a.follow_up_time || '10:00 AM');
        setFollowUpNotes(a.follow_up_notes || '');
        if (a.prescription_items) {
          try {
            const parsed = JSON.parse(a.prescription_items);
            if (Array.isArray(parsed)) setRxItems(parsed);
          } catch {
            setRxItems([]);
          }
        } else {
          setRxItems([]);
        }
      })
      .catch(() => {
        setContextData(null);
      });
  }, [activeAppt?.id]);

  const buildPayload = () => ({
    diagnosis,
    additional_diagnosis: additionalDx.join(', '),
    symptoms,
    symptom_duration: duration,
    symptom_severity: severity,
    vital_bp: bp,
    vital_pulse: pulse,
    vital_temp: temp,
    vital_spo2: spo2,
    vital_weight: weight,
    vital_height: height,
    clinical_notes: notes,
    prescription: rxItems
      .filter((r) => r.name.trim())
      .map((r) => `${r.name} (${r.dosage}, ${r.frequency}, ${r.duration})`)
      .join('; '),
    prescription_items: JSON.stringify(rxItems.filter((r) => r.name.trim())),
    treatment_advice: advice,
    investigations: selectedTests.join(', '),
    next_steps: nextSteps.join('; '),
    follow_up_date: followUpDate || null,
    follow_up_time: followUpTime,
    follow_up_notes: followUpNotes,
    schedule_followup_appointment: scheduleFollowUp,
  });

  const handleSaveDraft = async () => {
    if (!activeAppt) return;
    setSaving(true);
    try {
      await apiClient.saveConsultationDraft(activeAppt.id, buildPayload());
      showToast('Consultation draft saved.', 'success');
      await onCompleted();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save draft failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async () => {
    if (!activeAppt) return;
    setSaving(true);
    try {
      await apiClient.completeConsultation(activeAppt.id, buildPayload());
      showToast(`Consultation completed for ${activeAppt.patient_name}!`, 'success');
      await onCompleted();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to complete consultation.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const askClinicalAi = async (prompt: string) => {
    if (!activeAppt) return;
    setAiLoading(true);
    try {
      const res = await apiClient.chatWithAI({
        message: prompt,
        patient_id: activeAppt.patient,
        doctor_id: activeAppt.doctor,
      });
      setAiReply(res.text || res.reply);
      setAiMeta({
        bulletPoints: res.bullet_points || [],
        followUps: res.suggested_follow_ups || [],
        triageSource: res.triage_source,
      });
    } catch {
      setAiReply('Unable to fetch clinical summary right now.');
      setAiMeta(null);
    } finally {
      setAiLoading(false);
    }
  };

  if (!activeAppt) {
    return (
      <div className="glass-card rounded-3xl p-12 text-center text-sm text-[#4E6478] dark:text-slate-400">
        No appointments available for consultation. Select a patient from Today&apos;s Queue.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Patient Selector Header */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-1 font-mono text-xs font-extrabold text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200">
              Token #{activeAppt.queue_token}
            </span>
            <span className="rounded-lg border border-[#CBD8E1] bg-[#EEF3F6] px-2.5 py-1 font-mono text-xs font-bold text-[#334E68] dark:border-slate-700 dark:bg-[#0D1621]/85 dark:text-slate-200">
              {contextData?.patient.patient_code || `P-${1000 + activeAppt.patient}`}
            </span>
            <span className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200">
              {activeAppt.priority}
            </span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-[#0F2438] dark:text-white">
            {activeAppt.patient_name}
          </h2>
          <p className="text-xs text-[#4E6478] dark:text-slate-400">
            {activeAppt.patient_age ?? '—'} yrs &bull; {activeAppt.patient_gender || 'N/A'} &bull;{' '}
            {activeAppt.patient_mobile}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ObsidianSelect
            value={String(activeAppt.id)}
            ariaLabel="Select consultation patient"
            className="min-w-[230px]"
            triggerClassName="h-9 px-3 text-xs font-bold"
            options={queue.map((q) => ({
              value: String(q.id),
              label: `#${q.queue_token} ${q.patient_name}`,
              sublabel: q.status.replace('_', ' '),
            }))}
            onChange={(val) => {
              const found = queue.find((q) => q.id === Number(val)) || null;
              onSelectAppointment(found);
            }}
          />
        </div>
      </div>

      {/* 3-Column Consultation Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Alerts & History */}
        <div className="space-y-4 xl:col-span-3">
          <div className="glass-card rounded-3xl border border-rose-200 bg-rose-50/75 p-4 dark:border-rose-500/35 dark:bg-rose-500/10">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-rose-800 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-300" /> Important Alerts
            </div>
            {(contextData?.alerts || []).length === 0 ? (
              <p className="text-xs text-rose-900/75 dark:text-rose-200/80">
                No allergies or chronic alerts noted.
              </p>
            ) : (
              <ul className="space-y-1 text-xs font-semibold text-rose-900 dark:text-rose-100">
                {contextData!.alerts.map((al, i) => (
                  <li key={i}>&bull; {al}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="glass-card rounded-3xl p-4">
            <h3 className="mb-2 text-xs font-extrabold tracking-wider text-[#4E6478] uppercase dark:text-slate-300">
              Patient History
            </h3>
            {(contextData?.history || []).length === 0 ? (
              <p className="text-xs text-[#4E6478] dark:text-slate-400">No prior completed visits.</p>
            ) : (
              <div className="space-y-2">
                {contextData!.history.slice(0, 4).map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-[#D8E2E9] bg-[#F7FAFC] p-2.5 text-xs dark:border-slate-800 dark:bg-[#0D1621]/80"
                  >
                    <div className="font-bold text-[#0F2438] dark:text-white">
                      {h.diagnosis || h.visit_type}
                    </div>
                    <div className="text-[11px] text-[#4E6478] dark:text-slate-400">
                      {h.date} &bull; {h.doctor}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card rounded-3xl p-4">
            <h3 className="mb-2 text-xs font-extrabold tracking-wider text-[#4E6478] uppercase dark:text-slate-300">
              Current Medications
            </h3>
            {(contextData?.current_medications || []).length === 0 ? (
              <p className="text-xs text-[#4E6478] dark:text-slate-400">None recorded.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {contextData!.current_medications.map((m, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-1.5 font-semibold text-[#0F766E] dark:border-teal-400/25 dark:bg-teal-500/10 dark:text-teal-200"
                  >
                    {m.name} &mdash; {m.dosage} ({m.frequency})
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center: Notes, Diagnosis, Rx, Follow-up */}
        <div className="space-y-4 xl:col-span-6">
          {/* Chief Complaint */}
          <div className="glass-card rounded-3xl p-5">
            <h3 className="mb-3 text-sm font-extrabold text-[#0F2438] dark:text-white">
              Chief Complaint &amp; Symptoms
            </h3>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Primary symptoms..."
                className="dark-input min-w-[160px] flex-1 rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newSymptom}
                onChange={(e) => setNewSymptom(e.target.value)}
                placeholder="+ Add symptom"
                className="dark-input w-32 rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSymptom.trim()) return;
                  setSymptoms((prev) =>
                    prev ? `${prev}, ${newSymptom.trim()}` : newSymptom.trim(),
                  );
                  setNewSymptom('');
                }}
                className="rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 px-3 py-2 text-xs font-bold text-[#0F766E] transition hover:bg-[#0F766E]/18 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
              >
                Add
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Duration (e.g. 3 days)"
                className="dark-input rounded-xl px-3 py-2 text-xs"
              />
              <ObsidianSelect
                value={severity}
                ariaLabel="Symptom severity"
                triggerClassName="h-9 px-3 text-xs font-semibold"
                options={['Mild', 'Moderate', 'Severe']}
                onChange={setSeverity}
              />
            </div>
          </div>

          {/* Clinical Notes */}
          <div className="glass-card rounded-3xl p-5">
            <h3 className="mb-2 text-sm font-extrabold text-[#0F2438] dark:text-white">
              Clinical Examination Notes
            </h3>
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {CLINICAL_TEMPLATES.map((tpl, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setNotes((prev) => (prev ? `${prev}\n${tpl}` : tpl))}
                  className="rounded-lg border border-[#CBD8E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F766E] dark:border-slate-700/80 dark:bg-[#0D1621]/80 dark:text-slate-300 dark:hover:border-teal-400/45 dark:hover:text-teal-200"
                >
                  + Template {i + 1}
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter examination findings & clinical summary..."
              className="dark-input w-full rounded-xl p-3 text-xs"
            />
          </div>

          {/* Diagnosis */}
          <div className="glass-card rounded-3xl p-5">
            <h3 className="mb-3 text-sm font-extrabold text-[#0F2438] dark:text-white">
              Diagnosis
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                list="common-diagnoses"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Primary Diagnosis..."
                className="dark-input rounded-xl px-3 py-2 text-xs"
              />
              <datalist id="common-diagnoses">
                {(contextData?.common_diagnoses || []).map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDx}
                  onChange={(e) => setNewDx(e.target.value)}
                  placeholder="Secondary diagnosis..."
                  className="dark-input flex-1 rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newDx.trim()) return;
                    setAdditionalDx((prev) => [...prev, newDx.trim()]);
                    setNewDx('');
                  }}
                  className="rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] px-3 py-2 text-xs font-bold text-[#334E68] hover:border-[#0F766E]/45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400/40"
                >
                  + Add
                </button>
              </div>
            </div>
            {additionalDx.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {additionalDx.map((dx, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-1 text-[11px] font-bold text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200"
                  >
                    {dx}
                    <button
                      type="button"
                      onClick={() => setAdditionalDx((prev) => prev.filter((_, idx) => idx !== i))}
                      className="text-[#0F766E] hover:text-[#0F2438] dark:text-teal-100 dark:hover:text-white"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Prescription Builder */}
          <div className="glass-card rounded-3xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F2438] dark:text-white">
                <Pill className="h-4 w-4 text-[#0F766E] dark:text-teal-300" /> Prescription Items
              </h3>
              <button
                type="button"
                onClick={() =>
                  setRxItems((prev) => [
                    ...prev,
                    {
                      name: '',
                      dosage: '1 tab',
                      frequency: 'BD',
                      duration: '5 days',
                      instructions: '',
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#0F766E]/30 bg-[#0F766E]/10 px-2.5 py-1 text-xs font-bold text-[#0F766E] hover:bg-[#0F766E]/18 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
              >
                <Plus className="h-3.5 w-3.5" /> Add Medicine
              </button>
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {COMMON_RX_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setRxItems((prev) => [...prev, { ...preset }])}
                  className="rounded-full border border-[#CBD8E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334E68] transition hover:border-[#0F766E]/45 hover:text-[#0F766E] dark:border-slate-700/80 dark:bg-[#0D1621]/80 dark:text-slate-300 dark:hover:border-teal-400/45 dark:hover:text-teal-200"
                >
                  + {preset.name}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {rxItems.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-1.5 rounded-2xl border border-[#D8E2E9] bg-[#F7FAFC] p-2 dark:border-slate-800 dark:bg-[#0D1621]/80"
                >
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)),
                      )
                    }
                    placeholder="Medicine"
                    className="dark-input col-span-4 rounded-lg px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={item.dosage}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, dosage: e.target.value } : r)),
                      )
                    }
                    placeholder="Dosage"
                    className="dark-input col-span-2 rounded-lg px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={item.frequency}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, frequency: e.target.value } : r)),
                      )
                    }
                    placeholder="Freq"
                    className="dark-input col-span-2 rounded-lg px-2 py-1 text-xs"
                  />
                  <input
                    type="text"
                    value={item.duration}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, duration: e.target.value } : r)),
                      )
                    }
                    placeholder="Days"
                    className="dark-input col-span-3 rounded-lg px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setRxItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex items-center justify-center text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Follow-up Scheduler */}
          <div className="glass-card rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#0F2438] dark:text-white">
                Schedule Follow-up?
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#334E68] dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={scheduleFollowUp}
                  onChange={(e) => setScheduleFollowUp(e.target.checked)}
                  className="h-4 w-4 accent-[#0F766E] dark:accent-teal-400"
                />
                <span>Book Follow-up Appointment</span>
              </label>
            </div>
            {scheduleFollowUp && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <ObsidianDatePicker
                  value={followUpDate}
                  min={todayIsoDate()}
                  onChange={setFollowUpDate}
                  ariaLabel="Follow-up Date"
                  allowClear
                  placeholder="Follow-up date"
                  triggerClassName="h-9 px-3 text-xs font-semibold"
                />
                <input
                  type="text"
                  value={followUpTime}
                  onChange={(e) => setFollowUpTime(e.target.value)}
                  placeholder="10:00 AM"
                  className="dark-input rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={followUpNotes}
                  onChange={(e) => setFollowUpNotes(e.target.value)}
                  placeholder="Follow-up instructions"
                  className="dark-input rounded-xl px-3 py-2 text-xs"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Vitals, Labs, Advice, Clinical AI */}
        <div className="space-y-4 xl:col-span-3">
          <div className="glass-card rounded-3xl p-4">
            <h3 className="mb-3 text-xs font-extrabold tracking-wider text-[#4E6478] uppercase dark:text-slate-300">
              Vital Signs
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={bp}
                onChange={(e) => setBp(e.target.value)}
                placeholder="BP (120/80)"
                className="dark-input rounded-lg px-2.5 py-1.5 text-xs"
              />
              <input
                value={pulse}
                onChange={(e) => setPulse(e.target.value)}
                placeholder="Pulse (72)"
                className="dark-input rounded-lg px-2.5 py-1.5 text-xs"
              />
              <input
                value={temp}
                onChange={(e) => setTemp(e.target.value)}
                placeholder="Temp (98.6°F)"
                className="dark-input rounded-lg px-2.5 py-1.5 text-xs"
              />
              <input
                value={spo2}
                onChange={(e) => setSpo2(e.target.value)}
                placeholder="SpO2 (98%)"
                className="dark-input rounded-lg px-2.5 py-1.5 text-xs"
              />
              <input
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="Weight (kg)"
                className="dark-input rounded-lg px-2.5 py-1.5 text-xs"
              />
              <input
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder="Height (cm)"
                className="dark-input rounded-lg px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="glass-card rounded-3xl p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#4E6478] uppercase dark:text-slate-300">
              <FlaskConical className="h-3.5 w-3.5 text-[#0F766E] dark:text-teal-300" /> Lab Investigations
            </h3>
            <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1 text-xs text-[#334E68] dark:text-slate-200">
              {(
                contextData?.available_tests || [
                  'CBC',
                  'Blood Glucose',
                  'Lipid Profile',
                  'ECG',
                  'X-Ray Chest',
                ]
              ).map((test) => (
                <label key={test} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedTests.includes(test)}
                    onChange={(e) =>
                      setSelectedTests((prev) =>
                        e.target.checked ? [...prev, test] : prev.filter((t) => t !== test),
                      )
                    }
                    className="h-3.5 w-3.5 accent-[#0F766E] dark:accent-teal-400"
                  />
                  <span>{test}</span>
                </label>
              ))}
            </div>
            <div className="mt-2.5 flex gap-1.5">
              <input
                type="text"
                value={customTest}
                onChange={(e) => setCustomTest(e.target.value)}
                placeholder="Custom test..."
                className="dark-input flex-1 rounded-lg px-2.5 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!customTest.trim()) return;
                  setSelectedTests((prev) => [...prev, customTest.trim()]);
                  setCustomTest('');
                }}
                className="rounded-lg border border-[#CBD8E1] bg-[#EEF3F6] px-2.5 text-xs font-bold text-[#334E68] hover:border-[#0F766E]/45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-400/40"
              >
                +
              </button>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-4">
            <h3 className="mb-2 text-xs font-extrabold tracking-wider text-[#4E6478] uppercase dark:text-slate-300">
              Advice &amp; Next Steps
            </h3>
            <textarea
              rows={2}
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              placeholder="Patient care instructions..."
              className="dark-input w-full rounded-xl p-2.5 text-xs"
            />
            <div className="mt-2.5 space-y-1.5 text-[11px] text-[#334E68] dark:text-slate-300">
              {NEXT_STEPS_OPTIONS.map((opt) => (
                <label key={opt} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={nextSteps.includes(opt)}
                    onChange={(e) =>
                      setNextSteps((prev) =>
                        e.target.checked ? [...prev, opt] : prev.filter((s) => s !== opt),
                      )
                    }
                    className="mt-0.5 h-3.5 w-3.5 accent-[#0F766E] dark:accent-teal-400"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Clinical AI Card */}
          <div className="ai-promo rounded-3xl p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[#0F2438] dark:text-teal-200">
              <Bot className="h-4 w-4 text-[#0F766E] dark:text-teal-300" /> Clinical AI Assistant
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Summarize patient history',
                'Suggest differential diagnosis',
                'Draft patient advice',
              ].map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={aiLoading}
                  onClick={() => askClinicalAi(p)}
                  className="rounded-lg border border-[#CBD8E1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F766E] transition hover:border-[#0F766E]/45 dark:border-teal-400/35 dark:bg-[#0D1621]/80 dark:text-teal-100 dark:hover:border-teal-400/60"
                >
                  <Sparkles className="mr-1 inline h-3 w-3 text-[#0F766E] dark:text-teal-300" />
                  {p}
                </button>
              ))}
            </div>
            {aiLoading && (
              <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#0F766E]/25 bg-white px-3 py-2 text-[11px] font-bold text-[#0F766E] dark:border-teal-400/30 dark:bg-[#0D1621]/85 dark:text-teal-200">
                <span>Generating structured summary</span>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#0F766E] dark:bg-teal-400" />
              </div>
            )}
            {aiReply && !aiLoading && (
              <div className="mt-2.5 space-y-2.5 rounded-2xl border border-[#D8E2E9] bg-white p-3 dark:border-slate-800 dark:bg-[#0D1621]/90">
                <AiFormattedResponse
                  text={aiReply}
                  bulletPoints={aiMeta?.bulletPoints}
                  guidanceTitle={
                    formatTriageSourceBadge(aiMeta?.triageSource) || 'Clinical Action Summary'
                  }
                  variant={aiMode}
                  compact
                />
                {aiMeta?.followUps && aiMeta.followUps.length > 0 && (
                  <div className="flex flex-wrap gap-1 border-t border-[#D8E2E9] pt-2 dark:border-slate-800/80">
                    {aiMeta.followUps.slice(0, 3).map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => askClinicalAi(chip)}
                        className="rounded-full border border-[#CBD8E1] bg-[#EEF3F6] px-2 py-0.5 text-[10px] font-semibold text-[#0F766E] transition hover:border-[#0F766E]/45 dark:border-slate-700/75 dark:bg-slate-900/80 dark:text-teal-200 dark:hover:border-teal-400/50 dark:hover:bg-slate-800"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="glass-modal sticky bottom-3 z-20 flex flex-wrap items-center justify-end gap-3 rounded-2xl px-5 py-3">
        <button
          type="button"
          onClick={() => onSelectAppointment(null)}
          className="rounded-xl border border-[#CBD8E1] bg-[#EEF3F6] px-4 py-2 text-xs font-bold text-[#334E68] hover:text-[#0F2438] dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:text-white"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveDraft}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 px-4 py-2 text-xs font-bold text-[#0F766E] hover:bg-[#0F766E]/18 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
        >
          <Save className="h-3.5 w-3.5" /> Save Draft
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleComplete}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
        >
          <CheckCircle2 className="h-4 w-4" /> Complete Consultation
        </button>
      </div>
    </div>
  );
};
