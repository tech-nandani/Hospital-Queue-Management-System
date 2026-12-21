import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CalendarClock,
  FileText,
  Search,
  Stethoscope,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { GlobalSearchResponse } from '../../types/careflow';
import { KineticDiagArrow } from '../../utils/patientVisuals';

interface PatientGlobalSearchBarProps {
  onSelectDoctor: (doctorId: number, departmentId: number | null, departmentName: string) => void;
  onSelectDepartment: (departmentId: number, departmentName: string) => void;
  onOpenVisits: () => void;
  onOpenRecords: () => void;
  variant?: 'light' | 'obsidian';
}

export const PatientGlobalSearchBar: React.FC<PatientGlobalSearchBarProps> = ({
  onSelectDoctor,
  onSelectDepartment,
  onOpenVisits,
  onOpenRecords,
  variant = 'light',
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isObsidian = variant === 'obsidian';

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        if (query.trim()) setOpen(true);
      } else if (event.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [query]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      setLoading(false);
      setOpen(false);
      return;
    }

    setOpen(true);
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.globalSearch(trimmed);
        setResults(res);
        setOpen(true);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  const totalMatches = results
    ? results.doctors.length +
      results.departments.length +
      results.appointments.length +
      results.medical_records.length
    : 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-[440px]">
      <div
        className={`flex items-center gap-2 transition ${
          isObsidian
            ? 'dark-input h-[42px] rounded-full px-3.5'
            : 'h-10 rounded-xl border border-slate-200 bg-slate-50 px-3.5 focus-within:border-[#2563EB] focus-within:bg-white'
        }`}
      >
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!e.target.value.trim()) setOpen(false);
          }}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          placeholder="Search doctors, departments, visits, records..."
          aria-label="Global Patient Search"
          className={`w-full min-w-0 bg-transparent text-xs outline-none sm:text-sm ${
            isObsidian
              ? 'text-[#0F2438] placeholder:text-[#647B8F] dark:text-slate-100 dark:placeholder:text-slate-500'
              : 'text-[#0F172A] placeholder:text-slate-400'
          }`}
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults(null);
              setOpen(false);
            }}
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition ${
              isObsidian
                ? 'text-[#647B8F] hover:bg-[#E2EAF0] hover:text-[#0F2438] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                : 'text-slate-400 hover:bg-slate-200/70 hover:text-slate-600'
            }`}
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          isObsidian && (
            <kbd className="hidden shrink-0 items-center rounded-md border border-[#CBD8E1] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#4E6478] sm:inline-flex dark:border-slate-700/60 dark:bg-slate-800/80 dark:text-slate-400">
              ⌘K
            </kbd>
          )
        )}
      </div>

      {open && query.trim() && (
        <div
          data-testid="patient-global-search-dropdown"
          className={`absolute left-0 right-0 top-[48px] z-[140] max-h-[420px] overflow-y-auto rounded-2xl p-3 ${
            isObsidian
              ? 'glass-popover text-[#0F2438] dark:text-slate-100'
              : 'border border-slate-200 bg-white shadow-2xl'
          }`}
        >
          {loading ? (
            <div className="px-4 py-5 text-center text-xs font-medium text-[#4E6478] dark:text-slate-400">
              Searching CareFlow records...
            </div>
          ) : !results || totalMatches === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-[#4E6478] dark:text-slate-400">
              No matches found for &ldquo;{query.trim()}&rdquo;
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {results.doctors.length > 0 && (
                <div>
                  <div
                    className={`px-2 pb-1 text-[10px] font-extrabold tracking-wider uppercase ${
                      isObsidian ? 'text-[#0F766E] dark:text-teal-300' : 'text-slate-400'
                    }`}
                  >
                    Doctors &amp; Specialists
                  </div>
                  <div className="space-y-0.5">
                    {results.doctors.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onSelectDoctor(d.id, d.department_id, d.department_name);
                        }}
                        className={`group flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          isObsidian
                            ? 'hover:bg-[#EEF3F6] dark:hover:bg-slate-800/80'
                            : 'hover:bg-[#0F766E]/8'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              isObsidian
                                ? 'bg-[#0F766E]/10 text-[#0F766E] dark:bg-teal-500/15 dark:text-teal-300'
                                : 'bg-[#0F766E]/10 text-[#0F766E]'
                            }`}
                          >
                            <Stethoscope className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div
                              className={`truncate font-bold ${
                                isObsidian ? 'text-[#0F2438] dark:text-white' : 'text-[#0F172A]'
                              }`}
                            >
                              {d.name}
                            </div>
                            <div
                              className={`truncate text-[11px] ${
                                isObsidian ? 'text-[#4E6478] dark:text-slate-400' : 'text-[#64748B]'
                              }`}
                            >
                              {d.department_name} &bull; {d.specialty}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-0.5 font-bold ${
                            isObsidian ? 'text-[#0F766E] dark:text-teal-300' : 'text-[#0F766E]'
                          }`}
                        >
                          <span>Book</span>
                          <KineticDiagArrow className="h-3 w-3" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.departments.length > 0 && (
                <div>
                  <div
                    className={`px-2 pb-1 text-[10px] font-extrabold tracking-wider uppercase ${
                      isObsidian ? 'text-[#0F2942] dark:text-sky-300' : 'text-slate-400'
                    }`}
                  >
                    Departments
                  </div>
                  <div className="space-y-0.5">
                    {results.departments.map((dept) => (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onSelectDepartment(dept.id, dept.name);
                        }}
                        className={`group flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          isObsidian
                            ? 'hover:bg-[#EEF3F6] dark:hover:bg-slate-800/80'
                            : 'hover:bg-[#0F2942]/8'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              isObsidian
                                ? 'bg-[#0F2942]/10 text-[#0F2942] dark:bg-sky-500/15 dark:text-sky-300'
                                : 'bg-[#0F2942]/10 text-[#0F2942]'
                            }`}
                          >
                            <Building2 className="h-3.5 w-3.5" />
                          </div>
                          <span
                            className={`truncate font-bold ${
                              isObsidian ? 'text-[#0F2438] dark:text-white' : 'text-[#0F172A]'
                            }`}
                          >
                            {dept.name}
                          </span>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-0.5 font-bold ${
                            isObsidian ? 'text-[#0F2942] dark:text-sky-300' : 'text-[#0F2942]'
                          }`}
                        >
                          <span>Select</span>
                          <KineticDiagArrow className="h-3 w-3" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.appointments.length > 0 && (
                <div>
                  <div
                    className={`px-2 pb-1 text-[10px] font-extrabold tracking-wider uppercase ${
                      isObsidian ? 'text-amber-700 dark:text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    My Appointments
                  </div>
                  <div className="space-y-0.5">
                    {results.appointments.map((appt) => (
                      <button
                        key={appt.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenVisits();
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          isObsidian ? 'hover:bg-[#EEF3F6] dark:hover:bg-slate-800/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              isObsidian
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                                : 'bg-amber-50 text-[#D97706]'
                            }`}
                          >
                            <CalendarClock className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div
                              className={`truncate font-bold ${
                                isObsidian ? 'text-[#0F2438] dark:text-white' : 'text-[#0F172A]'
                              }`}
                            >
                              Token #{appt.queue_token} &bull; {appt.doctor_name}
                            </div>
                            <div
                              className={`truncate text-[11px] ${
                                isObsidian ? 'text-[#4E6478] dark:text-slate-400' : 'text-[#64748B]'
                              }`}
                            >
                              {appt.department_name} &bull; {appt.appointment_date}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            isObsidian
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {appt.status.replace('_', ' ')}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.medical_records.length > 0 && (
                <div>
                  <div
                    className={`px-2 pb-1 text-[10px] font-extrabold tracking-wider uppercase ${
                      isObsidian ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    Medical Records
                  </div>
                  <div className="space-y-0.5">
                    {results.medical_records.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenRecords();
                        }}
                        className={`group flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          isObsidian
                            ? 'hover:bg-[#EEF3F6] dark:hover:bg-slate-800/80'
                            : 'hover:bg-emerald-50/60'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              isObsidian
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-emerald-50 text-[#059669]'
                            }`}
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div
                              className={`truncate font-bold ${
                                isObsidian ? 'text-[#0F2438] dark:text-white' : 'text-[#0F172A]'
                              }`}
                            >
                              {rec.diagnosis || rec.prescription || 'Consultation Record'}
                            </div>
                            <div
                              className={`truncate text-[11px] ${
                                isObsidian ? 'text-[#4E6478] dark:text-slate-400' : 'text-[#64748B]'
                              }`}
                            >
                              {rec.department_name} &bull; {rec.doctor_name} &bull; {rec.date}
                            </div>
                          </div>
                        </div>
                        <KineticDiagArrow
                          className={`h-3 w-3 shrink-0 ${
                            isObsidian ? 'text-emerald-700 dark:text-emerald-300' : 'text-[#059669]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
