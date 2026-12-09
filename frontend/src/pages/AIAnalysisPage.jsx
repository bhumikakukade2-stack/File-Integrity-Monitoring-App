import { useEffect, useState } from 'react';
import {
  BrainCircuit,
  Sparkles,
  ShieldAlert,
  Cpu,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { aiApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { formatDate, getErrorMessage } from '../utils/formatters';

const AIAnalysisPage = () => {
  const toast = useToast();
  const [history, setHistory] = useState([]);
  const [latest, setLatest] = useState(null);
  const [windowHours, setWindowHours] = useState(24);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await aiApi.history();
      const list = res.data.history || [];
      setHistory(list);
      if (list.length > 0 && !latest) {
        setLatest(list[0]);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch AI analysis history.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const res = await aiApi.analyze(windowHours);
      setLatest(res.data.analysis);
      toast.success(res.data.message);
      await loadHistory();
    } catch (err) {
      toast.error(getErrorMessage(err, 'AI analysis failed.'));
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading AI anomaly engine..." fullHeight />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">AI Behavioral Security Analysis</h2>
          <p className="text-sm text-slate-400">
            Detects abnormal modification spikes, deletion bursts, and verification anomalies from live MongoDB activity logs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={windowHours}
            onChange={(e) => setWindowHours(Number(e.target.value))}
            className="cyber-input w-auto"
          >
            <option value={24}>Last 24 Hours</option>
            <option value={72}>Last 72 Hours</option>
            <option value={168}>Last 7 Days</option>
          </select>
          <button onClick={handleAnalyze} disabled={analyzing} className="cyber-btn-primary">
            <Sparkles className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
            {analyzing ? 'Analyzing Activity Logs...' : 'Run AI Security Analysis'}
          </button>
        </div>
      </div>

      {!latest ? (
        <EmptyState
          icon={BrainCircuit}
          title="No AI Security Analysis Run Yet"
          description="Click 'Run AI Security Analysis' to evaluate real activity logs, modification frequencies, and deletion patterns."
        />
      ) : (
        <div className="space-y-6">
          {/* Summary Banner */}
          <div className="glass-card p-6 grid grid-cols-1 lg:grid-cols-4 gap-6 items-center">
            <div className="lg:col-span-1 flex items-center gap-4">
              <div
                className={`w-20 h-20 rounded-2xl flex flex-col items-center justify-center border-2 ${
                  latest.riskLevel === 'HIGH'
                    ? 'border-red-500/60 bg-red-500/15 text-red-400'
                    : latest.riskLevel === 'MEDIUM'
                    ? 'border-orange-500/60 bg-orange-500/15 text-orange-400'
                    : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                }`}
              >
                <span className="text-2xl font-extrabold">{latest.riskScore}</span>
                <span className="text-[10px] uppercase font-semibold">/ 100</span>
              </div>
              <div>
                <p className="text-xs uppercase text-slate-400 font-semibold">Risk Classification</p>
                <div className="mt-1">
                  <StatusBadge value={latest.riskLevel} className="text-sm px-3 py-1" />
                </div>
              </div>
            </div>

            <div className="lg:col-span-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-sky-300 font-semibold">
                  <Cpu className="w-3.5 h-3.5" />
                  {latest.modelLabel}
                </span>
                <span className="text-slate-400">
                  Evaluated {formatDate(latest.createdAt)} ({latest.windowHours}h window)
                </span>
              </div>
              <p className="text-sm font-medium text-white">{latest.recommendedAction}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <span className="text-slate-400 block">Activities Scanned</span>
                  <span className="font-bold text-white">
                    {latest.metricsAnalyzed?.totalActivities ?? 0}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <span className="text-slate-400 block">Confirmed Mismatches</span>
                  <span className="font-bold text-red-400">{latest.confirmedMismatchesCount}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <span className="text-slate-400 block">Predicted Anomalies</span>
                  <span className="font-bold text-orange-400">{latest.predictedAnomaliesCount}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <span className="text-slate-400 block">Deletions Observed</span>
                  <span className="font-bold text-white">
                    {latest.metricsAnalyzed?.deletionsCount ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Findings Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(latest.findings || []).map((f, idx) => (
              <div key={idx} className="glass-card p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {f.isConfirmedMismatch ? (
                      <ShieldAlert className="w-5 h-5 text-red-400" />
                    ) : f.severity === 'LOW' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-orange-400" />
                    )}
                    <h3 className="text-sm font-bold text-white">{f.category}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold">
                      {f.isConfirmedMismatch ? 'Confirmed Hash Fact' : 'Behavioral Pattern'}
                    </span>
                    <StatusBadge value={f.severity} />
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{f.explanation}</p>
                <p className="text-xs text-sky-300 bg-blue-500/10 border border-blue-500/20 rounded-lg p-2.5">
                  <strong>Action:</strong> {f.recommendation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* History */}
      <div className="glass-card p-6">
        <h3 className="text-base font-bold text-white mb-4">AI Analysis History</h3>
        {history.length === 0 ? (
          <p className="text-xs text-slate-400">No historical AI runs recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Detection Engine</th>
                  <th className="py-3 px-3">Risk Score</th>
                  <th className="py-3 px-3">Classification</th>
                  <th className="py-3 px-3">Primary Reason</th>
                  <th className="py-3 px-3">Triggered By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {history.map((item) => (
                  <tr
                    key={item._id}
                    onClick={() => setLatest(item)}
                    className="hover:bg-slate-800/35 cursor-pointer"
                  >
                    <td className="py-3 px-3 text-slate-300">{formatDate(item.createdAt)}</td>
                    <td className="py-3 px-3 font-mono text-sky-300">{item.engine}</td>
                    <td className="py-3 px-3 font-bold text-white">{item.riskScore} / 100</td>
                    <td className="py-3 px-3">
                      <StatusBadge value={item.riskLevel} />
                    </td>
                    <td className="py-3 px-3 text-slate-300 max-w-md truncate">
                      {item.reasons?.[0] || '—'}
                    </td>
                    <td className="py-3 px-3 text-slate-400">
                      {item.triggeredBy?.name || 'System'}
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

export default AIAnalysisPage;
