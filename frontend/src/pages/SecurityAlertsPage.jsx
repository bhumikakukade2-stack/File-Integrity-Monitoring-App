import { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, MailOpen, Mail, Search, X } from 'lucide-react';
import { alertApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { formatDate, getErrorMessage } from '../utils/formatters';

const SecurityAlertsPage = () => {
  const toast = useToast();

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolving, setResolving] = useState(false);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const res = await alertApi.list({
        riskLevel: riskFilter,
        status: statusFilter,
        search,
      });
      setAlerts(res.data.alerts || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load security alerts.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [riskFilter, statusFilter]);

  const handleToggleRead = async (alert) => {
    try {
      await alertApi.toggleRead(alert._id, !alert.isRead);
      toast.info(`Alert marked as ${!alert.isRead ? 'read' : 'unread'}.`);
      await fetchAlerts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!resolveTarget) return;
    setResolving(true);
    try {
      await alertApi.resolve(resolveTarget._id, resolutionNote);
      toast.success('Security alert resolved and logged.');
      setResolveTarget(null);
      setResolutionNote('');
      await fetchAlerts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Security Alerts Center</h2>
        <p className="text-sm text-slate-400">
          Review integrity violations, suspicious activities, deletions, and newly registered files.
        </p>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchAlerts()}
            placeholder="Search alerts..."
            className="cyber-input pl-10"
          />
        </div>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="cyber-input w-auto"
        >
          <option value="ALL">All Risk Levels</option>
          <option value="HIGH">High Risk</option>
          <option value="MEDIUM">Medium Risk</option>
          <option value="LOW">Low Risk</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="cyber-input w-auto"
        >
          <option value="ALL">All States</option>
          <option value="UNRESOLVED">Unresolved</option>
          <option value="RESOLVED">Resolved</option>
          <option value="UNREAD">Unread</option>
        </select>
        <button onClick={fetchAlerts} className="cyber-btn-secondary">
          Filter
        </button>
      </div>

      {/* Alerts List */}
      <div className="space-y-3">
        {loading ? (
          <LoadingSpinner label="Loading security alerts..." />
        ) : alerts.length === 0 ? (
          <EmptyState
            icon={BellRing}
            title="No Matching Security Alerts"
            description="No security alerts match your current filters."
          />
        ) : (
          alerts.map((alert) => (
            <div
              key={alert._id}
              className={`glass-card p-5 border transition ${
                !alert.isRead ? 'border-blue-500/45 bg-[#0d1933]/90' : 'border-slate-800/80'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1 min-w-[260px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge value={alert.riskLevel} />
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {alert.type}
                    </span>
                    {!alert.isRead && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        UNREAD
                      </span>
                    )}
                    {alert.isResolved && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        RESOLVED
                      </span>
                    )}
                    <span className="text-xs text-slate-400">{formatDate(alert.createdAt)}</span>
                  </div>

                  <h3 className="text-base font-bold text-white">{alert.title}</h3>
                  <p className="text-sm text-slate-300">{alert.message}</p>

                  {alert.isResolved && (
                    <p className="text-xs text-emerald-300 pt-1">
                      Resolved by {alert.resolvedBy?.name || 'Operator'} on{' '}
                      {formatDate(alert.resolvedAt)} — {alert.resolutionNote}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleToggleRead(alert)}
                    className="cyber-btn-secondary px-3 py-2 text-xs"
                    title={alert.isRead ? 'Mark Unread' : 'Mark Read'}
                  >
                    {alert.isRead ? <Mail className="w-4 h-4" /> : <MailOpen className="w-4 h-4" />}
                    {alert.isRead ? 'Mark Unread' : 'Mark Read'}
                  </button>
                  {!alert.isResolved && (
                    <button
                      onClick={() => setResolveTarget(alert)}
                      className="cyber-btn-primary px-3 py-2 text-xs"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Resolve Alert
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Resolve Alert Modal */}
      {resolveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <form onSubmit={handleResolveSubmit} className="glass-card max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Resolve Security Alert</h3>
              <button
                type="button"
                onClick={() => setResolveTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-300">{resolveTarget.title}</p>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Resolution Notes
              </label>
              <textarea
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Describe investigation outcome or remediation taken..."
                className="cyber-input"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResolveTarget(null)}
                className="cyber-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={resolving} className="cyber-btn-primary">
                {resolving ? 'Resolving...' : 'Confirm Resolution'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default SecurityAlertsPage;
