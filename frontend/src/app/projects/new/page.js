'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../../../contexts/AuthContext';
import {
  ArrowLeft,
  FileCheck2,
  ArrowRight,
  AlertTriangle,
  Loader2,
  IndianRupee,
  ShieldCheck
} from 'lucide-react';
import projectService from '../../../services/projectService';

export default function NewProjectPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    } else if (!isLoading && isAuthenticated && user && !['FIRM_OWNER', 'ADMIN'].includes(user.role)) {
      router.push('/dashboard');
    }
  }, [isLoading, isAuthenticated, user, router]);

  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [propertyType, setPropertyType] = useState('RESIDENTIAL');
  const [locationCity, setLocationCity] = useState('');
  const [locationCountry, setLocationCountry] = useState('');
  const [deadline, setDeadline] = useState('');
  const [description, setDescription] = useState('');

  // Original Project Agreement & Scope Baseline
  const [currency, setCurrency] = useState('INR');
  const [budget, setBudget] = useState('50000');
  const [includedRevisionRounds, setIncludedRevisionRounds] = useState('3');
  const [extraCameraAnglePrice, setExtraCameraAnglePrice] = useState('3000');
  const [agreedDeliverablesSummary, setAgreedDeliverablesSummary] = useState('');
  const [majorChangePolicy, setMajorChangePolicy] = useState(
    'Structural layout modifications, facade redesigns, or additional camera angles outside the agreed list require an approved Change Order before production begins.'
  );
  const [scopeRulesText, setScopeRulesText] = useState(
    'Minor lighting, color, and material tweaks are included within revision rounds.\nAdditional camera angles are billed at the agreed extra angle rate.\nMajor architectural changes after v1 preview trigger a Change Order.'
  );

  const [selectedServices, setSelectedServices] = useState({
    CGI_RENDERING: true,
    VIRTUAL_STAGING: false,
    VIRTUAL_WALKTHROUGH: false
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a project name.');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const services = [];
      if (selectedServices.CGI_RENDERING) {
        services.push({
          serviceType: 'CGI_RENDERING',
          requirements: { cameraViews: ['EXTERIOR', 'INTERIOR'] },
          outputSpecifications: { resolution: '4K' }
        });
      }
      if (selectedServices.VIRTUAL_STAGING) {
        services.push({
          serviceType: 'VIRTUAL_STAGING',
          requirements: { roomType: 'LIVING_ROOM' },
          stylePreferences: { designStyle: 'MODERN' }
        });
      }
      if (selectedServices.VIRTUAL_WALKTHROUGH) {
        services.push({
          serviceType: 'VIRTUAL_WALKTHROUGH',
          requirements: { expectedOutputType: 'VIDEO' }
        });
      }

      if (services.length === 0) {
        services.push({
          serviceType: 'CGI_RENDERING',
          requirements: { cameraViews: ['EXTERIOR'] },
          outputSpecifications: { resolution: '4K' }
        });
      }

      const scopeRules = scopeRulesText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean);

      const payload = {
        name: name.trim(),
        description: description.trim() || `Architectural visualization project for ${name.trim()}.`,
        propertyType,
        location: {
          city: locationCity.trim(),
          country: locationCountry.trim()
        },
        ...(deadline ? { deadline } : {}),
        agreement: {
          clientName: clientName.trim(),
          currency,
          budget: Math.max(0, Number(budget) || 0),
          includedRevisionRounds: Math.max(0, parseInt(includedRevisionRounds, 10) || 0),
          extraCameraAnglePrice: Math.max(0, Number(extraCameraAnglePrice) || 0),
          agreedDeliverablesSummary: agreedDeliverablesSummary.trim(),
          majorChangePolicy: majorChangePolicy.trim(),
          scopeRules
        },
        services
      };

      const data = await projectService.createProject(payload);
      if (data?.project?._id) {
        router.push(`/projects/${data.project._id}`);
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      console.error('Failed to create project:', err);
      setError(err?.response?.data?.message || err.message || 'Failed to create project. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-6">
      {/* Top Header */}
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Dashboard</span>
        </Link>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-600 flex items-center justify-center text-white shadow-md">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Create Project &amp; Original Agreement
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Lock in deliverables, budget, included revision rounds, and out-of-scope rules before production starts.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-3">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleCreate} className="space-y-8">
        {/* Step 1: Project & Client Details */}
        <div className="arch-card p-6 space-y-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 font-mono pb-2 border-b border-slate-200 dark:border-slate-800">
            1. Project &amp; Client Details
          </label>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Project Name <span className="text-rose-500 dark:text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Luxury Apartment, Gorakhpur"
                  className="arch-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Client / Developer Name
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g., ABC Developers"
                  className="arch-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Property Type</label>
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="arch-input"
                >
                  <option value="RESIDENTIAL">Residential (Apartment, Villa, House)</option>
                  <option value="COMMERCIAL">Commercial (Office, Retail)</option>
                  <option value="MIXED_USE">Mixed-Use Complex</option>
                  <option value="HOSPITALITY">Hospitality (Hotel, Lounge)</option>
                  <option value="INDUSTRIAL">Industrial / Warehouse</option>
                  <option value="OTHER">Other Architectural Project</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Location (Optional)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={locationCity}
                    onChange={(e) => setLocationCity(e.target.value)}
                    placeholder="City"
                    className="arch-input text-xs"
                  />
                  <input
                    type="text"
                    value={locationCountry}
                    onChange={(e) => setLocationCountry(e.target.value)}
                    placeholder="Country"
                    className="arch-input text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Target Deadline</label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="arch-input text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Project Brief / Notes (Optional)</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Key architectural highlights, target styling, lighting mood, or CAD references..."
                className="arch-input text-xs"
              />
            </div>
          </div>
        </div>

        {/* Step 2: Original Project Agreement & Scope Protection */}
        <div className="arch-card p-6 space-y-5 border border-sky-500/30">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400 font-mono flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              2. Original Project Agreement &amp; Scope Rules
            </label>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
              Scope Baseline
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="arch-input text-xs"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="AED">AED</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                <IndianRupee className="w-3 h-3 text-emerald-500" />
                Agreed Budget
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="50000"
                className="arch-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Included Revision Rounds
              </label>
              <input
                type="number"
                min="0"
                max="50"
                value={includedRevisionRounds}
                onChange={(e) => setIncludedRevisionRounds(e.target.value)}
                className="arch-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Extra Camera Angle Rate
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={extraCameraAnglePrice}
                onChange={(e) => setExtraCameraAnglePrice(e.target.value)}
                placeholder="3000"
                className="arch-input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Agreed Deliverables Summary
            </label>
            <input
              type="text"
              value={agreedDeliverablesSummary}
              onChange={(e) => setAgreedDeliverablesSummary(e.target.value)}
              placeholder="e.g., 5 Exterior Photorealistic Renders (4K) — Front Elevation, Dusk View, Aerial, Courtyard, Lobby"
              className="arch-input text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Major Change Policy
            </label>
            <textarea
              rows={2}
              value={majorChangePolicy}
              onChange={(e) => setMajorChangePolicy(e.target.value)}
              className="arch-input text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Scope Rules (one per line)
            </label>
            <textarea
              rows={3}
              value={scopeRulesText}
              onChange={(e) => setScopeRulesText(e.target.value)}
              className="arch-input text-xs font-mono"
            />
          </div>
        </div>

        {/* Step 3: Visualization Services */}
        <div className="arch-card p-6 space-y-4">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 font-mono pb-2 border-b border-slate-200 dark:border-slate-800">
            3. Requested Visualization Deliverables
          </label>
          <p className="text-xs text-slate-500">
            Select the production output categories covered by this project.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label
              className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition ${
                selectedServices.CGI_RENDERING
                  ? 'bg-sky-50/50 dark:bg-sky-950/30 border-sky-500 text-sky-900 dark:text-sky-200'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-400'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedServices.CGI_RENDERING}
                onChange={(e) =>
                  setSelectedServices((prev) => ({ ...prev, CGI_RENDERING: e.target.checked }))
                }
                className="mt-1 accent-sky-600 rounded"
              />
              <div className="space-y-1">
                <span className="text-xs font-semibold block">Architectural CGI Renders</span>
                <span className="text-[11px] text-slate-500 block leading-tight">
                  Photorealistic interior &amp; exterior still renders
                </span>
              </div>
            </label>

            <label
              className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition ${
                selectedServices.VIRTUAL_STAGING
                  ? 'bg-amber-50/50 dark:bg-amber-950/30 border-amber-500 text-amber-900 dark:text-amber-200'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-400'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedServices.VIRTUAL_STAGING}
                onChange={(e) =>
                  setSelectedServices((prev) => ({ ...prev, VIRTUAL_STAGING: e.target.checked }))
                }
                className="mt-1 accent-amber-600 rounded"
              />
              <div className="space-y-1">
                <span className="text-xs font-semibold block">Manual Virtual Staging</span>
                <span className="text-[11px] text-slate-500 block leading-tight">
                  Furnished &amp; styled versions of room photographs
                </span>
              </div>
            </label>

            <label
              className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition ${
                selectedServices.VIRTUAL_WALKTHROUGH
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-400'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedServices.VIRTUAL_WALKTHROUGH}
                onChange={(e) =>
                  setSelectedServices((prev) => ({ ...prev, VIRTUAL_WALKTHROUGH: e.target.checked }))
                }
                className="mt-1 accent-emerald-600 rounded"
              />
              <div className="space-y-1">
                <span className="text-xs font-semibold block">Walkthrough Video Delivery</span>
                <span className="text-[11px] text-slate-500 block leading-tight">
                  Rendered architectural walkthrough video deliverables
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-between items-center pt-2">
          <Link href="/dashboard" className="arch-button-secondary text-xs">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="arch-button-primary flex items-center gap-2 text-sm !py-3 !px-6 shadow-lg shadow-sky-600/20"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Project &amp; Agreement...</span>
              </>
            ) : (
              <>
                <span>Create Project &amp; Save Agreement</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
