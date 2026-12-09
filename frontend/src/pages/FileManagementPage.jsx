import { useEffect, useState } from 'react';
import {
  FolderLock,
  Search,
  Eye,
  Download,
  Trash2,
  X,
  Copy,
  UploadCloud,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fileApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatBytes, formatDate, getErrorMessage, truncateHash } from '../utils/formatters';

const FileManagementPage = () => {
  const toast = useToast();
  const navigate = useNavigate();

  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [includeDeleted, setIncludeDeleted] = useState(false);

  const [detailModal, setDetailModal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const res = await fileApi.list({
        search,
        status: statusFilter,
        includeDeleted: String(includeDeleted),
      });
      setFiles(res.data.files || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load files.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [statusFilter, includeDeleted]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchFiles();
  };

  const openDetails = async (fileId) => {
    setDetailLoading(true);
    try {
      const res = await fileApi.getById(fileId);
      setDetailModal(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDownload = async (file) => {
    try {
      const res = await fileApi.download(file._id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = file.originalName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded "${file.originalName}".`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Download failed.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await fileApi.delete(deleteTarget._id);
      toast.success(`Deleted "${deleteTarget.originalName}" and recorded audit history.`);
      setDeleteTarget(null);
      await fetchFiles();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete file.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Protected File Repository</h2>
          <p className="text-sm text-slate-400">
            Inspect SHA-256 baselines, download permitted files, or delete files with full audit logging.
          </p>
        </div>
        <button onClick={() => navigate('/upload')} className="cyber-btn-primary">
          <UploadCloud className="w-4 h-4" />
          Upload Protected File
        </button>
      </div>

      {/* Filters */}
      <form onSubmit={handleSearchSubmit} className="glass-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by file name..."
            className="cyber-input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="cyber-input w-auto"
        >
          <option value="ALL">All Statuses</option>
          <option value="VERIFIED">VERIFIED</option>
          <option value="MODIFIED">MODIFIED</option>
          <option value="MISSING">MISSING</option>
          <option value="DELETED">DELETED</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-slate-300 px-3 py-2 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
            className="rounded border-slate-600 bg-slate-800 text-blue-600"
          />
          Include Deletion Audit History
        </label>
        <button type="submit" className="cyber-btn-secondary">
          Apply Filters
        </button>
      </form>

      {/* File Table */}
      <div className="glass-card p-6">
        {loading ? (
          <LoadingSpinner label="Loading protected files..." />
        ) : files.length === 0 ? (
          <EmptyState
            icon={FolderLock}
            title="No Files Found"
            description="Upload a document or adjust your search and status filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <th className="py-3 px-3">File Name</th>
                  <th className="py-3 px-3">Size</th>
                  <th className="py-3 px-3">Upload Date</th>
                  <th className="py-3 px-3">Original SHA-256</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {files.map((file) => (
                  <tr key={file._id} className="hover:bg-slate-800/30">
                    <td className="py-3.5 px-3">
                      <p className="font-semibold text-white">{file.originalName}</p>
                      <p className="text-[11px] text-slate-400">
                        Uploaded by {file.uploadedBy?.name || 'Unknown'}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-slate-300">{formatBytes(file.size)}</td>
                    <td className="py-3.5 px-3 text-slate-300">{formatDate(file.createdAt)}</td>
                    <td className="py-3.5 px-3 font-mono text-sky-300">
                      {truncateHash(file.originalHash)}
                    </td>
                    <td className="py-3.5 px-3">
                      <StatusBadge value={file.status} />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openDetails(file._id)}
                          className="p-2 rounded-lg bg-slate-800/80 hover:bg-blue-600/30 text-slate-200 transition"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {!file.isDeleted && file.status !== 'MISSING' && (
                          <button
                            onClick={() => handleDownload(file)}
                            className="p-2 rounded-lg bg-slate-800/80 hover:bg-emerald-600/30 text-emerald-300 transition"
                            title="Download File"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                        {!file.isDeleted && (
                          <button
                            onClick={() => setDeleteTarget(file)}
                            className="p-2 rounded-lg bg-slate-800/80 hover:bg-red-600/30 text-red-400 transition"
                            title="Delete File"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* File Details Modal */}
      {(detailModal || detailLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="glass-card max-w-2xl w-full p-6 border-slate-700 max-h-[85vh] overflow-y-auto">
            {detailLoading ? (
              <LoadingSpinner label="Loading file details..." />
            ) : (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-white">{detailModal.file.originalName}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {formatBytes(detailModal.file.size)} • {detailModal.file.mimeType}
                    </p>
                  </div>
                  <button
                    onClick={() => setDetailModal(null)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <span className="text-slate-400 block">Integrity Status</span>
                    <div className="mt-1">
                      <StatusBadge value={detailModal.file.status} />
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <span className="text-slate-400 block">Uploaded By</span>
                    <span className="font-semibold text-white">
                      {detailModal.file.uploadedBy?.name}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-xl bg-[#050a18] border border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-slate-400 font-semibold">Protected Original Hash (SHA-256)</span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(detailModal.file.originalHash);
                          toast.info('Original hash copied.');
                        }}
                        className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </button>
                    </div>
                    <p className="font-mono text-emerald-300 break-all">
                      {detailModal.file.originalHash}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#050a18] border border-slate-800">
                    <span className="text-slate-400 font-semibold block mb-1">Current Hash</span>
                    <p className="font-mono text-sky-300 break-all">
                      {detailModal.file.currentHash}
                    </p>
                  </div>
                </div>

                {detailModal.file.isDeleted && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                    <strong>Deleted Audit Record:</strong> Removed on{' '}
                    {formatDate(detailModal.file.deletedAt)} by{' '}
                    {detailModal.file.deletedBy?.name || 'Operator'}.
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-bold uppercase text-slate-400 mb-2">
                    Recent Verification Checks
                  </h4>
                  {detailModal.verifications.length === 0 ? (
                    <p className="text-xs text-slate-500">No verification checks yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-44 overflow-y-auto">
                      {detailModal.verifications.map((v) => (
                        <div
                          key={v._id}
                          className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs"
                        >
                          <div>
                            <StatusBadge value={v.status} />
                            <span className="ml-2 text-slate-300">{v.source}</span>
                          </div>
                          <span className="text-slate-400">{formatDate(v.verifiedAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Protected File"
        message={`Are you sure you want to delete "${deleteTarget?.originalName}"? The physical file will be removed from storage while keeping its deletion audit history.`}
        confirmLabel="Delete File"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default FileManagementPage;
