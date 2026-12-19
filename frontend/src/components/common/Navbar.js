'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../contexts/AuthContext';
import authService from '../../services/authService';
import StatusBadge from './StatusBadge';
import ThemeToggle from './ThemeToggle';
import NotificationBell from '../notifications/NotificationBell';
import { Layers, LogOut, LayoutDashboard, MailWarning } from 'lucide-react';

export default function Navbar() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [resending, setResending] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState('');

  const handleResendVerification = async () => {
    try {
      setResending(true);
      await authService.resendVerification();
      setVerifyMessage('Verification email sent. Please check your inbox.');
    } catch (err) {
      setVerifyMessage(err?.message || 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <nav className="border-b border-slate-200 bg-white/90 dark:border-slate-800 dark:bg-slate-950/80 backdrop-blur-md sticky top-0 z-50 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Logo */}
          <Link href={isAuthenticated ? "/dashboard" : "/"} className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-lg bg-sky-600 flex items-center justify-center text-white shadow-md group-hover:bg-sky-500 transition-colors">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-wider text-slate-900 dark:text-white">ARCHVIZON</span>
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-mono tracking-widest uppercase">
                Visualization Platform
              </span>
            </div>
          </Link>

          {/* Right Navigation */}
          <div className="flex items-center gap-3 sm:gap-4">
            <ThemeToggle />

            {isLoading ? (
              <div className="w-40 sm:w-52 h-8 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            ) : isAuthenticated ? (
              <div className="flex items-center gap-3 sm:gap-4">
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>

                <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />

                <NotificationBell />

                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-300 dark:bg-slate-800 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 text-xs font-semibold">
                    {user?.name ? user.name[0].toUpperCase() : 'U'}
                  </div>
                  <div className="hidden sm:block text-left">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{user?.name}</p>
                      {user?.organization && (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          &bull; {user.organization}
                        </span>
                      )}
                    </div>
                    <StatusBadge
                      status={user?.role}
                      label={user?.role === 'FIRM_OWNER' ? 'Firm Owner' : undefined}
                    />
                  </div>
                </div>

                <button
                  onClick={logout}
                  className="p-2 text-slate-500 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-400 transition-colors"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 sm:gap-3">
                <Link
                  href="/login"
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors px-3 py-1.5"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="arch-button-primary text-xs !py-2 !px-4"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {isAuthenticated && user?.isEmailVerified === false && (
        <div className="bg-amber-950/90 border-t border-amber-800/70 px-4 py-2 text-xs text-amber-200">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <MailWarning className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Please verify your email address ({user.email}) to ensure uninterrupted notifications.</span>
              {verifyMessage && <span className="text-emerald-300 font-medium">{verifyMessage}</span>}
            </span>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resending}
              className="px-2.5 py-1 rounded bg-amber-800/60 hover:bg-amber-700/70 text-amber-100 font-medium transition disabled:opacity-50"
            >
              {resending ? 'Sending...' : 'Resend verification'}
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
