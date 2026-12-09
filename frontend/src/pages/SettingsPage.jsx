import { useEffect, useState } from 'react';
import {
  User,
  Lock,
  Bell,
  Radar,
  Shield,
  Server,
  LogOut,
  Save,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authApi, settingsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { getErrorMessage } from '../utils/formatters';

const SettingsPage = () => {
  const { user, updateUserLocal, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [systemInfo, setSystemInfo] = useState(null);
  const [sysSettings, setSysSettings] = useState(null);

  const [profileName, setProfileName] = useState(user?.name || '');
  const [emailNotifications, setEmailNotifications] = useState(
    user?.preferences?.emailNotifications ?? true
  );
  const [highRiskOnly, setHighRiskOnly] = useState(user?.preferences?.highRiskOnly ?? false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [savingSystem, setSavingSystem] = useState(false);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await settingsApi.get();
        setSysSettings(res.data.settings);
        setSystemInfo(res.data.systemInfo);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load settings.'));
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authApi.updateProfile({
        name: profileName,
        preferences: { emailNotifications, highRiskOnly },
      });
      updateUserLocal(res.data.user);
      toast.success('Profile and notification preferences saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPass(true);
    try {
      const res = await authApi.changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      toast.success(res.data.message);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPass(false);
    }
  };

  const handleSaveSystem = async (e) => {
    e.preventDefault();
    if (!isAdmin || !sysSettings) return;
    setSavingSystem(true);
    try {
      const res = await settingsApi.update(sysSettings);
      setSysSettings(res.data.settings);
      toast.success('Monitoring and security settings updated.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingSystem(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Logged out securely.');
    navigate('/login');
  };

  if (loading) return <LoadingSpinner label="Loading system configuration..." fullHeight />;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Security & System Settings</h2>
          <p className="text-sm text-slate-400">
            Manage operator credentials, notification preferences, monitoring schedules, and system diagnostics.
          </p>
        </div>
        <button onClick={handleLogout} className="cyber-btn-danger">
          <LogOut className="w-4 h-4" />
          Secure Logout
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile & Notification Preferences */}
        <form onSubmit={handleSaveProfile} className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <User className="w-5 h-5 text-sky-400" />
              <h3 className="text-base font-bold text-white">Operator Profile & Alerts</h3>
            </div>
            <StatusBadge value={user?.role} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="cyber-input"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
            <input type="email" value={user?.email || ''} disabled className="cyber-input opacity-60" />
          </div>

          <div className="pt-2 space-y-2.5 border-t border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <Bell className="w-4 h-4 text-sky-400" />
              Notification Preferences
            </div>
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs cursor-pointer">
              <span>Enable Alert Notifications</span>
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs cursor-pointer">
              <span>Prioritize High-Risk Alerts Only</span>
              <input
                type="checkbox"
                checked={highRiskOnly}
                onChange={(e) => setHighRiskOnly(e.target.checked)}
              />
            </label>
          </div>

          <button type="submit" disabled={savingProfile} className="cyber-btn-primary w-full">
            <Save className="w-4 h-4" />
            {savingProfile ? 'Saving...' : 'Save Profile & Preferences'}
          </button>
        </form>

        {/* Change Password */}
        <form onSubmit={handleChangePassword} className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-sky-400" />
            <h3 className="text-base font-bold text-white">Change Password</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Current Password
            </label>
            <input
              type="password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              className="cyber-input"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              className="cyber-input"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              className="cyber-input"
              required
            />
          </div>

          <button type="submit" disabled={savingPass} className="cyber-btn-secondary w-full">
            {savingPass ? 'Updating Password...' : 'Update Account Password'}
          </button>
        </form>
      </div>

      {/* Monitoring & Security Configuration (Admin Editable) */}
      {sysSettings && (
        <form onSubmit={handleSaveSystem} className="glass-card p-6 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <Radar className="w-5 h-5 text-sky-400" />
              <h3 className="text-base font-bold text-white">
                Monitoring & Security Policy Settings
              </h3>
            </div>
            {!isAdmin && (
              <span className="text-xs text-orange-400 font-medium">
                Read-only (Administrator required to edit)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer">
              <span className="font-medium text-slate-200">Enable Scheduled Scans</span>
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={sysSettings.scheduledScanEnabled}
                onChange={(e) =>
                  setSysSettings({ ...sysSettings, scheduledScanEnabled: e.target.checked })
                }
              />
            </label>

            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <label className="block text-slate-400 mb-1">Scan Interval (Minutes)</label>
              <input
                type="number"
                min={1}
                max={1440}
                disabled={!isAdmin}
                value={sysSettings.scanIntervalMinutes}
                onChange={(e) =>
                  setSysSettings({ ...sysSettings, scanIntervalMinutes: Number(e.target.value) })
                }
                className="cyber-input py-1.5"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <label className="block text-slate-400 mb-1">Max Upload Size (MB)</label>
              <input
                type="number"
                min={1}
                max={50}
                disabled={!isAdmin}
                value={sysSettings.maxFileSizeMB}
                onChange={(e) =>
                  setSysSettings({ ...sysSettings, maxFileSizeMB: Number(e.target.value) })
                }
                className="cyber-input py-1.5"
              />
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer">
              <span className="font-medium text-slate-200">Alert on New Upload</span>
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={sysSettings.alertOnNewUpload}
                onChange={(e) =>
                  setSysSettings({ ...sysSettings, alertOnNewUpload: e.target.checked })
                }
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer">
              <span className="font-medium text-slate-200">High-Risk Alerts Only</span>
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={sysSettings.highRiskAlertsOnly}
                onChange={(e) =>
                  setSysSettings({ ...sysSettings, highRiskAlertsOnly: e.target.checked })
                }
              />
            </label>

            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <label className="block text-slate-400 mb-1">AI Deletion Burst Threshold</label>
              <input
                type="number"
                min={1}
                max={100}
                disabled={!isAdmin}
                value={sysSettings.anomalyThresholdDelCount}
                onChange={(e) =>
                  setSysSettings({
                    ...sysSettings,
                    anomalyThresholdDelCount: Number(e.target.value),
                  })
                }
                className="cyber-input py-1.5"
              />
            </div>
          </div>

          {isAdmin && (
            <div className="flex justify-end">
              <button type="submit" disabled={savingSystem} className="cyber-btn-primary">
                <Shield className="w-4 h-4" />
                {savingSystem ? 'Saving Policy...' : 'Save Monitoring & Security Settings'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* System Diagnostics Info */}
      {systemInfo && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-sky-400" />
            <h3 className="text-base font-bold text-white">System Information</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">Database Status</span>
              <span className="font-bold text-emerald-400">{systemInfo.databaseState}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">Cryptographic Engine</span>
              <span className="font-bold text-white">{systemInfo.hashAlgorithm}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">Python ML Service</span>
              <span
                className={`font-bold ${
                  systemInfo.aiServiceReachable ? 'text-emerald-400' : 'text-orange-400'
                }`}
              >
                {systemInfo.aiServiceReachable
                  ? 'Connected (Isolation Forest)'
                  : 'Offline (Rule-Based Fallback)'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">Node.js Runtime</span>
              <span className="font-mono text-white">{systemInfo.nodeVersion}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">Environment</span>
              <span className="font-mono text-sky-300">{systemInfo.environment}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">Platform Version</span>
              <span className="font-mono text-white">v{systemInfo.version}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
