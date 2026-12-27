import { createContext, useContext, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('phonehub_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('phonehub_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('phonehub_token')));

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let mounted = true;
    axiosClient
      .get('/users/me')
      .then((res) => {
        if (mounted) {
          setUser(res.data);
          localStorage.setItem('phonehub_user', JSON.stringify(res.data));
        }
      })
      .catch(() => {
        if (mounted) {
          setUser(null);
          setToken(null);
          localStorage.removeItem('phonehub_token');
          localStorage.removeItem('phonehub_user');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [token]);

  const persistSession = (authData) => {
    setToken(authData.token);
    setUser(authData.user);
    localStorage.setItem('phonehub_token', authData.token);
    localStorage.setItem('phonehub_user', JSON.stringify(authData.user));
  };

  const login = async (email, password) => {
    const res = await axiosClient.post('/auth/login', { email, password });
    persistSession(res.data);
    return res.data;
  };

  const register = async (payload) => {
    const res = await axiosClient.post('/auth/register', payload);
    if (res.data?.token) {
      persistSession(res.data);
    }
    return res.data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('phonehub_token');
    localStorage.removeItem('phonehub_user');
  };

  const updateLocalUser = (nextUser) => {
    setUser(nextUser);
    localStorage.setItem('phonehub_user', JSON.stringify(nextUser));
  };

  const isAuthenticated = Boolean(token && user);
  const isSuperAdmin = user?.role === 'ROLE_SUPER_ADMIN' || user?.role === 'ROLE_ADMIN';
  const isStaff = user?.role === 'ROLE_STAFF';
  const isAdmin = isSuperAdmin || isStaff;
  const roleLabel = isSuperAdmin ? 'Super Admin' : isStaff ? 'Nhân viên (Staff)' : 'Khách hàng';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated,
        isAdmin,
        isSuperAdmin,
        isStaff,
        roleLabel,
        login,
        register,
        completeSession: persistSession,
        logout,
        updateLocalUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
