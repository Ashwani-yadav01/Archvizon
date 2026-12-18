'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { MapPin, Send, X, AlertCircle, Paperclip, Video } from 'lucide-react';
import { formatMoney } from '../projects/ProjectAgreementCard';

const ASSESSMENT_STYLES = {
  INCLUDED: {
    pin: 'bg-sky-500 border-white text-white',
    badge: 'bg-sky-950/90 text-sky-300 border-sky-700',
    label: 'Included in Scope'
  },
  ADDITIONAL_WORK: {
    pin: 'bg-amber-500 border-slate-950 text-slate-950',
    badge: 'bg-amber-950/90 text-amber-300 border-amber-700',
    label: 'Additional Work'
  },
  STUDIO_CORRECTION: {
    pin: 'bg-purple-500 border-white text-white',
    badge: 'bg-purple-950/90 text-purple-300 border-purple-700',
    label: 'Studio Correction'
  },
  PENDING: {
    pin: 'bg-rose-500 border-white text-white',
    badge: 'bg-rose-950/90 text-rose-300 border-rose-700',
    label: 'Pending PM Review'
  }
};

export default function PinnedRenderViewer({
  imageUrl,
  deliverable,
  revisions = [],
  currency = 'INR',
  canAddPin = false,
  askClientName = false,
  allowAttachment = false,
  defaultClientName = '',
  getAttachmentUrl = null,
  onSubmitPin,
  onAssessRevision
}) {
  const imgContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const [selectedRevisionId, setSelectedRevisionId] = useState(null);
  const [draftPin, setDraftPin] = useState(null);
  const [locationLabel, setLocationLabel] = useState('');
  const [description, setDescription] = useState('');
  const [clientName, setClientName] = useState(defaultClientName);
  const [clientEmail, setClientEmail] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (defaultClientName) {
      setClientName((prev) => prev || defaultClientName);
    }
  }, [defaultClientName]);

  const isVideo =
    deliverable?.deliverableType === 'WALKTHROUGH_VIDEO' ||
    deliverable?.asset?.mimeType?.startsWith('video/') ||
    deliverable?.assetId?.mimeType?.startsWith('video/');

  const deliverableRevisions = useMemo(() => {
    return revisions.filter((rev) => {
      const revDelivId = rev.deliverableId?._id || rev.deliverableId;
      return !deliverable?._id || !revDelivId || revDelivId.toString() === deliverable._id.toString();
    });
  }, [revisions, deliverable?._id]);

  const pinnedRevisions = useMemo(
    () =>
      deliverableRevisions.filter(
        (r) => r.pin && r.pin.x !== null && r.pin.x !== undefined && r.pin.y !== null && r.pin.y !== undefined
      ),
    [deliverableRevisions]
  );

  const handleImageClick = (e) => {
    if (!canAddPin || isVideo || !imgContainerRef.current) return;
    const rect = imgContainerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setDraftPin({
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100
    });
    setSelectedRevisionId(null);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please describe the change needed.');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      await onSubmitPin({
        deliverableId: deliverable._id,
        description: description.trim(),
        pin: draftPin
          ? {
              x: draftPin.x,
              y: draftPin.y,
              locationLabel: locationLabel.trim()
            }
          : locationLabel.trim()
          ? { x: null, y: null, locationLabel: locationLabel.trim() }
          : null,
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        file: attachmentFile || null
      });
      setDraftPin(null);
      setLocationLabel('');
      setDescription('');
      setAttachmentFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err?.message || 'Failed to submit revision request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Interactive Render Canvas */}
      <div className="lg:col-span-7 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            {isVideo ? <Video className="w-3.5 h-3.5 text-rose-400" /> : <MapPin className="w-3.5 h-3.5 text-sky-400" />}
            <span>
              {isVideo
                ? 'Watch walkthrough video and submit timestamped revision notes on the right'
                : canAddPin
                ? 'Click anywhere on the render to drop a numbered revision pin'
                : 'Click any numbered pin to inspect requested changes'}
            </span>
          </div>
          {!isVideo && (
            <span className="font-mono text-[11px] text-slate-500">
              {pinnedRevisions.length} pin{pinnedRevisions.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex items-center justify-center p-2 min-h-[260px] sm:min-h-[380px]">
          {isVideo ? (
            <video
              controls
              src={imageUrl}
              className="max-h-[460px] w-full rounded-lg bg-black"
            />
          ) : (
            <div
              ref={imgContainerRef}
              onClick={handleImageClick}
              className={`relative inline-block max-w-full select-none ${
                canAddPin ? 'cursor-crosshair' : 'cursor-default'
              }`}
            >
              <img
                src={imageUrl}
                alt={deliverable?.title || 'Render preview'}
                width={1280}
                height={720}
                fetchPriority="high"
                className="max-h-[460px] w-auto h-auto max-w-full rounded-lg block"
                draggable={false}
              />

              {/* Existing numbered pins */}
              {pinnedRevisions.map((rev, idx) => {
                const style = ASSESSMENT_STYLES[rev.assessment] || ASSESSMENT_STYLES.PENDING;
                const isSelected = selectedRevisionId === rev._id;
                const num = rev.pinNumber || idx + 1;

                return (
                  <button
                    key={rev._id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRevisionId(rev._id);
                      setDraftPin(null);
                    }}
                    style={{ left: `${rev.pin.x}%`, top: `${rev.pin.y}%` }}
                    title={rev.pin.locationLabel || rev.description}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 text-xs font-bold flex items-center justify-center shadow-lg transition-transform ${
                      style.pin
                    } ${isSelected ? 'scale-125 ring-4 ring-white/40 z-20' : 'hover:scale-110 z-10'}`}
                  >
                    {num}
                  </button>
                );
              })}

              {/* Draft pin crosshair */}
              {draftPin && (
                <div
                  style={{ left: `${draftPin.x}%`, top: `${draftPin.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-sky-400 border-2 border-slate-950 text-slate-950 text-xs font-bold flex items-center justify-center shadow-xl animate-pulse z-30 pointer-events-none"
                >
                  +
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Draft Pin Form + Side List of Revision Requests */}
      <div className="lg:col-span-5 space-y-4">
        {canAddPin && (
          <form onSubmit={handleSubmit} className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-sky-400" />
                {draftPin ? `New Pin @ (${draftPin.x}%, ${draftPin.y}%)` : 'Request Revision / Send Changes'}
              </h4>
              {draftPin && (
                <button
                  type="button"
                  onClick={() => setDraftPin(null)}
                  className="text-slate-400 hover:text-white"
                  title="Clear pin location"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Submitted requests go directly to your <strong className="text-slate-200">Project Manager</strong> for scope verification before artist execution.
            </p>

            {error && (
              <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {askClientName && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Your Name *</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g., Ramesh Sharma"
                    className="arch-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Your Email (Optional)</label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="client@company.com"
                    className="arch-input text-xs"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Area / Element Tag {draftPin ? '(Pinned)' : '(Optional)'}
              </label>
              <input
                type="text"
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="e.g., Balcony Glass Railing, Facade Lighting"
                className="arch-input text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Requested Change *</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the exact visual change needed here..."
                required
                className="arch-input text-xs"
              />
            </div>

            {allowAttachment && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                  <Paperclip className="w-3 h-3" />
                  Reference Sketch / Markup Image (Optional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                  className="arch-input text-xs py-1.5"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {submitting
                  ? 'Sending to Project Manager...'
                  : draftPin
                  ? 'Send Pinned Request to PM'
                  : 'Send Revision Request to PM'}
              </span>
            </button>
          </form>
        )}

        {/* List of requests on this deliverable */}
        <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
          <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider font-mono">
            Requests on v{deliverable?.version || 1} ({deliverableRevisions.length})
          </h4>

          {deliverableRevisions.length === 0 ? (
            <div className="p-5 rounded-xl bg-slate-950/50 border border-slate-800 text-center text-xs text-slate-500">
              No revision pins or comments on this render yet.
            </div>
          ) : (
            deliverableRevisions.map((rev, idx) => {
              const style = ASSESSMENT_STYLES[rev.assessment] || ASSESSMENT_STYLES.PENDING;
              const isSelected = selectedRevisionId === rev._id;
              const hasPin = rev.pin && rev.pin.x !== null && rev.pin.x !== undefined;
              const num = rev.pinNumber || idx + 1;

              return (
                <div
                  key={rev._id}
                  onClick={() => setSelectedRevisionId(rev._id)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition space-y-2 ${
                    isSelected
                      ? 'bg-slate-900 border-sky-500 shadow-lg'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      {hasPin && (
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center border ${style.pin}`}
                        >
                          {num}
                        </span>
                      )}
                      {rev.pin?.locationLabel && (
                        <span className="text-xs font-semibold text-white">
                          {rev.pin.locationLabel}
                        </span>
                      )}
                    </div>

                    <span className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${style.badge}`}>
                      {style.label}
                      {rev.assessment === 'ADDITIONAL_WORK' && rev.additionalCost > 0
                        ? ` (+${formatMoney(rev.additionalCost, currency)})`
                        : ''}
                    </span>
                  </div>

                  <p className="text-xs text-slate-200 leading-relaxed">{rev.description}</p>

                  {rev.attachmentName && getAttachmentUrl && (
                    <a
                      href={getAttachmentUrl(rev._id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline font-mono"
                    >
                      <Paperclip className="w-3 h-3" />
                      <span>{rev.attachmentName}</span>
                    </a>
                  )}

                  {rev.assessmentReason && (
                    <p className="text-[11px] text-slate-400 bg-slate-900/70 px-2.5 py-1.5 rounded border border-slate-800">
                      <span className="text-slate-500 font-mono">Studio Note: </span>
                      {rev.assessmentReason}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-1">
                    <span>
                      By {rev.requestedByName || rev.requestedBy?.name || 'Client'} &bull;{' '}
                      {new Date(rev.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })}
                    </span>

                    {onAssessRevision && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAssessRevision(rev);
                        }}
                        className="text-sky-400 hover:text-sky-300 font-semibold"
                      >
                        {rev.assessment === 'PENDING' ? 'Assess Scope' : 'Edit Assessment'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
