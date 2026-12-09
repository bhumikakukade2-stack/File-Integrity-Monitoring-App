import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  Copy,
  ShieldCheck,
  X,
  AlertCircle,
} from 'lucide-react';
import { fileApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatBytes, formatDate, getErrorMessage } from '../utils/formatters';

const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.jpg', '.jpeg', '.png'];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

const FileUploadPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const inputRef = useRef(null);

  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [description, setDescription] = useState('');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [uploadedResult, setUploadedResult] = useState(null);

  const validateAndSelect = (file) => {
    setError('');
    setUploadedResult(null);
    if (!file) return;

    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      const msg = 'Unsupported file type. Allowed formats: PDF, DOCX, TXT, JPG, PNG.';
      setError(msg);
      toast.error(msg);
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      const msg = `File exceeds maximum allowed size of ${formatBytes(MAX_SIZE_BYTES)}.`;
      setError(msg);
      toast.error(msg);
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    validateAndSelect(file);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a file before uploading.');
      return;
    }

    setUploading(true);
    setProgress(0);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (description.trim()) formData.append('description', description.trim());

      const res = await fileApi.upload(formData, (evt) => {
        if (evt.total) {
          setProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      });

      setUploadedResult(res.data.file);
      setSelectedFile(null);
      setDescription('');
      toast.success('File uploaded and SHA-256 baseline hash secured in MongoDB.');
    } catch (err) {
      const msg = getErrorMessage(err, 'File upload failed.');
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const copyHash = (hash) => {
    navigator.clipboard.writeText(hash);
    toast.info('SHA-256 hash copied to clipboard.');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Protected File Upload & Baseline Hashing</h2>
        <p className="text-sm text-slate-400">
          Upload critical files to generate a genuine server-side SHA-256 cryptographic baseline in MongoDB.
        </p>
      </div>

      <form onSubmit={handleUpload} className="glass-card p-6 sm:p-8 space-y-6">
        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer border-2 border-dashed rounded-2xl p-10 text-center transition-all ${
            dragOver
              ? 'border-sky-400 bg-blue-500/10'
              : 'border-slate-700 hover:border-blue-500/60 bg-[#060d1f]/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,.jpg,.jpeg,.png"
            onChange={(e) => validateAndSelect(e.target.files?.[0])}
            className="hidden"
          />
          <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-sky-400 mb-4">
            <UploadCloud className="w-7 h-7" />
          </div>
          <p className="text-base font-semibold text-white">
            Drag & drop your file here, or <span className="text-sky-400">browse computer</span>
          </p>
          <p className="text-xs text-slate-400 mt-2">
            Supported: PDF, DOCX, TXT, JPG, PNG • Max 10 MB (configurable in Settings)
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/35 flex items-center gap-2.5 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Selected File Preview */}
        {selectedFile && (
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-700 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center text-sky-400 shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{selectedFile.name}</p>
                <p className="text-xs text-slate-400">{formatBytes(selectedFile.size)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              className="text-slate-400 hover:text-red-400"
              aria-label="Remove selected file"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Security Notes / Description (Optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., Production firewall configuration baseline"
            className="cyber-input"
            maxLength={300}
          />
        </div>

        {uploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-sky-300 font-medium">
              <span>Uploading & Computing SHA-256...</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-sky-400 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="submit"
            disabled={!selectedFile || uploading}
            className="cyber-btn-primary px-6 py-3"
          >
            <ShieldCheck className="w-4 h-4" />
            {uploading ? 'Securing File...' : 'Upload & Generate SHA-256 Baseline'}
          </button>
        </div>
      </form>

      {/* Success Result Card */}
      {uploadedResult && (
        <div className="glass-card p-6 border-emerald-500/35 bg-emerald-950/20 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              <div>
                <h3 className="text-base font-bold text-white">Baseline Recorded Successfully</h3>
                <p className="text-xs text-emerald-300">
                  Original SHA-256 hash is locked in MongoDB and protected against editing.
                </p>
              </div>
            </div>
            <button onClick={() => navigate('/files')} className="cyber-btn-secondary text-xs">
              View in File Management
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">File Name</span>
              <span className="font-semibold text-white">{uploadedResult.originalName}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">Size</span>
              <span className="font-semibold text-white">{formatBytes(uploadedResult.size)}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <span className="text-slate-400 block">Timestamp</span>
              <span className="font-semibold text-white">{formatDate(uploadedResult.createdAt)}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#050a18] border border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                Protected SHA-256 Hash
              </span>
              <p className="font-mono text-xs text-sky-300 break-all mt-0.5">
                {uploadedResult.originalHash}
              </p>
            </div>
            <button
              onClick={() => copyHash(uploadedResult.originalHash)}
              className="cyber-btn-secondary px-3 py-2 shrink-0"
              title="Copy SHA-256"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUploadPage;
