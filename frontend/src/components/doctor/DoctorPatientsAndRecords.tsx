import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarPlus,
  Eye,
  FileText,
  Pill,
  Plus,
  Printer,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import {
  DoctorPatient,
  DoctorPatientsResponse,
  HOSPITAL_DEPARTMENTS,
  MedicalRecord,
  MedicalRecordsResponse,
} from '../../types/careflow';
import { todayIsoDate } from '../../utils/dateTime';
import { ObsidianDatePicker, ObsidianSelect } from '../common/ObsidianInputs';

export const DoctorPatientsTab: React.FC<{
  doctorId?: number;
  onStartConsultById: (apptId: number) => void;
}> = ({ doctorId, onStartConsultById }) => {
  const { showToast } = useToast();
  const [data, setData] = useState<DoctorPatientsResponse | null>(null);
  const [selected, setSelected] = useState<DoctorPatient | null>(null);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);

  const [addModal, setAddModal] = useState(false);
  const [followUpTarget, setFollowUpTarget] = useState<DoctorPatient | null>(null);
  const [historyTarget, setHistoryTarget] = useState<DoctorPatient | null>(null);

  const [walkName, setWalkName] = useState('');
  const [walkMobile, setWalkMobile] = useState('');
  const [walkAge, setWalkAge] = useState('');
  const [walkGender, setWalkGender] = useState('Male');
  const [walkReason, setWalkReason] = useState('');
  const [walkPriority, setWalkPriority] = useState('Normal');

  const [fuDate, setFuDate] = useState(todayIsoDate());
  const [fuTime, setFuTime] = useState('10:00 AM');
  const [fuReason, setFuReason] = useState('Follow-up consultation');

  const loadPatients = useCallback(async () => {
    try {
      const res = await apiClient.getDoctorPatients({
        doctor_id: doctorId,
        search: search || undefined,
        gender: genderFilter || undefined,
        age_group: ageGroup || undefined,
        department: deptFilter || undefined,
        page,
        page_size: 10,
      });
      setData(res);
      setSelected((prev) => {
        if (prev && res.patients.some((p) => p.id === prev.id)) {
          return res.patients.find((p) => p.id === prev.id) || res.patients[0] || null;
        }
        return res.patients[0] || null;
      });
    } catch {
      setData(null);
    }
  }, [doctorId, search, genderFilter, ageGroup, deptFilter, page]);

  useEffect(() => {
    const t = window.setTimeout(loadPatients, 200);
    return () => window.clearTimeout(t);
  }, [loadPatients]);

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkName.trim() || !walkMobile.trim()) {
      showToast('Patient name and mobile number are required.', 'error');
      return;
    }
    try {
      const res = await apiClient.generateWalkInToken({
        patient_name: walkName.trim(),
        patient_mobile: walkMobile.trim(),
        doctor_id: doctorId || 1,
        patient_gender: walkGender,
        patient_age: walkAge ? Number(walkAge) : undefined,
        priority: walkPriority,
        reason: walkReason.trim() || 'Walk-in OPD consultation',
        is_walk_in: true,
      });
      showToast(`Token #${res.queue_token} generated for ${walkName}!`, 'success');
      setAddModal(false);
      setWalkName('');
      setWalkMobile('');
      setWalkReason('');
      await loadPatients();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add patient.', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="space-y-5 xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-white">Patients Directory</h1>
            <p className="text-sm text-slate-400">
              Patient roster, walk-in tokens &amp; follow-ups.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110"
          >
            <UserPlus className="h-4 w-4" /> + Add New Patient
          </button>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total Patients', val: data?.summary.total_patients ?? 0, cls: 'text-white' },
            {
              label: "Today's Patients",
              val: data?.summary.today_patients ?? 0,
              cls: 'text-cyan-300',
            },
            { label: 'New Patients', val: data?.summary.new_patients ?? 0, cls: 'text-emerald-300' },
            {
              label: 'Follow-ups',
              val: data?.summary.follow_up_patients ?? 0,
              cls: 'text-violet-300',
            },
          ].map((k) => (
            <div key={k.label} className="glass-card rounded-3xl p-4">
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                {k.label}
              </div>
              <div className={`mt-1 font-mono text-2xl font-extrabold ${k.cls}`}>{k.val}</div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="glass-card rounded-3xl p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="dark-input flex items-center gap-1.5 rounded-xl px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search P-code, name, mobile..."
                className="w-44 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
              />
            </div>
            <ObsidianSelect
              value={genderFilter}
              ariaLabel="Filter patient gender"
              className="min-w-[130px]"
              triggerClassName="h-9 px-2.5 text-xs font-semibold"
              options={[
                { value: '', label: 'All Genders' },
                { value: 'Male', label: 'Male' },
                { value: 'Female', label: 'Female' },
              ]}
              onChange={setGenderFilter}
            />
            <ObsidianSelect
              value={ageGroup}
              ariaLabel="Filter patient age group"
              className="min-w-[140px]"
              triggerClassName="h-9 px-2.5 text-xs font-semibold"
              options={[
                { value: '', label: 'All Ages' },
                { value: 'child', label: 'Child (<18)' },
                { value: 'adult', label: 'Adult (18–59)' },
                { value: 'senior', label: 'Senior (60+)' },
              ]}
              onChange={setAgeGroup}
            />
            <ObsidianSelect
              value={deptFilter}
              ariaLabel="Filter patient department"
              className="min-w-[165px]"
              triggerClassName="h-9 px-2.5 text-xs font-semibold"
              searchable
              options={[
                { value: '', label: 'All Departments' },
                ...HOSPITAL_DEPARTMENTS.map((d) => ({ value: d, label: d })),
              ]}
              onChange={setDeptFilter}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                  <th className="py-3 pr-2">Code</th>
                  <th className="py-3 pr-2">Patient</th>
                  <th className="py-3 pr-2">Contact</th>
                  <th className="py-3 pr-2">Last Visit</th>
                  <th className="py-3 pr-2">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {(data?.patients || []).map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelected(p)}
                    className={`cursor-pointer transition ${
                      selected?.id === p.id ? 'bg-cyan-500/12' : 'hover:bg-slate-900/45'
                    }`}
                  >
                    <td className="py-3 pr-2 font-mono font-extrabold text-cyan-300">
                      {p.patient_code}
                    </td>
                    <td className="py-3 pr-2">
                      <div className="font-bold text-white">{p.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {p.age ?? '—'} yrs &bull; {p.gender || 'N/A'}
                      </div>
                    </td>
                    <td className="py-3 pr-2 text-slate-300">{p.mobile}</td>
                    <td className="py-3 pr-2 text-slate-300">{p.last_visit}</td>
                    <td className="py-3 pr-2">
                      <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(p)}
                          className="rounded-lg border border-slate-700/80 bg-[#050c1d]/80 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-cyan-400/45 hover:text-white"
                        >
                          History
                        </button>
                        <button
                          type="button"
                          onClick={() => setFollowUpTarget(p)}
                          className="rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                        >
                          Follow-up
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right Patient Inspector */}
      <div className="xl:col-span-4">
        {selected ? (
          <div className="glass-card space-y-4 rounded-3xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-xs font-extrabold text-cyan-300">
                  {selected.patient_code}
                </div>
                <h3 className="truncate text-lg font-extrabold text-white">{selected.name}</h3>
                <p className="truncate text-xs text-slate-400">
                  {selected.mobile} &bull; {selected.email}
                </p>
              </div>
              {selected.active_appointment_id && (
                <button
                  type="button"
                  onClick={() => onStartConsultById(selected.active_appointment_id!)}
                  className="shrink-0 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-2 text-xs font-extrabold text-slate-950"
                >
                  Consult
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-2xl border border-slate-800 bg-[#050c1d]/85 p-2.5">
                <div className="text-[10px] font-bold text-slate-400">BLOOD</div>
                <div className="mt-0.5 font-extrabold text-cyan-200">
                  {selected.blood_group || '—'}
                </div>
              </div>
              <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-2.5">
                <div className="text-[10px] font-bold text-rose-300">ALLERGIES</div>
                <div className="mt-0.5 truncate font-extrabold text-rose-200">
                  {selected.allergies || 'None'}
                </div>
              </div>
              <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-2.5">
                <div className="text-[10px] font-bold text-amber-300">CHRONIC</div>
                <div className="mt-0.5 truncate font-extrabold text-amber-200">
                  {selected.chronic_conditions || 'None'}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-extrabold text-white">Recent Visits</div>
              {selected.recent_visits.length === 0 ? (
                <p className="text-xs text-slate-400">No recorded visits yet.</p>
              ) : (
                <div className="space-y-2">
                  {selected.recent_visits.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-slate-800 bg-[#050c1d]/80 p-3 text-xs"
                    >
                      <div className="flex justify-between font-bold text-white">
                        <span>{v.diagnosis || v.reason}</span>
                        <span className="text-slate-400">{v.date}</span>
                      </div>
                      {v.prescription && (
                        <div className="mt-1 text-[11px] text-cyan-300">Rx: {v.prescription}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-400">
            Select a patient row to inspect clinical details.
          </div>
        )}
      </div>

      {/* Walk-in Add Modal */}
      {addModal && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal modal-pop w-full max-w-[440px] rounded-3xl p-6">
            <h3 className="text-base font-extrabold text-white">
              Add Walk-in Patient &amp; Token
            </h3>
            <form onSubmit={handleWalkInSubmit} className="mt-4 space-y-3">
              <input
                type="text"
                value={walkName}
                onChange={(e) => setWalkName(e.target.value)}
                placeholder="Patient Full Name *"
                className="dark-input w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  value={walkMobile}
                  onChange={(e) => setWalkMobile(e.target.value)}
                  placeholder="Mobile Number *"
                  className="dark-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                />
                <input
                  type="number"
                  value={walkAge}
                  onChange={(e) => setWalkAge(e.target.value)}
                  placeholder="Age"
                  className="dark-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <ObsidianSelect
                  value={walkGender}
                  ariaLabel="Walk-in patient gender"
                  triggerClassName="h-10 px-3.5 text-xs font-semibold"
                  options={['Male', 'Female', 'Other']}
                  onChange={setWalkGender}
                />
                <ObsidianSelect
                  value={walkPriority}
                  ariaLabel="Walk-in patient priority"
                  triggerClassName="h-10 px-3.5 text-xs font-semibold"
                  options={['Normal', 'High', 'Emergency']}
                  onChange={setWalkPriority}
                />
              </div>
              <input
                type="text"
                value={walkReason}
                onChange={(e) => setWalkReason(e.target.value)}
                placeholder="Reason / Chief complaint"
                className="dark-input w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2 text-xs font-extrabold text-slate-950"
                >
                  Generate Token
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Follow-up Modal */}
      {followUpTarget && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal modal-pop w-full max-w-[400px] rounded-3xl p-6">
            <h3 className="text-base font-extrabold text-white">
              Schedule Follow-up: {followUpTarget.name}
            </h3>
            <div className="mt-4 space-y-3">
              <ObsidianDatePicker
                min={todayIsoDate()}
                value={fuDate}
                onChange={setFuDate}
                ariaLabel="Follow-up Appointment Date"
                placeholder="Select follow-up date"
                triggerClassName="h-10 px-3.5 text-xs font-semibold"
              />
              <input
                type="text"
                value={fuTime}
                onChange={(e) => setFuTime(e.target.value)}
                placeholder="e.g. 10:00 AM"
                className="dark-input w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
              <input
                type="text"
                value={fuReason}
                onChange={(e) => setFuReason(e.target.value)}
                placeholder="Follow-up reason"
                className="dark-input w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFollowUpTarget(null)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await apiClient.addPatientFollowUp({
                        patient_id: followUpTarget.user_id || followUpTarget.id,
                        doctor_id: followUpTarget.doctor_id || doctorId || 1,
                        date: fuDate,
                        time: fuTime,
                        reason: fuReason,
                      });
                      showToast(`Follow-up booked! Token #${res.token}`, 'success');
                      setFollowUpTarget(null);
                      await loadPatients();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Follow-up failed', 'error');
                    }
                  }}
                  className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2 text-xs font-extrabold text-slate-950"
                >
                  Book Follow-up
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyTarget && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal modal-pop w-full max-w-[520px] rounded-3xl p-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">
                Medical History &mdash; {historyTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {(historyTarget.all_visits || []).length === 0 ? (
                <p className="text-xs text-slate-400">No visits recorded.</p>
              ) : (
                historyTarget.all_visits.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-slate-800 bg-[#050c1d]/85 p-3 text-xs"
                  >
                    <div className="flex justify-between font-bold text-white">
                      <span>{v.diagnosis || v.reason}</span>
                      <span className="text-slate-400">{v.date}</span>
                    </div>
                    {v.clinical_notes && <p className="mt-1 text-slate-300">{v.clinical_notes}</p>}
                    {v.prescription && (
                      <p className="mt-1 font-semibold text-cyan-300">Rx: {v.prescription}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const DoctorMedicalRecordsTab: React.FC<{ doctorId?: number }> = ({ doctorId }) => {
  const [data, setData] = useState<MedicalRecordsResponse | null>(null);
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [dept, setDept] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);
  const [subTab, setSubTab] = useState<'timeline' | 'rx' | 'labs' | 'docs'>('timeline');
  const [printPreview, setPrintPreview] = useState<MedicalRecord | null>(null);

  const loadRecords = useCallback(async () => {
    try {
      const res = await apiClient.getStaffMedicalRecords({
        doctor_id: doctorId,
        search: search || undefined,
        date_range: dateRange || undefined,
        department: dept || undefined,
        selected_patient_id: selectedRecord?.patient.id,
      });
      setData(res);
      if (!selectedRecord && res.records.length > 0) {
        setSelectedRecord(res.records[0]);
      }
    } catch {
      setData(null);
    }
  }, [doctorId, search, dateRange, dept, selectedRecord]);

  useEffect(() => {
    const t = window.setTimeout(loadRecords, 200);
    return () => window.clearTimeout(t);
  }, [loadRecords]);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="space-y-5 xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-white">Medical Records</h1>
            <p className="text-sm text-slate-400">
              Electronic clinical records, prescriptions, and investigations.
            </p>
          </div>
          <button
            type="button"
            onClick={loadRecords}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#050c1d]/80 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-cyan-400/45 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total Records', val: data?.summary.total_records ?? 0, cls: 'text-white' },
            { label: "Today's Records", val: data?.summary.today_records ?? 0, cls: 'text-cyan-300' },
            { label: 'Recent Visits', val: data?.summary.recent_visits ?? 0, cls: 'text-emerald-300' },
            {
              label: 'Follow-ups Due',
              val: data?.summary.follow_ups_due ?? 0,
              cls: 'text-amber-300',
            },
          ].map((k) => (
            <div key={k.label} className="glass-card rounded-3xl p-4">
              <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                {k.label}
              </div>
              <div className={`mt-1 font-mono text-2xl font-extrabold ${k.cls}`}>{k.val}</div>
            </div>
          ))}
        </div>

        <div className="glass-card rounded-3xl p-5">
          <div className="mb-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search MR-ID, P-code, patient..."
              className="dark-input rounded-xl px-3 py-1.5 text-xs"
            />
            <ObsidianSelect
              value={dateRange}
              ariaLabel="Filter records date range"
              className="min-w-[140px]"
              triggerClassName="h-9 px-2.5 text-xs font-semibold"
              options={[
                { value: '', label: 'All Dates' },
                { value: 'today', label: 'Today' },
                { value: '7', label: 'Last 7 Days' },
                { value: '30', label: 'Last 30 Days' },
              ]}
              onChange={setDateRange}
            />
            <ObsidianSelect
              value={dept}
              ariaLabel="Filter records department"
              className="min-w-[165px]"
              triggerClassName="h-9 px-2.5 text-xs font-semibold"
              searchable
              options={[
                { value: '', label: 'All Departments' },
                ...(data?.departments || HOSPITAL_DEPARTMENTS).map((d) => ({ value: d, label: d })),
              ]}
              onChange={setDept}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                  <th className="py-3 pr-2">Record ID</th>
                  <th className="py-3 pr-2">Patient</th>
                  <th className="py-3 pr-2">Diagnosis</th>
                  <th className="py-3 pr-2">Date</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {(data?.records || []).map((rec) => (
                  <tr
                    key={rec.id}
                    onClick={() => setSelectedRecord(rec)}
                    className={`cursor-pointer transition ${
                      selectedRecord?.id === rec.id ? 'bg-cyan-500/12' : 'hover:bg-slate-900/45'
                    }`}
                  >
                    <td className="py-3 pr-2 font-mono font-extrabold text-cyan-300">
                      {rec.record_id}
                    </td>
                    <td className="py-3 pr-2 font-bold text-white">{rec.patient.name}</td>
                    <td className="max-w-[180px] truncate py-3 pr-2 text-slate-300">
                      {rec.diagnosis || rec.reason_for_visit}
                    </td>
                    <td className="py-3 pr-2 text-slate-400">{rec.visit_date_formatted}</td>
                    <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setPrintPreview(rec)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#050c1d]/80 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-cyan-400/45 hover:text-white"
                      >
                        <Printer className="h-3 w-3" /> Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right Selected Record / Timeline Inspector */}
      <div className="xl:col-span-4">
        {selectedRecord ? (
          <div className="glass-card space-y-4 rounded-3xl p-5">
            <div>
              <div className="font-mono text-xs font-extrabold text-cyan-300">
                {selectedRecord.patient.patient_code} &bull; {selectedRecord.record_id}
              </div>
              <h3 className="text-lg font-extrabold text-white">
                {selectedRecord.patient.name}
              </h3>
              <p className="text-xs text-slate-400">
                {selectedRecord.doctor.name} &bull; {selectedRecord.doctor.department}
              </p>
            </div>

            <div className="flex gap-1 rounded-xl border border-slate-800 bg-[#050c1d]/85 p-1 text-[11px] font-bold">
              {(
                [
                  { k: 'timeline', l: 'Timeline' },
                  { k: 'rx', l: 'Rx' },
                  { k: 'labs', l: 'Labs' },
                  { k: 'docs', l: 'Docs' },
                ] as const
              ).map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setSubTab(t.k)}
                  className={`flex-1 rounded-lg py-1.5 transition ${
                    subTab === t.k
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-500 font-extrabold text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.l}
                </button>
              ))}
            </div>

            {subTab === 'timeline' && (
              <div className="space-y-2">
                {(data?.patient_timeline || []).map((t) => (
                  <div
                    key={t.record_id}
                    className="rounded-2xl border border-slate-800 bg-[#050c1d]/80 p-3 text-xs"
                  >
                    <div className="flex justify-between font-bold text-white">
                      <span>{t.diagnosis || t.visit_type}</span>
                      <span className="text-slate-400">{t.date}</span>
                    </div>
                    {t.clinical_notes && (
                      <p className="mt-1 text-slate-300">{t.clinical_notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {subTab === 'rx' && (
              <div className="space-y-2">
                {(selectedRecord.prescription_items || []).length > 0 ? (
                  selectedRecord.prescription_items.map((rx, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-3 text-xs"
                    >
                      <div className="flex items-center gap-1.5 font-extrabold text-cyan-200">
                        <Pill className="h-3.5 w-3.5" /> {rx.name} ({rx.dosage})
                      </div>
                      <div className="mt-0.5 text-slate-300">
                        {rx.frequency} &bull; {rx.duration}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">
                    {selectedRecord.prescription || 'No prescription attached.'}
                  </p>
                )}
              </div>
            )}

            {subTab === 'labs' && (
              <div className="space-y-2">
                {(selectedRecord.investigation_items || []).length > 0 ? (
                  selectedRecord.investigation_items.map((lab, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-800 bg-[#050c1d]/80 p-3 text-xs"
                    >
                      <div className="font-bold text-white">{lab.test_name}</div>
                      <div className="text-slate-400">
                        {lab.status} &bull; {lab.test_date}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">
                    {selectedRecord.investigations || 'No investigations recorded.'}
                  </p>
                )}
              </div>
            )}

            {subTab === 'docs' && (
              <div className="py-6 text-center text-xs text-slate-400">
                <FileText className="mx-auto mb-2 h-8 w-8 text-slate-600" />
                No uploaded PDF documents attached to this record.
              </div>
            )}
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-8 text-center text-xs text-slate-400">
            Select a record row to inspect timeline &amp; prescriptions.
          </div>
        )}
      </div>

      {printPreview && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-modal modal-pop print-white-card w-full max-w-[500px] rounded-3xl p-6">
            <h3 className="text-base font-extrabold text-white">
              Printable Clinical Summary &mdash; {printPreview.record_id}
            </h3>
            <div className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-[#050c1d]/85 p-4 text-xs text-slate-300">
              <div>
                <strong className="text-white">Patient:</strong> {printPreview.patient.name} (
                {printPreview.patient.patient_code})
              </div>
              <div>
                <strong className="text-white">Doctor:</strong> {printPreview.doctor.name} (
                {printPreview.doctor.department})
              </div>
              <div>
                <strong className="text-white">Diagnosis:</strong> {printPreview.diagnosis}
              </div>
              <div>
                <strong className="text-white">Prescription:</strong>{' '}
                {printPreview.prescription || '—'}
              </div>
              <div>
                <strong className="text-white">Advice:</strong>{' '}
                {printPreview.treatment_advice || '—'}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPrintPreview(null)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2 text-xs font-extrabold text-slate-950"
              >
                Print Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
