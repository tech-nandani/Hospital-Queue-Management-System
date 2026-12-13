import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { CareFlowCrossLogo, KineticRightArrow } from './utils/patientVisuals';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { RoleSelectionPage } from './pages/auth/RoleSelectionPage';
import { PatientLoginPage } from './pages/auth/PatientLoginPage';
import { PatientRegisterPage } from './pages/auth/PatientRegisterPage';
import { StaffLoginPage } from './pages/auth/StaffLoginPage';
import { StaffRegisterPage } from './pages/auth/StaffRegisterPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';
import { PatientDashboardPage } from './pages/patient/PatientDashboardPage';
import { DoctorDashboardPage } from './pages/doctor/DoctorDashboardPage';
import { NurseDashboardPage } from './pages/nurse/NurseDashboardPage';
import { ReceptionistDashboardPage } from './pages/receptionist/ReceptionistDashboardPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

const SplashScreen: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setTimeout(() => navigate('/', { replace: true }), 1100);
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="careflow-obsidian-shell relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-6 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-cyan-500/15 blur-[120px]"
      />
      <div className="glass-card relative flex h-24 w-24 items-center justify-center rounded-3xl shadow-2xl">
        <CareFlowCrossLogo uid="splash" className="h-12 w-12" />
      </div>
      <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white">CareFlow</h1>
      <p className="mt-1 text-sm text-cyan-200/80">Smart Hospital Queue &amp; Outpatient Portal</p>
      <button
        type="button"
        onClick={() => navigate('/', { replace: true })}
        className="group mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 px-6 py-2.5 text-xs font-extrabold text-slate-950 shadow-[0_12px_28px_-8px_rgba(34,211,238,0.55)] transition hover:brightness-110"
      >
        <span>Enter CareFlow</span>
        <KineticRightArrow className="h-4 w-4" />
      </button>
    </div>
  );
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<RoleSelectionPage />} />
    <Route path="/splash" element={<SplashScreen />} />
    <Route path="/patient/login" element={<PatientLoginPage />} />
    <Route path="/patient/register" element={<PatientRegisterPage />} />
    <Route path="/patient" element={<PatientDashboardPage />} />
    <Route path="/staff/login" element={<StaffLoginPage />} />
    <Route path="/staff/register" element={<StaffRegisterPage />} />
    <Route path="/doctor" element={<DoctorDashboardPage />} />
    <Route path="/nurse" element={<NurseDashboardPage />} />
    <Route path="/receptionist" element={<ReceptionistDashboardPage />} />
    <Route path="/admin/login" element={<AdminLoginPage />} />
    <Route path="/admin" element={<AdminDashboardPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export const App: React.FC = () => (
  <ToastProvider>
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </ToastProvider>
);

export default App;
