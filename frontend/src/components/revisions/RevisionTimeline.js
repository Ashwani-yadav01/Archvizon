'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { RefreshCw, CheckCircle2, MessageSquare, MapPin, ShieldCheck, Paperclip } from 'lucide-react';
import { formatMoney } from '../projects/ProjectAgreementCard';
import projectService from '../../services/projectService';

const RevisionResponseModal = dynamic(() => import('./RevisionResponseModal'), { ssr: false });
const RevisionAssessmentModal = dynamic(() => import('./RevisionAssessmentModal'), { ssr: false });

const ASSESSMENT_BADGE = {
  INCLUDED: {
    cls: 'bg-sky-950/80 text-sky-300 border-sky-700',
    label: 'Included in Scope'
  },
  ADDITIONAL_WORK: {
    cls: 'bg-amber-950/80 text-amber-300 border-amber-700',
    label: 'Additional Work'
  },
  STUDIO_CORRECTION: {
    cls: 'bg-purple-950/80 text-purple-300 border-purple-700',
    label: 'Studio Correction'
  },
  PENDING: {
    cls: 'bg-slate-800 text-slate-300 border-slate-700',
    label: 'Pending Assessment'
  }
};

export default function RevisionTimeline({
  revisions = [],
  commercialSummary = null,
  canManage = false,
  canAssess = false,
  onRevisionResponded
}) {
  const [selectedRevisionForResponse, setSelectedRevisionForResponse] = useState(null);
  const [selectedRevisionForAssessment, setSelectedRevisionForAssessment] = useState(null);

  const currency = commercialSummary?.currency || 'INR';

  return (
    <div className="space-y-4">
      {/* Round Counter Summary */}
      {commercialSummary && (
        <div className="arch-card p-4 flex flex-wrap items-center justify-between gap-4 border border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-4 text-xs">
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-500 block">Included Rounds</span>
              <span className="text-sm font-bold text-white">{commercialSummary.includedRevisionRounds}</span>
            </div>
            <div className="h-6 w-px bg-slate-800" />
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-500 block">Used Rounds</span>
              <span className="text-sm font-bold text-amber-300">{commercialSummary.usedRevisionRounds}</span>
            </div>
            <div className="h-6 w-px bg-slate-800" />
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-500 block">Remaining Rounds</span>
              <span className="text-sm font-bold text-emerald-400">{commercialSummary.remainingRevisionRounds}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
            <span className="px-2 py-0.5 rounded bg-sky-950/70 text-sky-300 border border-sky-800">
              Included: {commercialSummary.counts?.included || 0}
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-800">
              Additional: {commercialSummary.counts?.additionalWork || 0}
            </span>
            <span className="px-2 py-0.5 rounded bg-purple-950/70 text-purple-300 border border-purple-800">
              Corrections: {commercialSummary.counts?.studioCorrection || 0}
            </span>
          </div>
        </div>
      )}

      {revisions.length === 0 ? (
        <div className="arch-card p-10 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 mx-auto mb-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
          </div>
          <h3 className="text-sm font-semibold text-white">No Revisions Requested</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Revision modification requests, image pins, scope classifications, and studio responses will be logged here.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">Revision History &amp; Scope Assessment</h3>
              <span className="px-2 py-0.5 text-xs bg-slate-800 text-slate-300 rounded-full font-mono">
                {revisions.length}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {revisions.map((rev) => {
              const badge = ASSESSMENT_BADGE[rev.assessment] || ASSESSMENT_BADGE.PENDING;
              const hasPin = rev.pin && rev.pin.x !== null && rev.pin.x !== undefined;

              return (
                <div
                  key={rev._id}
                  className="arch-card p-5 border border-slate-800 hover:border-slate-700 transition space-y-3.5"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-white bg-slate-800 px-2.5 py-0.5 rounded border border-slate-700">
                          {rev.deliverableId?.title || 'Deliverable'}
                          {rev.deliverableId?.version ? ` (v${rev.deliverableId.version})` : ''}
                        </span>

                        {hasPin && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800">
                            <MapPin className="w-3 h-3" />
                            Pin #{rev.pinNumber || 1}
                            {rev.pin.locationLabel ? ` • ${rev.pin.locationLabel}` : ''}
                          </span>
                        )}

                        <span className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${badge.cls}`}>
                          {badge.label}
                          {rev.assessment === 'ADDITIONAL_WORK' && rev.additionalCost > 0
                            ? ` (+${formatMoney(rev.additionalCost, currency)})`
                            : ''}
                        </span>

                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded uppercase border ${
                            rev.status === 'RESOLVED'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                              : rev.status === 'IN_PROGRESS'
                              ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                              : 'bg-rose-950/80 text-rose-300 border-rose-800'
                          }`}
                        >
                          {rev.status}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-400 font-mono">
                        Requested by{' '}
                        <strong className="text-slate-200">
                          {rev.requestedByName || rev.requestedBy?.name || 'Client'}
                        </strong>
                        {rev.requestedByEmail ? ` (${rev.requestedByEmail})` : ''}{' '}
                        &bull; {new Date(rev.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {canAssess && (
                        <button
                          type="button"
                          onClick={() => setSelectedRevisionForAssessment(rev)}
                          className="arch-button-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                          <span>{rev.assessment === 'PENDING' ? 'Assess Scope' : 'Re-Assess'}</span>
                        </button>
                      )}

                      {canManage && rev.status !== 'RESOLVED' && (
                        <button
                          type="button"
                          onClick={() => setSelectedRevisionForResponse(rev)}
                          className="arch-btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Respond</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 text-xs text-slate-200 leading-relaxed space-y-2">
                    <div>
                      <span className="text-amber-400 font-medium block mb-0.5">Revision Feedback:</span>
                      <p>{rev.description}</p>
                    </div>
                    {rev.attachmentAssetId && rev.attachmentName && (
                      <a
                        href={projectService.getAssetDownloadUrl(rev.attachmentAssetId._id || rev.attachmentAssetId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[11px] text-sky-400 hover:underline font-mono pt-1"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>Client Reference: {rev.attachmentName}</span>
                      </a>
                    )}
                  </div>

                  {rev.assessmentReason && (
                    <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800/60 text-xs text-slate-300">
                      <span className="text-slate-500 font-mono text-[11px]">Scope Assessment Note: </span>
                      {rev.assessmentReason}
                    </div>
                  )}

                  {/* Artist Response if present */}
                  {rev.response?.message && (
                    <div className="p-3 rounded-xl bg-sky-950/30 border border-sky-800/60 text-xs space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-sky-400 font-mono">
                        <span>
                          Team Response by {rev.response.respondedBy?.name || 'Visualization Artist'}
                        </span>
                        {rev.response.respondedAt && (
                          <span>{new Date(rev.response.respondedAt).toLocaleDateString()}</span>
                        )}
                      </div>
                      <p className="text-slate-300 leading-relaxed">{rev.response.message}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Response Modal */}
      {selectedRevisionForResponse && (
        <RevisionResponseModal
          revision={selectedRevisionForResponse}
          isOpen={Boolean(selectedRevisionForResponse)}
          onClose={() => setSelectedRevisionForResponse(null)}
          onSuccess={onRevisionResponded}
        />
      )}

      {/* Scope Assessment Modal */}
      {selectedRevisionForAssessment && (
        <RevisionAssessmentModal
          revision={selectedRevisionForAssessment}
          currency={currency}
          extraCameraAnglePrice={commercialSummary?.extraCameraAnglePrice || 0}
          isOpen={Boolean(selectedRevisionForAssessment)}
          onClose={() => setSelectedRevisionForAssessment(null)}
          onSuccess={onRevisionResponded}
        />
      )}
    </div>
  );
}
