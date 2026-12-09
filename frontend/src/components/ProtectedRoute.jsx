import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';

const ProtectedRoute = ({ children, allowedRoles = null }) => {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050a18]">
        <LoadingSpinner label="Verifying security session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="glass-card p-8 max-w-lg mx-auto mt-12 text-center border-red-500/30">
        <h2 className="text-xl font-bold text-red-400 mb-2">Administrator Access Required</h2>
        <p className="text-sm text-slate-300 mb-4">
          Your current role (<span className="uppercase font-semibold text-sky-400">{user.role}</span>) does not have permission to access this module.
        </p>
        <Navigate to="/dashboard" replace={false} />
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
