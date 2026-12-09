import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import FileUploadPage from './pages/FileUploadPage';
import FileVerificationPage from './pages/FileVerificationPage';
import FileMonitoringPage from './pages/FileMonitoringPage';
import FileManagementPage from './pages/FileManagementPage';
import SecurityAlertsPage from './pages/SecurityAlertsPage';
import ActivityLogsPage from './pages/ActivityLogsPage';
import AIAnalysisPage from './pages/AIAnalysisPage';
import ReportsPage from './pages/ReportsPage';
import UserManagementPage from './pages/UserManagementPage';
import SettingsPage from './pages/SettingsPage';

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public Auth Pages (Pages 1 & 2) */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Protected SOC Dashboard Pages (Pages 3 - 13) */}
            <Route
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/upload" element={<FileUploadPage />} />
              <Route path="/verify" element={<FileVerificationPage />} />
              <Route path="/monitoring" element={<FileMonitoringPage />} />
              <Route path="/files" element={<FileManagementPage />} />
              <Route path="/alerts" element={<SecurityAlertsPage />} />
              <Route path="/logs" element={<ActivityLogsPage />} />
              <Route path="/ai-analysis" element={<AIAnalysisPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/users" element={<UserManagementPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
