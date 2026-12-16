import { useCallback, useEffect, useState } from 'react';
import * as authService from '../services/authService';
import { AuthContext } from './authContextInstance';

const TOKEN_KEY = 'darshanease_token';
const USER_KEY = 'darshanease_user';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeToken = localStorage.getItem(TOKEN_KEY);
    if (!activeToken) {
      setLoading(false);
      return null;
    }

    try {
      const freshUser = await authService.fetchMyProfile();
      localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
      setUser(freshUser);
      return freshUser;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    let active = true;
    if (!token) return undefined;

    (async () => {
      try {
        const freshUser = await authService.fetchMyProfile();
        if (!active) return;
        localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
        setUser(freshUser);
      } catch {
        if (active) logout();
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [token, logout]);

  const login = async (credentials) => {
    const result = await authService.loginUser(credentials);
    persistSession(result.token, result.user);
    return result.user;
  };

  const register = async (payload) => {
    const result = await authService.registerUser(payload);
    persistSession(result.token, result.user);
    return result.user;
  };

  const updateUser = (updatedUser) => {
    localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshProfile,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
