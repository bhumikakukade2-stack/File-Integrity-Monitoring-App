import { useEffect, useState } from 'react';
import { ScrollText, Search, RefreshCw } from 'lucide-react';
import { activityApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { formatDate, getErrorMessage } from '../utils/formatters';

const ACTION_OPTIONS = [
  'ALL',
  'USER_LOGIN',
  'USER_REGISTER',
  'USER_LOGOUT',
  'FILE_UPLOAD',
  'FILE_VERIFY',
  'FILE_MODIFIED',
  'FILE_DELETE',
  'FILE_MISSING',
  'FILE_DOWNLOAD',
  'MONITOR_SCAN',
  'ALERT_RESOLVED',
  'AI_ANALYSIS',
  'REPORT_GENERATED',
  'REPORT_EXPORTED',
  'SETTINGS_UPDATED',
];

const ActivityLogsPage = () => {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await activityApi.list({ action, status, search });
      setLogs(res.data.logs || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load activity logs.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [action, status]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Security Audit & Activity Logs</h2>
          <p className="text-sm text-slate-400">
            Complete audit trail of logins, file operations, scans, alerts, AI runs, and reports.
          </p>
        </div>
        <button onClick={loadLogs} className="cyber-btn-secondary">
          <RefreshCw className="w-4 h-4" />
          Refresh Logs
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
            placeholder="Search user, email, or file name..."
            className="cyber-input pl-10"
          />
        </div>
        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="cyber-input w-auto"
        >
          {ACTION_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt === 'ALL' ? 'All Event Types' : opt}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="cyber-input w-auto"
        >
          <option value="ALL">All Statuses</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="WARNING">WARNING</option>
          <option value="FAILURE">FAILURE</option>
        </select>
        <button onClick={loadLogs} className="cyber-btn-secondary">
          Search
        </button>
      </div>

      {/* Table */}
      <div className="glass-card p-6">
        {loading ? (
          <LoadingSpinner label="Loading audit records..." />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="No Activity Logs Found"
            description="No audit events matched your selected filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <th className="py-3 px-3">Timestamp</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">User</th>
                  <th className="py-3 px-3">Target / File</th>
                  <th className="py-3 px-3">IP Address</th>
                  <th className="py-3 px-3">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-sky-300">
                      {log.action}
                    </td>
                    <td className="py-3 px-3">
                      <p className="text-white font-medium">{log.userName}</p>
                      <p className="text-[11px] text-slate-400">{log.userEmail || 'system'}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-200">{log.targetName || '—'}</td>
                    <td className="py-3 px-3 font-mono text-slate-400">{log.ipAddress || '—'}</td>
                    <td className="py-3 px-3">
                      <StatusBadge value={log.status} />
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

export default ActivityLogsPage;
