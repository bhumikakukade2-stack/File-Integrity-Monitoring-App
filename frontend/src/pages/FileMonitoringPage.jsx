import { useEffect, useState } from 'react';
import {
  Radar,
  Play,
  Info,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileX2,
  Trash2,
  Settings,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { monitoringApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { formatDate, getErrorMessage } from '../utils/formatters';

const FileMonitoringPage = () => {
  const toast = useToast();
  const navigate = useNavigate();

  const [statusData, setStatusData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const loadMonitoring = async () => {
    try {
      const [statusRes, histRes] = await Promise.all([
        monitoringApi.status(),
        monitoringApi.history(),
      ]);
      setStatusData(statusRes.data.status);
      setHistory(histRes.data.history || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch monitoring telemetry.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMonitoring();
  }, []);

  const handleManualScan = async () => {
    setScanning(true);
    try {
      const res = await monitoringApi.scan();
      toast.success(res.data.message);
      await loadMonitoring();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Monitoring scan failed.'));
    } finally {
      setScanning(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading file monitoring status..." fullHeight />;

  const counts = statusData?.counts || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Real-Time File Integrity Monitoring</h2>
          <p className="text-sm text-slate-400">
            Scan managed files for unauthorized modifications, missing storage files, deletions, and new uploads.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/settings')}
            className="cyber-btn-secondary"
          >
            <Settings className="w-4 h-4" />
            Schedule Settings
          </button>
          <button
            onClick={handleManualScan}
            disabled={scanning}
            className="cyber-btn-primary"
          >
            <Play className={`w-4 h-4 ${scanning ? 'animate-pulse' : ''}`} />
            {scanning ? 'Scanning Files...' : 'Run Manual Integrity Scan'}
          </button>
        </div>
      </div>

      {/* Scope Transparency Banner */}
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-start gap-3">
        <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-200 leading-relaxed">
          <strong className="text-sky-300 block mb-0.5">Monitoring Scope Notice</strong>
          {statusData?.scopeNotice}
        </div>
      </div>

      {/* Monitoring Status Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-sky-400 mb-2">
            <span className="text-xs font-semibold uppercase">Monitored</span>
            <Radar className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-white">{counts.activeMonitored ?? 0}</p>
        </div>
        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-emerald-400 mb-2">
            <span className="text-xs font-semibold uppercase">Verified</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-400">{counts.verified ?? 0}</p>
        </div>
        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-red-400 mb-2">
            <span className="text-xs font-semibold uppercase">Modified</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-red-400">{counts.modified ?? 0}</p>
        </div>
        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-orange-400 mb-2">
            <span className="text-xs font-semibold uppercase">Missing</span>
            <FileX2 className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-orange-400">{counts.missing ?? 0}</p>
        </div>
        <div className="glass-card p-5">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase">Deleted</span>
            <Trash2 className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-slate-200">{counts.deleted ?? 0}</p>
        </div>
      </div>

      {/* Scheduler Status Bar */}
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-3 h-3 rounded-full ${
              statusData?.scheduledScanEnabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
            }`}
          />
          <div>
            <p className="text-sm font-semibold text-white">
              Scheduled Background Scanner:{' '}
              <span className={statusData?.scheduledScanEnabled ? 'text-emerald-400' : 'text-slate-400'}>
                {statusData?.scheduledScanEnabled
                  ? `Active (Every ${statusData.scanIntervalMinutes} min)`
                  : 'Disabled (Manual Scans Only)'}
              </span>
            </p>
            <p className="text-xs text-slate-400">
              Last scan completed:{' '}
              {statusData?.lastScan ? formatDate(statusData.lastScan.createdAt) : 'No scans run yet'}
            </p>
          </div>
        </div>
        {statusData?.lastScan && (
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Clock className="w-4 h-4 text-sky-400" />
            Last Scan Duration: {statusData.lastScan.durationMs} ms
          </div>
        )}
      </div>

      {/* Scan History */}
      <div className="glass-card p-6">
        <h3 className="text-base font-bold text-white mb-4">Monitoring Scan History</h3>
        {history.length === 0 ? (
          <EmptyState
            icon={Radar}
            title="No Monitoring Scans Recorded"
            description="Click 'Run Manual Integrity Scan' above to verify every file stored in AegisFIM."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <th className="py-3 px-3">Timestamp</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Scanned</th>
                  <th className="py-3 px-3">Verified</th>
                  <th className="py-3 px-3">Modified</th>
                  <th className="py-3 px-3">Missing</th>
                  <th className="py-3 px-3">New / Deleted</th>
                  <th className="py-3 px-3">Alerts</th>
                  <th className="py-3 px-3">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {history.map((scan) => (
                  <tr key={scan._id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-3 text-slate-300">{formatDate(scan.createdAt)}</td>
                    <td className="py-3 px-3">
                      <StatusBadge value={scan.triggerType === 'MANUAL' ? 'ACTIVE' : 'ANALYST'} />
                    </td>
                    <td className="py-3 px-3 font-semibold text-white">{scan.totalScanned}</td>
                    <td className="py-3 px-3 text-emerald-400 font-semibold">{scan.verifiedCount}</td>
                    <td className="py-3 px-3 text-red-400 font-semibold">{scan.modifiedCount}</td>
                    <td className="py-3 px-3 text-orange-400 font-semibold">{scan.missingCount}</td>
                    <td className="py-3 px-3 text-slate-300">
                      +{scan.newFilesCount} / -{scan.deletedCount}
                    </td>
                    <td className="py-3 px-3 text-sky-300 font-semibold">{scan.alertsGenerated}</td>
                    <td className="py-3 px-3 text-slate-300">
                      {scan.triggeredBy?.name || 'System Scheduler'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default FileMonitoringPage;
