'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';
import authService from '../../services/authService';
import {
  Layers,
  ArrowRight,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Building2
} from 'lucide-react';

export default function RegisterPage() {
  const [firmForm, setFirmForm] = useState({
    firmName: '',
    organizationType: 'OTHER',
    city: '',
    country: '',
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [clientInviteToken, setClientInviteToken] = useState('');
  const { registerFirm, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const token = sp.get('clientInvite');
      if (token) setClientInviteToken(token);
    }
  }, []);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isLoading, isAuthenticated, router]);

  const handleFirmChange = (e) => {
    setFirmForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFirmSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (firmForm.password !== firmForm.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (firmForm.password.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    if (clientInviteToken) {
      setIsSubmitting(true);
      try {
        const res = await authService.acceptClientInvite({
          token: clientInviteToken,
          name: firmForm.name.trim(),
          password: firmForm.password
        });
        window.location.href = res?.projectId ? `/projects/${res.projectId}` : '/dashboard';
      } catch (err) {
        setError(err?.message || 'Unable to accept client invitation.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!firmForm.firmName.trim()) {
      setError('Visualization studio name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      await registerFirm({
        accountRole: 'FIRM_OWNER',
        firmName: firmForm.firmName.trim(),
        organizationType: firmForm.organizationType,
        city: firmForm.city.trim(),
        country: firmForm.country.trim(),
        name: firmForm.name.trim(),
        email: firmForm.email.trim(),
        phone: firmForm.phone.trim(),
        password: firmForm.password
      });
      router.push('/dashboard');
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Studio workspace registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl w-full space-y-6 arch-card p-6 sm:p-10 shadow-xl">
        {/* Header */}
        <div className="text-center">
          <div className="w-12 h-12 rounded-xl bg-sky-600 flex items-center justify-center text-white mx-auto shadow-lg mb-3">
            <Layers className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {clientInviteToken ? 'Accept Client Project Invite' : 'Create Your Studio Workspace'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
            {clientInviteToken
              ? 'Set your name and password to access your invited architectural visualization project.'
              : 'Stop uncontrolled revisions and unpaid extra work — manage agreements, client review links, pinned feedback, and change orders in one visualization studio workspace.'}
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleFirmSubmit}>
          {!clientInviteToken && (
          <div className="space-y-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              1. Visualization Studio Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="firmName">
                  Visualization Studio Name *
                </label>
                <input
                  id="firmName"
                  name="firmName"
                  type="text"
                  required
                  value={firmForm.firmName}
                  onChange={handleFirmChange}
                  placeholder="e.g. XYZ Visualizations"
                  className="arch-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="organizationType">
                  Studio Type
                </label>
                <select
                  id="organizationType"
                  name="organizationType"
                  value={firmForm.organizationType}
                  onChange={handleFirmChange}
                  className="arch-input text-xs"
                >
                  <option value="OTHER">3D Visualization Studio</option>
                  <option value="ARCHITECTURAL_FIRM">Architectural Practice / Studio</option>
                  <option value="INTERIOR_STUDIO">Interior Design Studio</option>
                  <option value="MARKETING_AGENCY">Property Marketing Studio</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="city">
                  City (Optional)
                </label>
                <input
                  id="city"
                  name="city"
                  type="text"
                  value={firmForm.city}
                  onChange={handleFirmChange}
                  placeholder="Gorakhpur / Mumbai / Bengaluru"
                  className="arch-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="country">
                  Country (Optional)
                </label>
                <input
                  id="country"
                  name="country"
                  type="text"
                  value={firmForm.country}
                  onChange={handleFirmChange}
                  placeholder="India"
                  className="arch-input"
                />
              </div>
            </div>
          </div>
          )}

          <div className="space-y-3 pt-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
              {clientInviteToken ? 'Client Account Details' : '2. Studio Lead Account'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="ownerName">
                  Full Name *
                </label>
                <input
                  id="ownerName"
                  name="name"
                  type="text"
                  required
                  value={firmForm.name}
                  onChange={handleFirmChange}
                  placeholder="Priya Verma"
                  className="arch-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="firmPhone">
                  Contact Phone (Optional)
                </label>
                <input
                  id="firmPhone"
                  name="phone"
                  type="tel"
                  value={firmForm.phone}
                  onChange={handleFirmChange}
                  placeholder="+91 98765 43210"
                  className="arch-input"
                />
              </div>
            </div>

            {!clientInviteToken && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="ownerEmail">
                Work Email *
              </label>
              <input
                id="ownerEmail"
                name="email"
                type="email"
                required
                value={firmForm.email}
                onChange={handleFirmChange}
                placeholder="you@yourstudio.com"
                className="arch-input"
              />
            </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="firmPassword">
                  Password * (min. 8 chars)
                </label>
                <div className="relative">
                  <input
                    id="firmPassword"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={firmForm.password}
                    onChange={handleFirmChange}
                    placeholder="••••••••"
                    className="arch-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="firmConfirmPassword">
                  Confirm Password *
                </label>
                <div className="relative">
                  <input
                    id="firmConfirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={firmForm.confirmPassword}
                    onChange={handleFirmChange}
                    placeholder="••••••••"
                    className="arch-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full arch-button-primary mt-4"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating Studio Workspace...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                {clientInviteToken ? 'Accept Invite & Open Project' : 'Create Visualization Studio Workspace'}
                <ArrowRight className="w-4 h-4" />
              </span>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 text-center text-xs text-slate-600 dark:text-slate-400">
          Already registered?{' '}
          <Link href="/login" className="text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 font-medium">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
