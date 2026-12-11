import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { authApi, TOKEN_STORAGE_KEY } from '../services/apiClient';
import { socket } from '../services/socketClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await authApi.me();
      setUser(res.user);
      if (res.user?.id) {
        socket.emit('subscribe:user', res.user.id);
      }
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
    setUser(res.user);
    if (res.user?.id) {
      socket.emit('subscribe:user', res.user.id);
    }
    return res.user;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
    setUser(res.user);
    if (res.user?.id) {
      socket.emit('subscribe:user', res.user.id);
    }
    return res.user;
  };

  const updateProfile = async (payload) => {
    const res = await authApi.updateProfile(payload);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        updateProfile,
        logout,
        refreshUser: loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
