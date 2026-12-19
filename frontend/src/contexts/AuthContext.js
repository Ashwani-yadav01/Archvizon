'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import authService from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // Hydrate user on mount via HttpOnly session cookie
  useEffect(() => {
    let active = true;
    const hydrateUser = async () => {
      try {
        const currentUser = await authService.getCurrentUser();
        if (active) setUser(currentUser);
      } catch (error) {
        if (active) setUser(null);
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
      return data.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    router.push('/login');
  }, [router]);

  const contextValue = useMemo(
    () => ({
      user,
      token: null,
      role: user?.role || null,
      accountType: user?.accountType || 'FIRM',
      isFirm: true,
      isAuthenticated: !!user,
      isLoading,
      login,
      registerFirm,
      logout
    }),
    [user, isLoading, login, registerFirm, logout]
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
