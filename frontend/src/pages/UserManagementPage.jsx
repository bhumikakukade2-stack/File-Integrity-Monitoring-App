import { useEffect, useState } from 'react';
import { Users, Search, Activity, X, ShieldAlert } from 'lucide-react';
import { userApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatDate, getErrorMessage } from '../utils/formatters';

const UserManagementPage = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const [activityModal, setActivityModal] = useState(null);
  const [activityLoading, setActivityLoading] = useState(false);

  const [confirmToggle, setConfirmToggle] = useState(null);
  const [busy, setBusy] = useState(false);

  const isAdmin = currentUser?.role === 'admin';

  const loadUsers = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await userApi.list({ search, role: roleFilter });
      setUsers(res.data.users || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const handleRoleChange = async (targetUser, newRole) => {
    try {
      await userApi.updateRole(targetUser._id, newRole);
      toast.success(`Updated ${targetUser.name}'s role to ${newRole}.`);
      await loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmToggle) return;
    setBusy(true);
    try {
      await userApi.updateStatus(confirmToggle._id, !confirmToggle.isActive);
      toast.success(
        `${confirmToggle.name} is now ${!confirmToggle.isActive ? 'active' : 'deactivated'}.`
      );
      setConfirmToggle(null);
      await loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const openUserActivity = async (u) => {
    setActivityLoading(true);
    setActivityModal({ user: u, logs: [] });
    try {
      const res = await userApi.activity(u._id);
      setActivityModal({ user: u, logs: res.data.logs || [] });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setActivityModal(null);
    } finally {
      setActivityLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Administrator Privileges Required"
        description="Only authorized administrators can view, activate/deactivate, or assign roles to user accounts."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">User & Role Access Management</h2>
        <p className="text-sm text-slate-400">
          Control account activation, assign least-privilege roles, and inspect per-user audit trails.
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
            onKeyDown={(e) => e.key === 'Enter' && loadUsers()}
            placeholder="Search by name or email..."
            className="cyber-input pl-10"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="cyber-input w-auto"
        >
          <option value="ALL">All Roles</option>
          <option value="admin">Admin</option>
          <option value="analyst">Analyst</option>
          <option value="viewer">Viewer</option>
        </select>
        <button onClick={loadUsers} className="cyber-btn-secondary">
          Search
        </button>
      </div>

      {/* Users Table */}
      <div className="glass-card p-6">
        {loading ? (
          <LoadingSpinner label="Loading registered accounts..." />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No Users Found"
            description="No user accounts match your search filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <th className="py-3 px-3">User</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Account State</th>
                  <th className="py-3 px-3">Actions Count</th>
                  <th className="py-3 px-3">Last Login</th>
                  <th className="py-3 px-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {users.map((u) => {
                  const isSelf = String(u._id) === String(currentUser.id);
                  return (
                    <tr key={u._id} className="hover:bg-slate-800/30">
                      <td className="py-3.5 px-3">
                        <p className="font-semibold text-white">
                          {u.name} {isSelf && <span className="text-sky-400">(You)</span>}
                        </p>
                        <p className="text-slate-400">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <select
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-60"
                        >
                          <option value="admin">admin</option>
                          <option value="analyst">analyst</option>
                          <option value="viewer">viewer</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusBadge value={u.isActive ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className="py-3.5 px-3 text-slate-200 font-semibold">
                        {u.activityCount}
                      </td>
                      <td className="py-3.5 px-3 text-slate-400">{formatDate(u.lastLogin)}</td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openUserActivity(u)}
                            className="cyber-btn-secondary px-3 py-1.5 text-xs"
                          >
                            <Activity className="w-3.5 h-3.5" />
                            Activity
                          </button>
                          <button
                            disabled={isSelf}
                            onClick={() => setConfirmToggle(u)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition disabled:opacity-40 ${
                              u.isActive
                                ? 'bg-red-500/15 text-red-300 hover:bg-red-500/25 border border-red-500/30'
                                : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30'
                            }`}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* User Activity Modal */}
      {activityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="glass-card max-w-2xl w-full p-6 border-slate-700 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Activity Audit: {activityModal.user.name}
                </h3>
                <p className="text-xs text-slate-400">{activityModal.user.email}</p>
              </div>
              <button
                onClick={() => setActivityModal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activityLoading ? (
              <LoadingSpinner label="Fetching user activity..." />
            ) : activityModal.logs.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No activity recorded for this user yet.
              </p>
            ) : (
              <div className="space-y-2">
                {activityModal.logs.map((log) => (
                  <div
                    key={log._id}
                    className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-sky-300">{log.action}</span>
                      <p className="text-slate-400 mt-0.5">
                        {log.targetName || 'System'} • {formatDate(log.createdAt)}
                      </p>
                    </div>
                    <StatusBadge value={log.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        title={confirmToggle?.isActive ? 'Deactivate Account' : 'Activate Account'}
        message={`Are you sure you want to ${
          confirmToggle?.isActive ? 'deactivate' : 'activate'
        } ${confirmToggle?.name} (${confirmToggle?.email})?`}
        confirmLabel={confirmToggle?.isActive ? 'Deactivate' : 'Activate'}
        danger={confirmToggle?.isActive}
        loading={busy}
        onConfirm={handleConfirmToggleStatus}
        onCancel={() => setConfirmToggle(null)}
      />
    </div>
  );
};

export default UserManagementPage;
