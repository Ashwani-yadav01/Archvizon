'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  CheckCircle2,
  Download,
  GitCompare,
  Layers,
  Clock,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  FilePlus2,
  History,
  Building2,
  IndianRupee
} from 'lucide-react';
import StatusBadge from '../../../components/common/StatusBadge';
import { formatMoney } from '../../../components/projects/ProjectAgreementCard';
import PinnedRenderViewer from '../../../components/revisions/PinnedRenderViewer';
import RevisionTimeline from '../../../components/revisions/RevisionTimeline';
import ChangeOrderPanel from '../../../components/changeOrders/ChangeOrderPanel';
import RenderVersionCompareModal from '../../../components/deliverables/RenderVersionCompareModal';
import reviewPortalService from '../../../services/reviewPortalService';

export default function ClientReviewPortalPage() {
  const params = useParams();
  const token = params?.token;

  const [portalData, setPortalData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [selectedDeliverableId, setSelectedDeliverableId] = useState(null);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [approvingId, setApprovingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [activeSection, setActiveSection] = useState('RENDERS'); // 'RENDERS', 'REVISIONS', 'CHANGE_ORDERS', 'HISTORY'

  const fetchPortalData = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError('');
      const data = await reviewPortalService.getReviewPortal(token);
      setPortalData(data);
      if (data?.deliverables?.length > 0) {
        setSelectedDeliverableId((prev) =>
          prev && data.deliverables.some((d) => d._id === prev) ? prev : data.deliverables[0]._id
        );
      }
    } catch (err) {
      setError(err?.message || 'Unable to load this client review link.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPortalData();
  }, [fetchPortalData]);

  if (loading && !portalData) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-slate-400">
        <Clock className="w-8 h-8 animate-spin mx-auto mb-3 text-sky-400" />
        <p className="text-sm">Loading private client review portal...</p>
      </div>
    );
  }

  if (error && !portalData) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="arch-card p-8 text-center space-y-3 border border-rose-800 bg-rose-950/30">
          <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">Review Link Unavailable</h1>
          <p className="text-xs text-rose-200 leading-relaxed">{error}</p>
          <p className="text-[11px] text-slate-400">
            Please contact your visualization studio to request an updated review link.
          </p>
        </div>
      </div>
    );
  }

  const {
    workspace,
    project,
    commercialSummary,
    deliverables = [],
    revisions = [],
    changeOrders = [],
    recentActivity = []
  } = portalData || {};

  const currency = commercialSummary?.currency || project?.agreement?.currency || 'INR';
  const brandName = workspace?.branding?.brandName || workspace?.name || 'Visualization Studio';
  const brandColor = workspace?.branding?.primaryColor || '#0284c7';

  const selectedDeliverable =
    deliverables.find((d) => d._id === selectedDeliverableId) || deliverables[0] || null;

  const imageDeliverables = deliverables.filter(
    (d) => ['IMAGE_RENDER', 'STAGED_IMAGE'].includes(d.deliverableType) || d.asset?.mimeType?.startsWith('image/')
  );

  const pendingChangeOrders = changeOrders.filter((co) => co.status === 'AWAITING_APPROVAL');

  const handleApproveDeliverable = async (deliverable) => {
    if (!window.confirm(`Approve "${deliverable.title}" (v${deliverable.version}) as final deliverable?`)) {
      return;
    }
    try {
      setApprovingId(deliverable._id);
      setError('');
      await reviewPortalService.approveDeliverable(token, deliverable._id, {
        clientName: project?.agreement?.clientName || project?.ownerName || 'Client'
      });
      setSuccessMsg(`Approved ${deliverable.title} (v${deliverable.version})!`);
      await fetchPortalData();
    } catch (err) {
      setError(err?.message || 'Failed to approve deliverable');
    } finally {
      setApprovingId(null);
    }
  };

  const handleDownload = async (deliverable) => {
    try {
      setDownloadingId(deliverable._id);
      await reviewPortalService.downloadDeliverableFile(
        token,
        deliverable._id,
        deliverable.asset?.originalName || deliverable.title
      );
    } catch (err) {
      setError(err?.message || 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Studio-Branded Header */}
      <div
        className="arch-card p-6 border-t-4 space-y-4"
        style={{ borderTopColor: brandColor }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-sky-400">
              <Building2 className="w-3.5 h-3.5" />
              <span>{brandName} &bull; Client Review Portal</span>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-white tracking-tight">{project.name}</h1>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                {project.projectCode}
              </span>
              <StatusBadge status={project.status} />
            </div>
            {project.agreement?.clientName && (
              <p className="text-xs text-slate-400">
                Prepared for <strong className="text-slate-200">{project.agreement.clientName}</strong>
              </p>
            )}
          </div>

          {pendingChangeOrders.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveSection('CHANGE_ORDERS')}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shrink-0"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>
                {pendingChangeOrders.length} Change Order{pendingChangeOrders.length > 1 ? 's' : ''} Awaiting Approval
              </span>
            </button>
          )}
        </div>

        {/* 4-Card Agreement & Commercial Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-800/80">
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1">
              <IndianRupee className="w-3 h-3 text-emerald-400" />
              Agreed Project Price
            </p>
            <p className="text-base font-bold text-white mt-1">
              {formatMoney(commercialSummary?.originalPrice, currency)}
            </p>
            {commercialSummary?.approvedAdditionalAmount > 0 && (
              <p className="text-[11px] font-mono text-emerald-400 mt-0.5">
                Revised Total: {formatMoney(commercialSummary.revisedPrice, currency)}
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1">
              <RefreshCw className="w-3 h-3 text-sky-400" />
              Remaining Included Rounds
            </p>
            <p className="text-base font-bold text-sky-300 mt-1">
              {commercialSummary?.remainingRevisionRounds ?? 0} of {commercialSummary?.includedRevisionRounds ?? 2} Left
            </p>
            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
              {commercialSummary?.usedRevisionRounds ?? 0} round(s) used
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-indigo-400" />
              Agreed Deliverables
            </p>
            <p className="text-xs font-semibold text-slate-200 mt-1 line-clamp-2">
              {project.agreement?.agreedDeliverablesSummary || `${deliverables.length} deliverable(s)`}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[10px] uppercase font-mono text-slate-500">Extra Scope Rate</p>
            <p className="text-base font-bold text-amber-300 mt-1">
              {project.agreement?.extraCameraAnglePrice > 0
                ? formatMoney(project.agreement.extraCameraAnglePrice, currency)
                : 'Per Quote'}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
              {project.agreement?.majorChangePolicy || 'Change Order required for extra views'}
            </p>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 text-xs overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveSection('RENDERS')}
          className={`pb-3 px-3 font-medium border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeSection === 'RENDERS'
              ? 'border-sky-500 text-sky-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Renders &amp; Pin Review ({deliverables.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('CHANGE_ORDERS')}
          className={`pb-3 px-3 font-medium border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeSection === 'CHANGE_ORDERS'
              ? 'border-sky-500 text-sky-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Change Orders ({changeOrders.length})</span>
          {pendingChangeOrders.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px]">
              {pendingChangeOrders.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('REVISIONS')}
          className={`pb-3 px-3 font-medium border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeSection === 'REVISIONS'
              ? 'border-sky-500 text-sky-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          <span>Revision Requests &amp; Scope ({revisions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('HISTORY')}
          className={`pb-3 px-3 font-medium border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeSection === 'HISTORY'
              ? 'border-sky-500 text-sky-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Decision History ({recentActivity.length})</span>
        </button>
      </div>

      {/* SECTION 1: RENDERS & PIN REVIEW */}
      {activeSection === 'RENDERS' && (
        <div className="space-y-5">
          {deliverables.length === 0 ? (
            <div className="arch-card p-12 text-center space-y-2">
              <Layers className="w-8 h-8 text-slate-500 mx-auto" />
              <h3 className="text-sm font-semibold text-white">No Renders Released Yet</h3>
              <p className="text-xs text-slate-400">
                Your visualization studio is preparing the first deliverables. They will appear here as soon as they are ready for review.
              </p>
            </div>
          ) : (
            <>
              {/* Version / Deliverable Switcher Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {deliverables.map((d) => (
                    <button
                      key={d._id}
                      type="button"
                      onClick={() => setSelectedDeliverableId(d._id)}
                      className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition ${
                        selectedDeliverable?._id === d._id
                          ? 'bg-sky-950/80 border-sky-500 text-white shadow'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="font-mono font-bold text-sky-400">v{d.version}</span>
                      <span className="truncate max-w-[160px]">{d.title}</span>
                      <StatusBadge status={d.reviewStatus} />
                    </button>
                  ))}
                </div>

                {imageDeliverables.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setIsCompareOpen(true)}
                    className="arch-button-secondary text-xs py-2 px-3.5 flex items-center gap-1.5"
                  >
                    <GitCompare className="w-4 h-4 text-sky-400" />
                    <span>Compare v1 vs v2</span>
                  </button>
                )}
              </div>

              {/* Active Deliverable Review Card */}
              {selectedDeliverable && (
                <div className="arch-card p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-sky-400 bg-sky-950 px-2 py-0.5 rounded border border-sky-800">
                          v{selectedDeliverable.version}
                        </span>
                        <h2 className="text-lg font-bold text-white">{selectedDeliverable.title}</h2>
                        <StatusBadge status={selectedDeliverable.reviewStatus} />
                      </div>
                      {selectedDeliverable.notes && (
                        <p className="text-xs text-slate-400 mt-1">{selectedDeliverable.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {selectedDeliverable.reviewStatus !== 'APPROVED' ? (
                        <button
                          type="button"
                          disabled={approvingId === selectedDeliverable._id}
                          onClick={() => handleApproveDeliverable(selectedDeliverable)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {approvingId === selectedDeliverable._id ? 'Approving...' : 'Approve Final Render'}
                          </span>
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl bg-emerald-950 border border-emerald-700 text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            Approved
                            {selectedDeliverable.approvedAt
                              ? ` on ${new Date(selectedDeliverable.approvedAt).toLocaleDateString()}`
                              : ''}
                          </span>
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={downloadingId === selectedDeliverable._id}
                        onClick={() => handleDownload(selectedDeliverable)}
                        className="arch-button-primary text-xs py-2 px-3.5 flex items-center gap-1.5"
                      >
                        <Download className="w-4 h-4" />
                        <span>{downloadingId === selectedDeliverable._id ? 'Downloading...' : 'Download High-Res'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Interactive Pin-on-Image Viewer & Revision Form */}
                  <PinnedRenderViewer
                    imageUrl={reviewPortalService.getPreviewUrl(token, selectedDeliverable._id)}
                    deliverable={selectedDeliverable}
                    revisions={revisions}
                    currency={currency}
                    canAddPin={selectedDeliverable.reviewStatus !== 'APPROVED'}
                    askClientName={true}
                    allowAttachment={true}
                    defaultClientName={project?.agreement?.clientName || ''}
                    getAttachmentUrl={(revId) => reviewPortalService.getRevisionAttachmentUrl(token, revId)}
                    onSubmitPin={async ({ deliverableId, description, pin, clientName, clientEmail, file }) => {
                      await reviewPortalService.submitRevision(token, deliverableId, {
                        description,
                        pin,
                        clientName,
                        clientEmail,
                        file
                      });
                      setSuccessMsg('Revision request sent to your Project Manager for scope review!');
                      await fetchPortalData();
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* SECTION 2: CHANGE ORDERS */}
      {activeSection === 'CHANGE_ORDERS' && (
        <ChangeOrderPanel
          projectId={project._id}
          changeOrders={changeOrders}
          revisions={revisions}
          commercialSummary={commercialSummary}
          canCreate={false}
          canRespond={true}
          onRespondOverride={async (coId, { decision, responseNotes }) => {
            await reviewPortalService.respondToChangeOrder(token, coId, {
              decision,
              responseNotes,
              clientName: project?.agreement?.clientName || 'Client'
            });
            setSuccessMsg(`Change Order ${decision.toLowerCase()} successfully.`);
          }}
          onChanged={fetchPortalData}
        />
      )}

      {/* SECTION 3: REVISIONS & SCOPE */}
      {activeSection === 'REVISIONS' && (
        <RevisionTimeline
          revisions={revisions}
          commercialSummary={commercialSummary}
          canManage={false}
          canAssess={false}
        />
      )}

      {/* SECTION 4: DECISION HISTORY */}
      {activeSection === 'HISTORY' && (
        <div className="arch-card p-6 space-y-4">
          <h3 className="text-xs font-semibold text-white uppercase tracking-wider font-mono">
            Verified Project &amp; Approval History
          </h3>
          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500">No recorded decisions yet.</p>
          ) : (
            <div className="space-y-4 border-l-2 border-slate-800 ml-3 pl-4 py-1">
              {recentActivity.map((log) => (
                <div key={log._id} className="relative">
                  <div className="absolute -left-[23px] top-1 w-2.5 h-2.5 rounded-full bg-sky-500 ring-4 ring-slate-950" />
                  <p className="text-xs font-medium text-slate-200">{log.action.replace(/_/g, ' ')}</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                    {log.actorName ? `By ${log.actorName} • ` : ''}
                    {new Date(log.timestamp).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Compare Versions Modal */}
      <RenderVersionCompareModal
        versions={imageDeliverables}
        getImageUrl={(id) => reviewPortalService.getPreviewUrl(token, id)}
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
      />
    </div>
  );
}
