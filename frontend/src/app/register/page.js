'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';
import {
  Layers,
  ArrowRight,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Building2,
  ShieldCheck,
  Briefcase
} from 'lucide-react';

export default function RegisterPage() {
  const [firmForm, setFirmForm] = useState({
    accountRole: 'PROJECT_MANAGER',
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
  const { registerFirm, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isLoading, isAuthenticated, router]);

  const handleFirmChange = (e) => {
    setFirmForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const selectRole = (accountRole) => {
    setFirmForm((prev) => ({
      ...prev,
      accountRole,
      organizationType:
        accountRole === 'PROJECT_MANAGER' ? 'OTHER' : 'DEVELOPER'
    }));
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

    if (!firmForm.firmName.trim()) {
      setError('Studio or firm name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      await registerFirm({
        accountRole: firmForm.accountRole,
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
      setError(err?.response?.data?.message || err.message || 'Workspace registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isStudio = firmForm.accountRole === 'PROJECT_MANAGER';

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl w-full space-y-6 arch-card p-6 sm:p-10 shadow-xl">
        {/* Header */}
        <div className="text-center">
          <div className="w-12 h-12 rounded-xl bg-sky-600 flex items-center justify-center text-white mx-auto shadow-lg mb-3">
            <Layers className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Create Your Archvizon Workspace
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
            Stop uncontrolled revisions and unpaid extra work — manage agreements, client review links, pinned feedback, and change orders in one isolated studio workspace.
          </p>
        </div>

        {/* Account Type Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
            Choose Workspace Role
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => selectRole('PROJECT_MANAGER')}
              className={`p-3.5 rounded-xl border text-left transition ${
                isStudio
                  ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-500 ring-1 ring-sky-500/40'
                  : 'bg-white dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-sky-500" />
                  Visualization Studio
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-600 text-white">
                  Recommended
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                Define agreements, share client review links, classify pins, issue change orders &amp; manage 3D artists.
              </p>
            </button>

            <button
              type="button"
              onClick={() => selectRole('FIRM_OWNER')}
              className={`p-3.5 rounded-xl border text-left transition ${
                !isStudio
                  ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-500 ring-1 ring-sky-500/40'
                  : 'bg-white dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Client / Developer Firm
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                Submit project briefs, review renders, approve change orders &amp; download approved final files.
              </p>
            </button>
          </div>
        </div>

        {/* Explainer Banner */}
        <div className="p-3 bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 rounded-xl text-sky-900 dark:text-sky-200 text-xs flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed text-[11px]">
            <strong>Private Multi-Tenant Workspace:</strong> Your projects, agreements, renders, and client review links are strictly isolated to your studio. Clients you share a <code className="font-mono">/review/[token]</code> link with don&apos;t even need to sign up.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleFirmSubmit}>
          <div className="space-y-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              1. {isStudio ? 'Studio Details' : 'Firm & Practice Details'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="firmName">
                  {isStudio ? 'Visualization Studio Name *' : 'Firm / Company Name *'}
                </label>
                <input
                  id="firmName"
                  name="firmName"
                  type="text"
                  required
                  value={firmForm.firmName}
                  onChange={handleFirmChange}
                  placeholder={isStudio ? 'e.g. XYZ Visualizations' : 'e.g. ABC Developers'}
                  className="arch-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="organizationType">
                  Organization Type
                </label>
                <select
                  id="organizationType"
                  name="organizationType"
                  value={firmForm.organizationType}
                  onChange={handleFirmChange}
                  className="arch-input text-xs"
                >
                  <option value="OTHER">3D Visualization Studio</option>
                  <option value="ARCHITECTURAL_FIRM">Architectural Practice / Firm</option>
                  <option value="DEVELOPER">Real Estate Developer</option>
                  <option value="INTERIOR_STUDIO">Interior Design Studio</option>
                  <option value="MARKETING_AGENCY">Property Marketing Agency</option>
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

          <div className="space-y-3 pt-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
              2. {isStudio ? 'Studio Lead Account' : 'Firm Owner Account'}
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
                {isStudio ? 'Create Visualization Studio Workspace' : 'Register Client Firm Workspace'}
                <ArrowRight className="w-4 h-4" />
              </span>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 text-center text-xs text-slate-600 dark:text-slate-400">
          Already registered or provisioned by your studio?{' '}
          <Link href="/login" className="text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 font-medium">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
