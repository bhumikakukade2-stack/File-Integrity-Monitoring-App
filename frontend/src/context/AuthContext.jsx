import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('aegisfim_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('aegisfim_token');
    localStorage.removeItem('aegisfim_user');
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('aegisfim_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await authApi.me();
      setUser(res.data.user);
      localStorage.setItem('aegisfim_user', JSON.stringify(res.data.user));
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
    const onUnauthorized = () => clearSession();
    window.addEventListener('aegisfim:unauthorized', onUnauthorized);
    return () => window.removeEventListener('aegisfim:unauthorized', onUnauthorized);
  }, [refreshUser, clearSession]);

  const login = async (email, password) => {
    const res = await authApi.login({ email, password });
    localStorage.setItem('aegisfim_token', res.data.token);
    localStorage.setItem('aegisfim_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    localStorage.setItem('aegisfim_token', res.data.token);
    localStorage.setItem('aegisfim_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      if (localStorage.getItem('aegisfim_token')) {
        await authApi.logout();
      }
    } catch {
      // Proceed with local session termination even if API fails
    } finally {
      clearSession();
    }
  };

  const updateUserLocal = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('aegisfim_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
