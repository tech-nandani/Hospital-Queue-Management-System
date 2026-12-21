import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { CareFlowCrossLogo, KineticRightArrow } from './utils/patientVisuals';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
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
    <div className="careflow-obsidian-shell relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-6">
      <div className="glass-card relative flex h-24 w-24 items-center justify-center rounded-3xl">
        <CareFlowCrossLogo uid="splash" className="h-12 w-12" />
      </div>
      <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-[#0F2438] dark:text-slate-50">
        CareFlow
      </h1>
      <p className="mt-1 text-sm font-medium text-[#0F766E] dark:text-teal-300">
        Hospital Queue Management &amp; Outpatient Portal
      </p>
      <button
        type="button"
        onClick={() => navigate('/', { replace: true })}
        className="group mt-6 inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6]"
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
  <ThemeProvider>
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  </ThemeProvider>
);

export default App;
