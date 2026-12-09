import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Files,
  ShieldCheck,
  FileWarning,
  Trash2,
  BellRing,
  Flame,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { dashboardApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { formatDate, getErrorMessage } from '../utils/formatters';

const DashboardPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await dashboardApi.getStats();
      setStats(res.data.stats);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load dashboard telemetry.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  if (loading) return <LoadingSpinner label="Loading SOC telemetry..." fullHeight />;

  const cards = [
    {
      label: 'Total Files',
      value: stats?.totalFiles ?? 0,
      icon: Files,
      accent: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
      onClick: () => navigate('/files'),
    },
    {
      label: 'Verified Files',
      value: stats?.verifiedFiles ?? 0,
      icon: ShieldCheck,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
      onClick: () => navigate('/verify'),
    },
    {
      label: 'Modified Files',
      value: stats?.modifiedFiles ?? 0,
      icon: FileWarning,
      accent: 'text-red-400 bg-red-500/15 border-red-500/30',
      onClick: () => navigate('/monitoring'),
    },
    {
      label: 'Deleted Files',
      value: stats?.deletedFiles ?? 0,
      icon: Trash2,
      accent: 'text-orange-400 bg-orange-500/15 border-orange-500/30',
      onClick: () => navigate('/files'),
    },
    {
      label: 'Total Alerts',
      value: stats?.totalAlerts ?? 0,
      icon: BellRing,
      accent: 'text-blue-400 bg-blue-500/15 border-blue-500/30',
      onClick: () => navigate('/alerts'),
    },
    {
      label: 'High Risk Activities',
      value: stats?.highRiskActivities ?? 0,
      icon: Flame,
      accent: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
      onClick: () => navigate('/ai-analysis'),
    },
  ];

  const hasRiskData = stats?.riskDistributionChart?.some((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Security Operations Overview</h2>
          <p className="text-sm text-slate-400">
            Real-time telemetry from MongoDB integrity baselines, scans, and AI analysis.
          </p>
        </div>
        <button
          onClick={() => loadStats(true)}
          disabled={refreshing}
          className="cyber-btn-secondary"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={card.onClick}
              className="glass-card p-5 text-left hover:border-blue-500/50 transition-all group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 transition" />
              </div>
              <p className="text-2xl font-extrabold text-white">{card.value}</p>
              <p className="text-xs font-medium text-slate-400 mt-1">{card.label}</p>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* File Activity Chart */}
        <div className="lg:col-span-2 glass-card p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-white">File Activity Trend (Last 7 Days)</h3>
            <p className="text-xs text-slate-400">
              Live uploads, SHA-256 verifications, and integrity incidents recorded per day.
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.fileActivityChart || []}>
                <defs>
                  <linearGradient id="uploadsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="verifyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1426',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="uploads"
                  name="Uploads"
                  stroke="#38bdf8"
                  fillOpacity={1}
                  fill="url(#uploadsGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="verifications"
                  name="Verifications & Scans"
                  stroke="#22c55e"
                  fillOpacity={1}
                  fill="url(#verifyGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="incidents"
                  name="Incidents"
                  stroke="#ef4444"
                  fill="#ef4444"
                  fillOpacity={0.15}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk Distribution Chart */}
        <div className="glass-card p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-white">Risk Distribution</h3>
            <p className="text-xs text-slate-400">Breakdown of Security Alerts by severity level.</p>
          </div>
          {!hasRiskData ? (
            <EmptyState
              title="No Alert Data Yet"
              description="Upload files or run a monitoring scan to generate security alert telemetry."
            />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.riskDistributionChart}
                    cx="50%"
                    cy="45%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {stats.riskDistributionChart.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1426',
                      border: '1px solid #334155',
                      borderRadius: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Latest Alerts & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Latest Security Alerts */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-white">Latest Security Alerts</h3>
            <button
              onClick={() => navigate('/alerts')}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300"
            >
              View All Alerts
            </button>
          </div>
          {!stats?.latestAlerts?.length ? (
            <EmptyState
              title="No Security Alerts"
              description="System is clean. Alerts appear automatically when files are uploaded, modified, or deleted."
            />
          ) : (
            <div className="space-y-3">
              {stats.latestAlerts.map((alert) => (
                <div
                  key={alert._id}
                  className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <StatusBadge value={alert.riskLevel} />
                      <span className="text-xs text-slate-400">{formatDate(alert.createdAt)}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-100 truncate">{alert.title}</p>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-0.5">{alert.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-white">Recent Activity</h3>
            <button
              onClick={() => navigate('/logs')}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300"
            >
              Full Audit Log
            </button>
          </div>
          {!stats?.recentActivity?.length ? (
            <EmptyState
              title="No Activity Recorded"
              description="User logins, uploads, verifications, and monitoring scans will appear here."
            />
          ) : (
            <div className="space-y-2.5">
              {stats.recentActivity.map((log) => (
                <div
                  key={log._id}
                  className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">
                      <span className="text-sky-400 font-semibold">{log.action}</span>
                      {log.targetName ? ` — ${log.targetName}` : ''}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {log.userName} • {formatDate(log.createdAt)}
                    </p>
                  </div>
                  <StatusBadge value={log.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
