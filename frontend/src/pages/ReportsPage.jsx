import { useEffect, useState } from 'react';
import { FileBarChart2, Download, RefreshCw } from 'lucide-react';
import { reportApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { formatDate, getErrorMessage, truncateHash } from '../utils/formatters';

const ReportsPage = () => {
  const toast = useToast();
  const [period, setPeriod] = useState('weekly');
  const [type, setType] = useState('comprehensive');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await reportApi.get({ period, type });
      setReport(res.data.report);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate report.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [period, type]);

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      const res = await reportApi.exportPdf({ period, type });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `aegisfim-${type}-${period}-report.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('PDF security report downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export PDF report.'));
    } finally {
      setExporting(false);
    }
  };

  const s = report?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Security & Compliance Reports</h2>
          <p className="text-sm text-slate-400">
            Generate daily, weekly, or monthly reports from live MongoDB records and export signed PDF summaries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={loadReport} disabled={loading} className="cyber-btn-secondary">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
          <button onClick={handleDownloadPdf} disabled={exporting || loading} className="cyber-btn-primary">
            <Download className="w-4 h-4" />
            {exporting ? 'Generating PDF...' : 'Download PDF Report'}
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="glass-card p-4 flex flex-wrap items-center gap-4">
        <div>
          <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">
            Time Period
          </label>
          <div className="flex gap-2">
            {['daily', 'weekly', 'monthly'].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize transition ${
                  period === p
                    ? 'bg-blue-600 text-white shadow-glow-sm'
                    : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] uppercase font-semibold text-slate-400 mb-1">
            Report Focus
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="cyber-input w-auto"
          >
            <option value="comprehensive">Comprehensive SOC Report</option>
            <option value="integrity">File Integrity Report</option>
            <option value="alerts">Security Alerts Report</option>
            <option value="activity">Activity Audit Report</option>
            <option value="ai">AI Security Analysis Report</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Aggregating database records..." />
      ) : !report ? (
        <EmptyState
          icon={FileBarChart2}
          title="Report Unavailable"
          description="Unable to load report data."
        />
      ) : (
        <div className="space-y-6">
          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-card p-4">
              <p className="text-xs text-slate-400">Files in Window</p>
              <p className="text-2xl font-extrabold text-white mt-1">{s.totalFilesInPeriod}</p>
              <p className="text-[11px] text-emerald-400 mt-0.5">{s.verifiedFiles} verified</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-slate-400">Integrity Incidents</p>
              <p className="text-2xl font-extrabold text-red-400 mt-1">
                {s.modifiedFiles + s.missingFiles}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {s.modifiedFiles} modified, {s.missingFiles} missing
              </p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-slate-400">Security Alerts</p>
              <p className="text-2xl font-extrabold text-orange-400 mt-1">{s.totalAlerts}</p>
              <p className="text-[11px] text-red-400 mt-0.5">{s.highRiskAlerts} high risk</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-slate-400">Audit Events & AI Runs</p>
              <p className="text-2xl font-extrabold text-sky-400 mt-1">{s.totalActivities}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{s.totalAiAnalyses} AI analyses</p>
            </div>
          </div>

          {/* Preview Sections */}
          {(type === 'comprehensive' || type === 'integrity') && (
            <div className="glass-card p-6">
              <h3 className="text-base font-bold text-white mb-3">File Integrity Records</h3>
              {report.files.length === 0 ? (
                <p className="text-xs text-slate-400">No files recorded in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase">
                        <th className="py-2.5 px-3">File</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Current Hash</th>
                        <th className="py-2.5 px-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {report.files.slice(0, 15).map((f) => (
                        <tr key={f._id}>
                          <td className="py-2.5 px-3 text-white font-medium">{f.originalName}</td>
                          <td className="py-2.5 px-3">
                            <StatusBadge value={f.status} />
                          </td>
                          <td className="py-2.5 px-3 font-mono text-sky-300">
                            {truncateHash(f.currentHash)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-400">{formatDate(f.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {(type === 'comprehensive' || type === 'alerts') && (
            <div className="glass-card p-6">
              <h3 className="text-base font-bold text-white mb-3">Security Alerts Summary</h3>
              {report.alerts.length === 0 ? (
                <p className="text-xs text-slate-400">No alerts recorded in this period.</p>
              ) : (
                <div className="space-y-2">
                  {report.alerts.slice(0, 12).map((a) => (
                    <div
                      key={a._id}
                      className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">{a.title}</p>
                        <p className="text-slate-400">{formatDate(a.createdAt)}</p>
                      </div>
                      <StatusBadge value={a.riskLevel} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {(type === 'comprehensive' || type === 'ai') && (
            <div className="glass-card p-6">
              <h3 className="text-base font-bold text-white mb-3">AI Analysis Summary</h3>
              {report.aiAnalyses.length === 0 ? (
                <p className="text-xs text-slate-400">No AI analyses recorded in this period.</p>
              ) : (
                <div className="space-y-2">
                  {report.aiAnalyses.slice(0, 8).map((ai) => (
                    <div
                      key={ai._id}
                      className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">
                          {ai.engine} — Score {ai.riskScore}/100
                        </p>
                        <p className="text-slate-400">{ai.reasons?.[0]}</p>
                      </div>
                      <StatusBadge value={ai.riskLevel} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {(type === 'comprehensive' || type === 'activity') && (
            <div className="glass-card p-6">
              <h3 className="text-base font-bold text-white mb-3">Activity Audit Summary</h3>
              {report.logs.length === 0 ? (
                <p className="text-xs text-slate-400">No activity logs recorded in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase">
                        <th className="py-2 px-3">Time</th>
                        <th className="py-2 px-3">Action</th>
                        <th className="py-2 px-3">User</th>
                        <th className="py-2 px-3">Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {report.logs.slice(0, 15).map((l) => (
                        <tr key={l._id}>
                          <td className="py-2 px-3 text-slate-400">{formatDate(l.createdAt)}</td>
                          <td className="py-2 px-3 font-mono text-sky-300">{l.action}</td>
                          <td className="py-2 px-3 text-white">{l.userName}</td>
                          <td className="py-2 px-3 text-slate-300">{l.targetName || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
