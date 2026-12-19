'use client';

import React, { useState } from 'react';
import { Link2, Copy, Check, RefreshCw, ShieldOff, ExternalLink, AlertTriangle, Mail, CheckCircle2, UserPlus } from 'lucide-react';
import projectService from '../../services/projectService';

export default function ReviewLinkCard({ project, canManage = false, onUpdated }) {
  const [loading, setLoading] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [clientEmail, setClientEmail] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitingClient, setInvitingClient] = useState(false);
  const [copied, setCopied] = useState(false);
  const [emailStatus, setEmailStatus] = useState('');
  const [error, setError] = useState('');

  if (!project) return null;

  const isEnabled = Boolean(project.reviewLinkEnabled && project.reviewToken);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const reviewUrl = isEnabled ? `${origin}/review/${project.reviewToken}` : '';

  const handleGenerateOrRotate = async () => {
    if (isEnabled && !window.confirm('Rotating this link will immediately invalidate the previous client link. Continue?')) {
      return;
    }
    try {
      setLoading(true);
      setError('');
      await projectService.generateReviewLink(project._id);
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err?.message || 'Failed to generate client review link');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!window.confirm('Revoke this private client review link? Clients will no longer be able to open it.')) {
      return;
    }
    try {
      setLoading(true);
      setError('');
      await projectService.revokeReviewLink(project._id);
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err?.message || 'Failed to revoke review link');
    } finally {
      setLoading(false);
    }
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    if (!clientEmail.trim()) return;
    try {
      setSendingEmail(true);
      setError('');
      setEmailStatus('');
      const res = await projectService.sendReviewLinkEmail(project._id, {
        recipientEmail: clientEmail.trim()
      });
      if (res?.emailResult?.sent) {
        setEmailStatus(`Review link sent to ${res.recipientEmail}.`);
      } else {
        setEmailStatus(`Link prepared for ${res.recipientEmail}.`);
      }
      setClientEmail('');
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err?.message || 'Failed to dispatch review link email');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleInviteExternalClient = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    try {
      setInvitingClient(true);
      setError('');
      setEmailStatus('');
      const res = await projectService.inviteExternalClient(project._id, {
        email: inviteEmail.trim(),
        clientName: project.agreement?.clientName || ''
      });
      setEmailStatus(`Client account invitation prepared for ${res.email}.`);
      setInviteEmail('');
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err?.message || 'Failed to send client account invite');
    } finally {
      setInvitingClient(false);
    }
  };

  const handleCopy = () => {
    if (!reviewUrl) return;
    navigator.clipboard.writeText(reviewUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="arch-card p-5 border border-slate-800 bg-slate-900/70 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-indigo-950/80 border border-indigo-800 text-indigo-400">
            <Link2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                Private Client Review Portal Link
              </h3>
              <span
                className={`px-2 py-0.5 text-[10px] font-mono rounded-full border ${
                  isEnabled
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {isEnabled ? 'ACTIVE' : 'DISABLED'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Share one frictionless link so your client can view renders, drop revision pins, approve change orders, and sign off without a separate account.
            </p>
          </div>
        </div>

        {canManage && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleGenerateOrRotate}
              disabled={loading}
              className="arch-button-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isEnabled ? 'Rotate Link' : 'Generate Client Link'}</span>
            </button>

            {isEnabled && (
              <button
                type="button"
                onClick={handleRevoke}
                disabled={loading}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-950/70 border border-rose-800 text-rose-300 hover:bg-rose-900/70 transition flex items-center gap-1.5"
              >
                <ShieldOff className="w-3.5 h-3.5" />
                <span>Revoke</span>
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {emailStatus && (
        <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{emailStatus}</span>
        </div>
      )}

      {isEnabled && (
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              readOnly
              value={reviewUrl}
              className="arch-input text-xs font-mono text-sky-300 bg-slate-950/90 flex-1"
              onClick={(e) => e.target.select()}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="arch-button-secondary text-xs py-2 px-3 flex items-center gap-1.5 shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Link'}</span>
              </button>
              <a
                href={reviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="arch-button-secondary text-xs py-2 px-3 flex items-center gap-1.5 shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                <span>Open Portal</span>
              </a>
            </div>
          </div>

          {canManage && (
            <div className="space-y-2">
              <form onSubmit={handleSendEmail} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Client email (e.g., client@abcdevelopers.com)"
                  className="arch-input text-xs flex-1"
                />
                <button
                  type="submit"
                  disabled={sendingEmail || !clientEmail.trim()}
                  className="arch-button-secondary text-xs py-2 px-3 flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                >
                  <Mail className="w-3.5 h-3.5 text-sky-400" />
                  <span>{sendingEmail ? 'Sending...' : 'Email Link to Client'}</span>
                </button>
              </form>

              <form onSubmit={handleInviteExternalClient} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Invite client with dedicated login"
                  className="arch-input text-xs flex-1"
                />
                <button
                  type="submit"
                  disabled={invitingClient || !inviteEmail.trim()}
                  className="arch-button-secondary text-xs py-2 px-3 flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{invitingClient ? 'Inviting...' : 'Invite Client Account'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
