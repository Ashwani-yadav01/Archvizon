'use client';

import React, { useState } from 'react';
import {
  FilePlus2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Plus,
  X,
  Download,
  CreditCard
} from 'lucide-react';
import { formatMoney } from '../projects/ProjectAgreementCard';
import changeOrderService from '../../services/changeOrderService';
import projectService from '../../services/projectService';
import { downloadFileFromUrl } from '../../utils/assetUrl';

const STATUS_BADGE = {
  AWAITING_APPROVAL: 'bg-amber-950/80 text-amber-300 border-amber-700',
  APPROVED: 'bg-emerald-950/80 text-emerald-300 border-emerald-700',
  REJECTED: 'bg-rose-950/80 text-rose-300 border-rose-700'
};

const PAYMENT_BADGE = {
  PAID: 'bg-emerald-950/80 text-emerald-300 border-emerald-700',
  PENDING: 'bg-sky-950/80 text-sky-300 border-sky-700',
  WAIVED: 'bg-slate-800 text-slate-300 border-slate-700',
  UNPAID: 'bg-amber-950/60 text-amber-300 border-amber-800'
};

export default function ChangeOrderPanel({
  projectId,
  changeOrders = [],
  revisions = [],
  commercialSummary = null,
  canCreate = false,
  canRespond = false,
  onRespondOverride = null,
  invoiceUrlOverride = null,
  onChanged
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRevisionIds, setSelectedRevisionIds] = useState([]);
  const [title, setTitle] = useState('');
  const [reason, setReason] = useState('');
  const [additionalAmount, setAdditionalAmount] = useState('');
  const [deadlineImpactDays, setDeadlineImpactDays] = useState('0');
  const [creating, setCreating] = useState(false);
  const [respondingId, setRespondingId] = useState(null);
  const [payingId, setPayingId] = useState(null);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [responseNotesMap, setResponseNotesMap] = useState({});
  const [error, setError] = useState('');

  const currency = commercialSummary?.currency || 'INR';

  const unbilledAdditionalRevisions = revisions.filter(
    (r) => r.assessment === 'ADDITIONAL_WORK' && !r.changeOrderId
  );

  const openBuilder = () => {
    const defaultIds = unbilledAdditionalRevisions.map((r) => r._id);
    const defaultAmount = unbilledAdditionalRevisions.reduce((s, r) => s + Number(r.additionalCost || 0), 0);
    const defaultDays = unbilledAdditionalRevisions.reduce((s, r) => s + Number(r.deadlineImpactDays || 0), 0);
    setSelectedRevisionIds(defaultIds);
    setTitle(
      unbilledAdditionalRevisions.length > 0
        ? `Additional Scope Proposal (${unbilledAdditionalRevisions.length} item${unbilledAdditionalRevisions.length > 1 ? 's' : ''})`
        : ''
    );
    setReason('');
    setAdditionalAmount(defaultAmount > 0 ? String(defaultAmount) : '');
    setDeadlineImpactDays(String(defaultDays));
    setError('');
    setIsModalOpen(true);
  };

  const toggleRevision = (rev) => {
    const exists = selectedRevisionIds.includes(rev._id);
    const nextIds = exists
      ? selectedRevisionIds.filter((id) => id !== rev._id)
      : [...selectedRevisionIds, rev._id];
    setSelectedRevisionIds(nextIds);

    const matched = unbilledAdditionalRevisions.filter((r) => nextIds.includes(r._id));
    const sumCost = matched.reduce((s, r) => s + Number(r.additionalCost || 0), 0);
    const sumDays = matched.reduce((s, r) => s + Number(r.deadlineImpactDays || 0), 0);
    if (matched.length > 0) {
      setAdditionalAmount(String(sumCost));
      setDeadlineImpactDays(String(sumDays));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setCreating(true);
      setError('');
      await changeOrderService.createChangeOrder(projectId, {
        title: title.trim(),
        reason: reason.trim(),
        revisionRequestIds: selectedRevisionIds,
        additionalAmount: Number(additionalAmount || 0),
        deadlineImpactDays: Number(deadlineImpactDays || 0)
      });
      setIsModalOpen(false);
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err?.message || 'Failed to create Change Order');
    } finally {
      setCreating(false);
    }
  };

  const handleRespond = async (coId, decision) => {
    const label = decision === 'APPROVED' ? 'approve' : 'decline';
    if (!window.confirm(`Are you sure you want to ${label} this Change Order?`)) return;

    try {
      setRespondingId(coId);
      setError('');
      const notes = responseNotesMap[coId] || '';
      if (onRespondOverride) {
        await onRespondOverride(coId, { decision, responseNotes: notes });
      } else {
        await changeOrderService.respondToChangeOrder(coId, { decision, responseNotes: notes });
      }
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err?.message || 'Failed to respond to Change Order');
    } finally {
      setRespondingId(null);
    }
  };

  const handleMarkPaid = async (coId) => {
    try {
      setPayingId(coId);
      setError('');
      await changeOrderService.recordPayment(coId, {
        paymentStatus: 'PAID',
        paymentMethod: 'MANUAL_SETTLEMENT'
      });
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err?.message || 'Failed to update payment status');
    } finally {
      setPayingId(null);
    }
  };

  const handleDownloadInvoice = async () => {
    try {
      setDownloadingInvoice(true);
      setError('');
      const url = invoiceUrlOverride || projectService.getInvoiceUrl(projectId);
      await downloadFileFromUrl(url, { defaultFilename: `invoice-${projectId}.pdf` });
    } catch (err) {
      setError(err?.message || 'Failed to download invoice PDF');
    } finally {
      setDownloadingInvoice(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Commercial Summary Strip */}
      {commercialSummary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="arch-card p-4">
            <p className="text-[10px] uppercase font-mono text-slate-500">Original Agreement</p>
            <p className="text-lg font-bold text-white mt-1">
              {formatMoney(commercialSummary.originalPrice, currency)}
            </p>
          </div>
          <div className="arch-card p-4">
            <p className="text-[10px] uppercase font-mono text-slate-500">Approved Change Orders</p>
            <p className="text-lg font-bold text-amber-400 mt-1">
              +{formatMoney(commercialSummary.approvedAdditionalAmount, currency)}
            </p>
          </div>
          <div className="arch-card p-4 border border-emerald-800/60 bg-emerald-950/20">
            <p className="text-[10px] uppercase font-mono text-emerald-400">Revised Project Total</p>
            <p className="text-lg font-bold text-emerald-300 mt-1">
              {formatMoney(commercialSummary.revisedPrice, currency)}
            </p>
          </div>
          <div className="arch-card p-4">
            <p className="text-[10px] uppercase font-mono text-slate-500">Pending Proposals</p>
            <p className="text-lg font-bold text-sky-400 mt-1">
              {formatMoney(commercialSummary.pendingAdditionalAmount, currency)}
            </p>
          </div>
        </div>
      )}

      {/* Header + Create Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FilePlus2 className="w-4 h-4 text-amber-400" />
            <span>Additional Work Proposals (Change Orders)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Out-of-scope requests require client approval before production work begins.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {projectId && (
            <button
              type="button"
              onClick={handleDownloadInvoice}
              disabled={downloadingInvoice}
              className="arch-button-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              <span>{downloadingInvoice ? 'Generating PDF...' : 'Invoice PDF'}</span>
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={openBuilder}
              className="arch-button-primary text-xs py-2 px-3.5 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                Create Change Order
                {unbilledAdditionalRevisions.length > 0 ? ` (${unbilledAdditionalRevisions.length})` : ''}
              </span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Change Orders List */}
      {changeOrders.length === 0 ? (
        <div className="arch-card p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-white">No Change Orders Issued</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            When a revision request is classified as Additional Work, studio leadership can issue a priced Change Order here for formal client sign-off.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {changeOrders.map((co) => (
            <div key={co._id} className="arch-card p-5 space-y-4 border border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-bold text-white">{co.title}</h4>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                        STATUS_BADGE[co.status] || STATUS_BADGE.AWAITING_APPROVAL
                      }`}
                    >
                      {co.status.replace(/_/g, ' ')}
                    </span>
                    {co.status === 'APPROVED' && (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                          PAYMENT_BADGE[co.paymentStatus || 'UNPAID'] || PAYMENT_BADGE.UNPAID
                        }`}
                      >
                        {(co.paymentStatus || 'UNPAID').replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Issued {new Date(co.createdAt).toLocaleString()}
                    {co.createdBy?.name ? ` by ${co.createdBy.name}` : ''}
                    {co.deadlineImpactDays > 0 ? ` • +${co.deadlineImpactDays} day(s) timeline impact` : ''}
                  </p>
                </div>

                {/* Pricing Breakdown Pill */}
                <div className="flex items-center gap-3 text-xs font-mono bg-slate-950/80 border border-slate-800 px-3.5 py-2 rounded-xl shrink-0">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Base</span>
                    <span className="text-slate-300">{formatMoney(co.originalProjectPrice, co.currency || currency)}</span>
                  </div>
                  <span className="text-slate-600">+</span>
                  <div>
                    <span className="text-amber-400 block text-[10px]">Extra Work</span>
                    <span className="text-amber-300 font-bold">+{formatMoney(co.additionalAmount, co.currency || currency)}</span>
                  </div>
                  <span className="text-slate-600">=</span>
                  <div>
                    <span className="text-emerald-400 block text-[10px]">Revised Total</span>
                    <span className="text-emerald-300 font-bold">{formatMoney(co.revisedProjectPrice, co.currency || currency)}</span>
                  </div>
                </div>
              </div>

              {co.reason && (
                <p className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800/80 p-3 rounded-xl">
                  {co.reason}
                </p>
              )}

              {/* Linked revision requests */}
              {Array.isArray(co.revisionRequestIds) && co.revisionRequestIds.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] uppercase font-mono text-slate-500">Included Additional Scope Items</p>
                  <div className="space-y-1">
                    {co.revisionRequestIds.map((item) => (
                      <div
                        key={item._id || item}
                        className="text-xs text-slate-300 bg-slate-950/50 border border-slate-800/60 px-3 py-2 rounded-lg flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          {item.pinNumber ? `Pin #${item.pinNumber}: ` : ''}
                          {item.description || 'Additional scope item'}
                        </span>
                        {item.additionalCost > 0 && (
                          <span className="font-mono text-amber-300 shrink-0">
                            +{formatMoney(item.additionalCost, co.currency || currency)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Client Decision Actions */}
              {canRespond && co.status === 'AWAITING_APPROVAL' && (
                <div className="pt-3 border-t border-slate-800 space-y-3">
                  <input
                    type="text"
                    value={responseNotesMap[co._id] || ''}
                    onChange={(e) =>
                      setResponseNotesMap((prev) => ({ ...prev, [co._id]: e.target.value }))
                    }
                    placeholder="Optional note or instructions for the studio..."
                    className="arch-input text-xs"
                  />
                  <div className="flex items-center gap-2 justify-end">
                    <button
                      type="button"
                      disabled={respondingId === co._id}
                      onClick={() => handleRespond(co._id, 'REJECTED')}
                      className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-rose-950/80 border border-rose-800 text-rose-300 hover:bg-rose-900 transition flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Decline</span>
                    </button>
                    <button
                      type="button"
                      disabled={respondingId === co._id}
                      onClick={() => handleRespond(co._id, 'APPROVED')}
                      className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{respondingId === co._id ? 'Processing...' : 'Approve Additional Work'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Decision Audit */}
              {co.status !== 'AWAITING_APPROVAL' && (
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <span>
                    {co.status === 'APPROVED' ? 'Approved' : 'Declined'} by{' '}
                    <strong className="text-white">
                      {co.respondedByName || co.respondedBy?.name || 'Client'}
                    </strong>
                    {co.respondedAt ? ` on ${new Date(co.respondedAt).toLocaleString()}` : ''}
                  </span>
                  {co.responseNotes && (
                    <span className="text-slate-300 italic">&ldquo;{co.responseNotes}&rdquo;</span>
                  )}
                  {canCreate && co.status === 'APPROVED' && co.paymentStatus !== 'PAID' && (
                    <button
                      type="button"
                      disabled={payingId === co._id}
                      onClick={() => handleMarkPaid(co._id)}
                      className="px-2.5 py-1 rounded bg-emerald-900/60 hover:bg-emerald-800/80 border border-emerald-700 text-emerald-200 text-[10px] font-mono flex items-center gap-1 transition"
                    >
                      <CreditCard className="w-3 h-3" />
                      <span>{payingId === co._id ? 'Updating...' : 'Mark Paid'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Change Order Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-base font-bold text-white">Create Additional Work Proposal</h3>

            <form onSubmit={handleCreate} className="space-y-4">
              {unbilledAdditionalRevisions.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Link Assessed Additional Work Requests
                  </label>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {unbilledAdditionalRevisions.map((rev) => (
                      <label
                        key={rev._id}
                        className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={selectedRevisionIds.includes(rev._id)}
                          onChange={() => toggleRevision(rev)}
                          className="mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-slate-200 line-clamp-2">{rev.description}</p>
                          <p className="text-[11px] font-mono text-amber-400 mt-0.5">
                            +{formatMoney(rev.additionalCost, currency)}
                            {rev.deadlineImpactDays > 0 ? ` • +${rev.deadlineImpactDays}d` : ''}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Proposal Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Extra Twilight Angle + Balcony Structural Redesign"
                  className="arch-input text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Additional Amount ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    required
                    value={additionalAmount}
                    onChange={(e) => setAdditionalAmount(e.target.value)}
                    placeholder="5000"
                    className="arch-input text-xs"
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

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Scope Justification &amp; Breakdown
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this work falls outside the original agreement..."
                  className="arch-input text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="arch-button-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="arch-button-primary text-xs"
                >
                  {creating ? 'Sending Proposal...' : 'Send Change Order to Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
