const BADGE_STYLES = {
  VERIFIED: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  MODIFIED: 'bg-red-500/15 text-red-400 border-red-500/30',
  MISSING: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  DELETED: 'bg-slate-600/20 text-slate-300 border-slate-600/40',
  LOW: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  MEDIUM: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  HIGH: 'bg-red-500/15 text-red-400 border-red-500/30',
  SUCCESS: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  WARNING: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  FAILURE: 'bg-red-500/15 text-red-400 border-red-500/30',
  ADMIN: 'bg-blue-500/20 text-sky-300 border-blue-500/40',
  ANALYST: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  VIEWER: 'bg-slate-600/25 text-slate-300 border-slate-500/40',
  ACTIVE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  INACTIVE: 'bg-red-500/15 text-red-400 border-red-500/30',
};

const StatusBadge = ({ value, className = '' }) => {
  const key = String(value || '').toUpperCase();
  const style = BADGE_STYLES[key] || 'bg-slate-700/40 text-slate-300 border-slate-600/40';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border tracking-wide ${style} ${className}`}
    >
      {key || 'UNKNOWN'}
    </span>
  );
};

export default StatusBadge;
