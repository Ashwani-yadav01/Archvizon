'use client';

import React, { useState } from 'react';
import {
  FileCheck2,
  IndianRupee,
  RefreshCw,
  Camera,
  ShieldCheck,
  Edit3,
  Check,
  X,
  AlertTriangle,
  Lock
} from 'lucide-react';
import projectService from '../../services/projectService';

const CURRENCY_SYMBOLS = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED '
};

export function formatMoney(amount, currency = 'INR') {
  const num = Number(amount || 0);
  const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `;
  return `${symbol}${num.toLocaleString('en-IN')}`;
}

export default function ProjectAgreementCard({
  project,
  canEdit = false,
  canLock = false,
  isAdmin = false,
  hideFinancials = false,
  onAgreementUpdated
}) {
  const agreement = project?.agreement || {};
  const isLocked = Boolean(agreement.lockedAt);
  const canModifyAgreement = canEdit && (!isLocked || isAdmin);
  const canTriggerLock = canLock && (!isLocked || !agreement.clientAccepted);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locking, setLocking] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    clientName: agreement.clientName || '',
    budget: agreement.budget ?? '',
    currency: agreement.currency || 'INR',
    includedRevisionRounds: agreement.includedRevisionRounds ?? 2,
    extraCameraAnglePrice: agreement.extraCameraAnglePrice ?? '',
    agreedDeliverablesSummary: agreement.agreedDeliverablesSummary || '',
    majorChangePolicy: agreement.majorChangePolicy || '',
    scopeRulesText: Array.isArray(agreement.scopeRules) ? agreement.scopeRules.join('\n') : ''
  });

  const openEditor = () => {
    const current = project?.agreement || {};
    setForm({
      clientName: current.clientName || '',
      budget: current.budget ?? '',
      currency: current.currency || 'INR',
      includedRevisionRounds: current.includedRevisionRounds ?? 2,
      extraCameraAnglePrice: current.extraCameraAnglePrice ?? '',
      agreedDeliverablesSummary: current.agreedDeliverablesSummary || '',
      majorChangePolicy: current.majorChangePolicy || '',
      scopeRulesText: Array.isArray(current.scopeRules) ? current.scopeRules.join('\n') : ''
    });
    setError('');
    setIsEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError('');

      const scopeRules = form.scopeRulesText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean);

      await projectService.updateProject(project._id, {
        agreement: {
          clientName: form.clientName.trim(),
          budget: Number(form.budget) || 0,
          currency: form.currency,
          includedRevisionRounds: Math.max(0, parseInt(form.includedRevisionRounds, 10) || 0),
          extraCameraAnglePrice: Number(form.extraCameraAnglePrice) || 0,
          agreedDeliverablesSummary: form.agreedDeliverablesSummary.trim(),
          majorChangePolicy: form.majorChangePolicy.trim(),
          scopeRules
        }
      });

      setIsEditing(false);
      if (onAgreementUpdated) await onAgreementUpdated();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to update project agreement');
    } finally {
      setSaving(false);
    }
  };

  const handleLockAgreement = async () => {
    if (!window.confirm('Lock this agreement baseline? Once locked, scope edits require a Change Order or Administrator override.')) {
      return;
    }
    try {
      setLocking(true);
      setError('');
      await projectService.lockAgreement(project._id);
      if (onAgreementUpdated) await onAgreementUpdated();
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to lock agreement');
    } finally {
      setLocking(false);
    }
  };

  const scopeRules = Array.isArray(agreement.scopeRules) ? agreement.scopeRules : [];
  const hasAgreement =
    Number(agreement.budget || 0) > 0 ||
    Boolean(agreement.agreedDeliverablesSummary) ||
    Boolean(agreement.majorChangePolicy) ||
    scopeRules.length > 0;

  return (
    <div className="arch-card p-6 space-y-5 border border-sky-900/50 bg-slate-900/80">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-sky-950/80 border border-sky-800 text-sky-400">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">
              Original Project Agreement &amp; Scope Baseline
            </h3>
            <p className="text-[11px] text-slate-400">
              {!hideFinancials && agreement.clientName
                ? `Client: ${agreement.clientName}`
                : hideFinancials
                ? 'Agreed production deliverables & scope guidelines'
                : 'Commercial terms, included revision rounds, and out-of-scope rules'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isLocked && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-950/70 border border-emerald-700/70 text-emerald-300">
              <Lock className="w-3 h-3" />
              {agreement.clientAccepted ? 'Locked & Client Accepted' : 'Baseline Locked'}
            </span>
          )}
          {canTriggerLock && !isEditing && !hideFinancials && (
            <button
              type="button"
              onClick={handleLockAgreement}
              disabled={locking}
              className="px-3 py-1.5 text-xs font-medium rounded-xl bg-emerald-950/70 border border-emerald-700 text-emerald-300 hover:bg-emerald-900/70 transition flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{locking ? 'Locking...' : isLocked ? 'Accept Baseline' : 'Lock Agreement'}</span>
            </button>
          )}
          {canModifyAgreement && !isEditing && (
            <button
              type="button"
              onClick={openEditor}
              className="arch-button-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Edit3 className="w-3.5 h-3.5 text-sky-400" />
              <span>{hasAgreement ? 'Edit Agreement' : 'Define Agreement'}</span>
            </button>
          )}
        </div>
      </div>

      {isEditing ? (
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Client / Developer Name</label>
              <input
                type="text"
                value={form.clientName}
                onChange={(e) => setForm((p) => ({ ...p, clientName: e.target.value }))}
                placeholder="e.g., ABC Developers"
                className="arch-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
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
              <label className="block text-xs font-medium text-slate-300 mb-1">Agreed Budget</label>
              <input
                type="number"
                min="0"
                step="100"
                value={form.budget}
                onChange={(e) => setForm((p) => ({ ...p, budget: e.target.value }))}
                placeholder="50000"
                className="arch-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Included Revision Rounds</label>
              <input
                type="number"
                min="0"
                max="50"
                value={form.includedRevisionRounds}
                onChange={(e) => setForm((p) => ({ ...p, includedRevisionRounds: e.target.value }))}
                className="arch-input text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Extra Camera Angle / Out-of-Scope Rate
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={form.extraCameraAnglePrice}
                onChange={(e) => setForm((p) => ({ ...p, extraCameraAnglePrice: e.target.value }))}
                placeholder="3000"
                className="arch-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Agreed Deliverables Summary
              </label>
              <input
                type="text"
                value={form.agreedDeliverablesSummary}
                onChange={(e) => setForm((p) => ({ ...p, agreedDeliverablesSummary: e.target.value }))}
                placeholder="e.g., 5 Exterior 4K Renders (Front, Dusk, Aerial, Garden, Lobby)"
                className="arch-input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Major Change Policy</label>
            <textarea
              rows={2}
              value={form.majorChangePolicy}
              onChange={(e) => setForm((p) => ({ ...p, majorChangePolicy: e.target.value }))}
              placeholder="e.g., Structural facade changes, extra camera angles, or revisions past included rounds require an approved Change Order."
              className="arch-input text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Scope Rules (one rule per line)
            </label>
            <textarea
              rows={3}
              value={form.scopeRulesText}
              onChange={(e) => setForm((p) => ({ ...p, scopeRulesText: e.target.value }))}
              placeholder={"Minor lighting & material tweaks included within rounds\nNew camera views billed at extra angle rate\n3D geometry redesign triggers Change Order"}
              className="arch-input text-xs font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="arch-button-secondary text-xs flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="arch-button-primary text-xs flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Saving Agreement...' : 'Save Agreement'}
            </button>
          </div>
        </form>
      ) : !hasAgreement ? (
        <div className="p-5 rounded-xl bg-slate-950/60 border border-dashed border-slate-700 text-center space-y-2">
          <p className="text-xs text-slate-300 font-medium">
            No commercial agreement has been recorded yet for this project.
          </p>
          <p className="text-[11px] text-slate-500">
            Define the agreed price, deliverable count, included revision rounds, and out-of-scope rules before starting production.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className={`grid grid-cols-1 ${hideFinancials ? '' : 'sm:grid-cols-2 lg:grid-cols-4'} gap-3`}>
            {!hideFinancials && (
              <>
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <p className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1">
                    <IndianRupee className="w-3 h-3 text-emerald-400" />
                    Agreed Budget
                  </p>
                  <p className="text-base font-bold text-emerald-400 mt-1">
                    {formatMoney(agreement.budget, agreement.currency)}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <p className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 text-sky-400" />
                    Included Revisions
                  </p>
                  <p className="text-base font-bold text-white mt-1">
                    {agreement.includedRevisionRounds ?? 2} Rounds
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <p className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1">
                    <Camera className="w-3 h-3 text-amber-400" />
                    Extra Angle Rate
                  </p>
                  <p className="text-base font-bold text-amber-300 mt-1">
                    {agreement.extraCameraAnglePrice > 0
                      ? formatMoney(agreement.extraCameraAnglePrice, agreement.currency)
                      : 'Per Quote'}
                  </p>
                </div>
              </>
            )}

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
              <p className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-indigo-400" />
                Agreed Deliverables
              </p>
              <p className="text-xs font-semibold text-slate-200 mt-1 line-clamp-2">
                {agreement.agreedDeliverablesSummary || 'See service specifications'}
              </p>
            </div>
          </div>

          {agreement.majorChangePolicy && (
            <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-800/50 text-xs">
              <p className="text-[10px] uppercase font-mono text-amber-400 font-semibold mb-1">
                Major Change Policy
              </p>
              <p className="text-slate-300 leading-relaxed">{agreement.majorChangePolicy}</p>
            </div>
          )}

          {scopeRules.length > 0 && (
            <div>
              <p className="text-[10px] uppercase font-mono text-slate-500 mb-2">Scope Boundaries &amp; Rules</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {scopeRules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2 flex items-start gap-2"
                  >
                    <span className="text-sky-400 font-mono font-bold">{idx + 1}.</span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
