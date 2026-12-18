'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import authService from '../services/authService';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // Hydrate user on mount
  useEffect(() => {
    let active = true;
    const hydrateUser = async () => {
      const storedToken = api.getToken();
      if (!storedToken) {
        if (active) setIsLoading(false);
        return;
      }

      if (active) setTokenState(storedToken);
      try {
        const currentUser = await authService.getCurrentUser();
        if (active) setUser(currentUser);
      } catch (error) {
        console.error('Failed to authenticate stored session:', error.message);
        api.setToken(null);
        if (active) {
          setTokenState(null);
          setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    hydrateUser();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    setIsLoading(true);
    try {
      const data = await authService.login({ email, password });
      setUser(data.user);
      setTokenState(data.token);
      return data.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const registerFirm = useCallback(async (formData) => {
    setIsLoading(true);
    try {
      const data = await authService.registerFirm(formData);
      setUser(data.user);
      setTokenState(data.token);
      return data.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
    setTokenState(null);
    router.push('/login');
  }, [router]);

  const contextValue = useMemo(
    () => ({
      user,
      token,
      role: user?.role || null,
      accountType: 'FIRM',
      isFirm: true,
      isAuthenticated: !!user,
      isLoading,
      login,
      registerFirm,
      logout
    }),
    [user, token, isLoading, login, registerFirm, logout]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
