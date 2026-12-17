'use client';

import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, AlertCircle } from 'lucide-react';
import revisionService from '../../services/revisionService';

export default function RevisionAssessmentModal({
  revision,
  currency = 'INR',
  extraCameraAnglePrice = 0,
  isOpen,
  onClose,
  onSuccess
}) {
  const [assessment, setAssessment] = useState('INCLUDED');
  const [additionalCost, setAdditionalCost] = useState('');
  const [deadlineImpactDays, setDeadlineImpactDays] = useState('0');
  const [assessmentReason, setAssessmentReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (revision) {
      setAssessment(
        revision.assessment && revision.assessment !== 'PENDING'
          ? revision.assessment
          : 'INCLUDED'
      );
      setAdditionalCost(
        revision.additionalCost > 0
          ? String(revision.additionalCost)
          : extraCameraAnglePrice > 0
          ? String(extraCameraAnglePrice)
          : '0'
      );
      setDeadlineImpactDays(String(revision.deadlineImpactDays || 0));
      setAssessmentReason(revision.assessmentReason || '');
      setError('');
    }
  }, [revision, extraCameraAnglePrice]);

  if (!isOpen || !revision) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      await revisionService.assessRevision(revision._id, {
        assessment,
        additionalCost: assessment === 'ADDITIONAL_WORK' ? Number(additionalCost || 0) : 0,
        deadlineImpactDays: Number(deadlineImpactDays || 0),
        assessmentReason: assessmentReason.trim()
      });
      if (onSuccess) await onSuccess();
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save revision scope assessment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative space-y-4">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-sky-950 border border-sky-800 text-sky-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Studio Revision Scope Assessment</h3>
            <p className="text-xs text-slate-400">
              Classify whether this request is covered by the agreement or requires a Change Order
            </p>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1">
          {revision.pin?.locationLabel && (
            <p className="text-[11px] font-mono text-sky-400">
              Pin #{revision.pinNumber || 1} &bull; {revision.pin.locationLabel}
            </p>
          )}
          <p>{revision.description}</p>
        </div>

        {error && (
          <div className="p-3 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">Scope Classification</label>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setAssessment('INCLUDED')}
                className={`p-3 rounded-xl border text-left transition ${
                  assessment === 'INCLUDED'
                    ? 'bg-sky-950/70 border-sky-500 text-white'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <p className="text-xs font-semibold">Included in Original Agreement</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Uses one of the client&apos;s included revision rounds at no extra cost.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAssessment('ADDITIONAL_WORK')}
                className={`p-3 rounded-xl border text-left transition ${
                  assessment === 'ADDITIONAL_WORK'
                    ? 'bg-amber-950/60 border-amber-500 text-white'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <p className="text-xs font-semibold text-amber-300">Additional Work (Requires Change Order)</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Out-of-scope structural change, extra camera angle, or beyond included rounds.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAssessment('STUDIO_CORRECTION')}
                className={`p-3 rounded-xl border text-left transition ${
                  assessment === 'STUDIO_CORRECTION'
                    ? 'bg-purple-950/60 border-purple-500 text-white'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <p className="text-xs font-semibold text-purple-300">Studio Correction (Free Fix)</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Artist/studio oversight — fixed without charging or consuming a client round.
                </p>
              </button>
            </div>
          </div>

          {assessment === 'ADDITIONAL_WORK' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Additional Fee ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={additionalCost}
                  onChange={(e) => setAdditionalCost(e.target.value)}
                  className="arch-input text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Deadline Impact (Days)
                </label>
                <input
                  type="number"
                  min="0"
                  value={deadlineImpactDays}
                  onChange={(e) => setDeadlineImpactDays(e.target.value)}
                  className="arch-input text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Assessment Explanation (Visible to Client)
            </label>
            <textarea
              rows={2}
              value={assessmentReason}
              onChange={(e) => setAssessmentReason(e.target.value)}
              placeholder="e.g., Adding a new balcony floor and twilight camera angle is outside the original 5-render scope."
              className="arch-input text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button type="button" onClick={onClose} className="arch-btn-secondary text-xs py-2 px-4">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="arch-button-primary text-xs py-2 px-4"
            >
              {submitting ? 'Saving...' : 'Save Assessment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
