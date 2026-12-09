import { ShieldAlert } from 'lucide-react';

const EmptyState = ({ icon: Icon = ShieldAlert, title, description, action = null }) => (
  <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-slate-800 rounded-2xl bg-[#070e20]/50">
    <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3">
      <Icon className="w-6 h-6" />
    </div>
    <h3 className="text-base font-semibold text-slate-200 mb-1">{title}</h3>
    <p className="text-sm text-slate-400 max-w-md mb-4">{description}</p>
    {action}
  </div>
);

export default EmptyState;
