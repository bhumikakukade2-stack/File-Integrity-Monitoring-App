import { useEffect, useState } from 'react';
import {
  FileCheck2,
  ShieldCheck,
  ShieldAlert,
  Upload,
  ScanLine,
  Clock,
} from 'lucide-react';
import { fileApi, verificationApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { formatDate, getErrorMessage, truncateHash } from '../utils/formatters';

const FileVerificationPage = () => {
  const toast = useToast();
  const [files, setFiles] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [compareFile, setCompareFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);

  const loadData = async () => {
    try {
      const [filesRes, histRes] = await Promise.all([
        fileApi.list({ includeDeleted: 'false' }),
        verificationApi.history(),
      ]);
      const list = filesRes.data.files || [];
      setFiles(list);
      if (list.length > 0 && !selectedFileId) {
        setSelectedFileId(list[0]._id);
      }
      setHistory(histRes.data.history || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load verification data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCompareUpload = async (e) => {
    e.preventDefault();
    if (!selectedFileId) {
      toast.error('Please select a registered file to compare against.');
      return;
    }
    if (!compareFile) {
      toast.error('Please choose a file to compute and compare its SHA-256 hash.');
      return;
    }

    setVerifying(true);
    try {
      const formData = new FormData();
      formData.append('fileId', selectedFileId);
      formData.append('mode', 'UPLOAD_COMPARISON');
      formData.append('file', compareFile);

      const res = await verificationApi.verify(formData);
      setResult(res.data.result);
      if (res.data.result.status === 'VERIFIED') {
        toast.success('VERIFIED: File SHA-256 matches the protected baseline.');
      } else {
        toast.warning('MODIFIED: File SHA-256 does NOT match the protected baseline!');
      }
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Verification failed.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyStored = async () => {
    if (!selectedFileId) {
      toast.error('Please select a registered file.');
      return;
    }
    setVerifying(true);
    try {
      const res = await verificationApi.verifyStored(selectedFileId);
      setResult(res.data.result);
      if (res.data.result.status === 'VERIFIED') {
        toast.success('Stored file integrity VERIFIED.');
      } else {
        toast.error(`Stored file check returned ${res.data.result.status}!`);
      }
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading verification engine..." fullHeight />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">SHA-256 File Integrity Verification</h2>
        <p className="text-sm text-slate-400">
          Compare a local copy or verify the server-stored copy against its immutable SHA-256 baseline.
        </p>
      </div>

      {/* Verification Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCompareUpload} className="glass-card p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="w-5 h-5 text-sky-400" />
            <h3 className="text-base font-bold text-white">Verify File Hash</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              1. Select Registered Baseline File
            </label>
            <select
              value={selectedFileId}
              onChange={(e) => setSelectedFileId(e.target.value)}
              className="cyber-input"
              disabled={files.length === 0}
            >
              {files.length === 0 && <option value="">No uploaded files available</option>}
              {files.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.originalName} ({f.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              2. Upload File Copy for SHA-256 Comparison
            </label>
            <input
              type="file"
              accept=".pdf,.docx,.txt,.jpg,.jpeg,.png"
              onChange={(e) => setCompareFile(e.target.files?.[0] || null)}
              className="cyber-input file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600/20 file:text-sky-300 file:text-xs file:font-semibold hover:file:bg-blue-600/30"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="submit"
              disabled={verifying || !selectedFileId || !compareFile}
              className="cyber-btn-primary flex-1"
            >
              <Upload className="w-4 h-4" />
              {verifying ? 'Calculating SHA-256...' : 'Compare Uploaded File'}
            </button>
            <button
              type="button"
              onClick={handleVerifyStored}
              disabled={verifying || !selectedFileId}
              className="cyber-btn-secondary"
              title="Re-hash the copy stored on the server"
            >
              <ScanLine className="w-4 h-4" />
              Verify Stored Copy
            </button>
          </div>
        </form>

        {/* Live Result Panel */}
        <div className="glass-card p-6 flex flex-col justify-center">
          {!result ? (
            <EmptyState
              icon={ShieldCheck}
              title="Ready for Cryptographic Comparison"
              description="Select a baseline file and upload a copy (or click Verify Stored Copy) to compute real SHA-256 digests."
            />
          ) : (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border flex items-center justify-between ${
                  result.status === 'VERIFIED'
                    ? 'bg-emerald-500/15 border-emerald-500/40'
                    : 'bg-red-500/15 border-red-500/40'
                }`}
              >
                <div className="flex items-center gap-3">
                  {result.status === 'VERIFIED' ? (
                    <ShieldCheck className="w-8 h-8 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="w-8 h-8 text-red-400" />
                  )}
                  <div>
                    <p className="text-xs uppercase tracking-wider font-semibold text-slate-300">
                      Integrity Verdict
                    </p>
                    <h4
                      className={`text-2xl font-extrabold ${
                        result.status === 'VERIFIED' ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {result.status}
                    </h4>
                  </div>
                </div>
                <div className="text-right text-xs text-slate-300">
                  <span className="flex items-center gap-1 justify-end text-slate-400">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDate(result.verifiedAt)}
                  </span>
                  <p className="mt-1 font-medium">{result.file?.originalName}</p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#050a18] border border-slate-800">
                  <span className="text-slate-400 font-semibold block mb-1">
                    Protected Original Hash (SHA-256)
                  </span>
                  <p className="font-mono text-emerald-300 break-all">{result.originalHash}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#050a18] border border-slate-800">
                  <span className="text-slate-400 font-semibold block mb-1">
                    Computed Current Hash (SHA-256)
                  </span>
                  <p
                    className={`font-mono break-all ${
                      result.status === 'VERIFIED' ? 'text-sky-300' : 'text-red-300'
                    }`}
                  >
                    {result.currentHash}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-300">{result.notes}</p>
            </div>
          )}
        </div>
      </div>

      {/* Verification History Table */}
      <div className="glass-card p-6">
        <h3 className="text-base font-bold text-white mb-4">Verification Audit History</h3>
        {history.length === 0 ? (
          <EmptyState
            title="No Verifications Recorded"
            description="Verification results are saved automatically in MongoDB after every check."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <th className="py-3 px-3">File</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Original Hash</th>
                  <th className="py-3 px-3">Actual Hash</th>
                  <th className="py-3 px-3">Source</th>
                  <th className="py-3 px-3">Verified By</th>
                  <th className="py-3 px-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {history.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-3 font-medium text-white">
                      {item.file?.originalName || 'Deleted File'}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge value={item.status} />
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300">
                      {truncateHash(item.expectedHash)}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-300">
                      {truncateHash(item.actualHash)}
                    </td>
                    <td className="py-3 px-3 text-slate-400">{item.source}</td>
                    <td className="py-3 px-3 text-slate-300">
                      {item.verifiedBy?.name || 'System'}
                    </td>
                    <td className="py-3 px-3 text-slate-400">{formatDate(item.verifiedAt)}</td>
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

export default FileVerificationPage;
