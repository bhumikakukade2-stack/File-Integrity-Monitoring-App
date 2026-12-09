import { Loader2 } from 'lucide-react';

const LoadingSpinner = ({ label = 'Loading security data...', fullHeight = false }) => (
  <div
    className={`flex flex-col items-center justify-center gap-3 text-slate-400 ${
      fullHeight ? 'min-h-[360px]' : 'py-10'
    }`}
  >
    <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
    <p className="text-sm font-medium">{label}</p>
  </div>
);

export default LoadingSpinner;
