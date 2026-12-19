const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const config = require('../config/env');
const EmailOutbox = require('../models/EmailOutbox');

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHref(url) {
  const raw = String(url || '').trim();
  if (/^https?:\/\//i.test(raw)) {
    return escapeHtml(raw);
  }
  return '#';
}

class EmailService {
  constructor() {
    this._transporter = null;
    if (config.env !== 'test') {
      const timer = setInterval(() => {
        this.processOutbox().catch(() => {});
      }, 60000);
      if (timer.unref) timer.unref();
    }
  }

  isSmtpConfigured() {
    return Boolean(config.email?.host && config.email?.user && config.email?.pass);
  }

  isBrevoApiConfigured() {
    return Boolean(config.email?.brevoApiKey);
  }

  isConfigured() {
    return this.isSmtpConfigured() || this.isBrevoApiConfigured();
  }

  getTransporter() {
    if (!this.isSmtpConfigured()) return null;
    if (!this._transporter) {
      this._transporter = nodemailer.createTransport({
        host: config.email.host,
        port: config.email.port || 587,
        secure: Number(config.email.port) === 465,
        auth: {
          user: config.email.user,
          pass: config.email.pass
        }
      });
    }
    return this._transporter;
  }

  async _sendViaBrevoApi({ to, subject, text, html }) {
    const senderEmail = config.email.from || 'noreply@archvizon.com';
    const senderName = config.email.fromName || 'Archvizon';
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': config.email.brevoApiKey
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        subject,
        ...(html ? { htmlContent: html } : {}),
        ...(text ? { textContent: text } : {})
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.message || `Brevo API failed with status ${response.status}`);
    }
    return { sent: true, provider: 'brevo-api', messageId: data.messageId || 'brevo-sent', to };
  }

  async _dispatchTransport({ to, subject, text, html }) {
    const fromEmail = config.email.from || 'noreply@archvizon.com';
    const fromHeader = config.email.fromName ? `"${config.email.fromName}" <${fromEmail}>` : fromEmail;

    if (this.isBrevoApiConfigured()) {
      try {
        return await this._sendViaBrevoApi({ to, subject, text, html });
      } catch (apiError) {
        if (this.isSmtpConfigured()) {
          const transporter = this.getTransporter();
          const info = await transporter.sendMail({
            from: fromHeader,
            to,
            subject,
            text,
            html
          });
          return { sent: true, provider: 'smtp', messageId: info.messageId, to };
        }
        throw apiError;
      }
    }

    if (this.isSmtpConfigured()) {
      const transporter = this.getTransporter();
      const info = await transporter.sendMail({
        from: fromHeader,
        to,
        subject,
        text,
        html
      });
      return { sent: true, provider: 'smtp', messageId: info.messageId, to };
    }

    throw new Error('No email transport configured');
  }

  async sendEmail({ to, subject, text, html }) {
    if (!to || !subject) {
      return { sent: false, reason: 'missing_recipient_or_subject' };
    }

    if (!this.isConfigured()) {
      if (config.env !== 'test') {
        console.log(`[EmailService] SMTP not configured. Would send to=${to} subject="${subject}"`);
      }
      return { sent: false, simulated: true, to, subject };
    }

    try {
      return await this._dispatchTransport({ to, subject, text, html });
    } catch (error) {
      console.error(`[EmailService] Failed to send email to ${to}:`, error.message);
      let queued = false;
      if (mongoose.connection.readyState === 1) {
        try {
          await EmailOutbox.create({
            to,
            subject,
            text: text || '',
            html: html || '',
            status: 'PENDING',
            attempts: 1,
            nextRetryAt: new Date(Date.now() + 60000),
            lastError: error.message
          });
          queued = true;
        } catch {
          queued = false;
        }
      }
      return { sent: false, queued, error: error.message };
    }
  }

  async processOutbox(limit = 20) {
    if (!this.isConfigured() || mongoose.connection.readyState !== 1) {
      return { processed: 0, sent: 0, failed: 0 };
    }

    const due = await EmailOutbox.find({
      status: 'PENDING',
      nextRetryAt: { $lte: new Date() }
    })
      .sort({ nextRetryAt: 1 })
      .limit(limit);

    let sent = 0;
    let failed = 0;

    for (const item of due) {
      try {
        await this._dispatchTransport({
          to: item.to,
          subject: item.subject,
          text: item.text,
          html: item.html
        });
        item.status = 'SENT';
        item.sentAt = new Date();
        await item.save();
        sent += 1;
      } catch (err) {
        item.attempts += 1;
        item.lastError = err.message;
        if (item.attempts >= item.maxAttempts) {
          item.status = 'FAILED';
          failed += 1;
        } else {
          const backoffMs = Math.min(3600000, 60000 * Math.pow(2, item.attempts - 1));
          item.nextRetryAt = new Date(Date.now() + backoffMs);
        }
        await item.save();
      }
    }

    return { processed: due.length, sent, failed };
  }

  async sendVerificationEmail({ to, name, verificationToken }) {
    const escName = escapeHtml(name || 'User');
    const escToken = escapeHtml(verificationToken);
    const primaryClientUrl = (config.clientUrl || 'http://localhost:3000').split(',')[0].trim().replace(/\/$/, '');
    const verifyUrl = `${primaryClientUrl}/login?verifyToken=${encodeURIComponent(verificationToken)}`;
    const safeHref = sanitizeHref(verifyUrl);

    const subject = 'Archvizon — Verify Your Email Address';
    const text = [
      `Hello ${name || 'User'},`,
      '',
      'Please verify your email address for your Archvizon account.',
      `Verification link: ${verifyUrl}`,
      `Verification code: ${verificationToken}`
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #0284c7;">Verify Your Archvizon Email</h2>
        <p>Hello ${escName},</p>
        <p>Click below to verify your email address:</p>
        <p style="margin: 20px 0;">
          <a href="${safeHref}" style="background: #0284c7; color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">Verify Email</a>
        </p>
        <p style="font-size: 12px; color: #475569;">Or use verification code: <code>${escToken}</code></p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendClientInviteEmail({ to, clientName, studioName, projectName, projectCode, inviteUrl, inviteToken }) {
    const escClient = escapeHtml(clientName || 'Client');
    const escStudio = escapeHtml(studioName || 'Visualization Studio');
    const escProject = escapeHtml(projectName);
    const escCode = escapeHtml(projectCode);
    const safeHref = sanitizeHref(inviteUrl);
    const escToken = escapeHtml(inviteToken);

    const subject = `${studioName || 'Archvizon'}: You've been invited to collaborate on ${projectName}`;
    const text = [
      `Hello ${clientName || 'Client'},`,
      '',
      `${studioName || 'A visualization studio'} has invited you to create a client portal login for "${projectName}" (${projectCode}).`,
      `Accept invite: ${inviteUrl}`,
      `Invite code: ${inviteToken}`
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #0284c7;">${escStudio} — Client Project Access</h2>
        <p>Hello ${escClient},</p>
        <p>You have been invited to access <strong>${escProject}</strong> (<code>${escCode}</code>) with a dedicated client account.</p>
        <p style="margin: 20px 0;">
          <a href="${safeHref}" style="background: #0284c7; color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">Accept Project Invitation</a>
        </p>
        <p style="font-size: 12px; color: #475569;">Invite token: <code>${escToken}</code></p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendReviewLinkEmail({ to, clientName, studioName, projectName, projectCode, reviewUrl, customMessage = '' }) {
    const safeStudio = studioName || 'Your Visualization Studio';
    const safeClient = clientName || 'Client';
    const escStudio = escapeHtml(safeStudio);
    const escClient = escapeHtml(safeClient);
    const escProjectName = escapeHtml(projectName);
    const escProjectCode = escapeHtml(projectCode);
    const escCustomMessage = escapeHtml(customMessage);
    const safeHref = sanitizeHref(reviewUrl);
    const escReviewUrl = escapeHtml(reviewUrl);

    const subject = `${safeStudio}: Client Review Portal Ready — ${projectName} (${projectCode})`;
    const text = [
      `Hello ${safeClient},`,
      '',
      `${safeStudio} has shared a private client review link for "${projectName}" (${projectCode}).`,
      customMessage ? `\nNote from studio: ${customMessage}\n` : '',
      `Open your review portal here (no login required): ${reviewUrl}`,
      '',
      'You can view render versions, drop numbered revision pins on images, review change orders, and approve final deliverables.'
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #0284c7;">${escStudio} — Client Review Portal</h2>
        <p>Hello ${escClient},</p>
        <p>Your visualization deliverables for <strong>${escProjectName}</strong> (<code>${escProjectCode}</code>) are ready for review.</p>
        ${customMessage ? `<p style="padding: 12px; background: #f1f5f9; border-left: 3px solid #0284c7;">${escCustomMessage}</p>` : ''}
        <p style="margin: 24px 0;">
          <a href="${safeHref}" style="background: #0284c7; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
            Open Client Review Portal
          </a>
        </p>
        <p style="font-size: 12px; color: #475569;">Direct link: ${escReviewUrl}</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendChangeOrderCreatedEmail({ to, clientName, projectName, title, currency, originalPrice, additionalAmount, revisedPrice, reviewUrl = '' }) {
    const escClient = escapeHtml(clientName || 'Client');
    const escProjectName = escapeHtml(projectName);
    const escTitle = escapeHtml(title);
    const escCurrency = escapeHtml(currency);
    const escOriginal = escapeHtml(originalPrice);
    const escAdditional = escapeHtml(additionalAmount);
    const escRevised = escapeHtml(revisedPrice);
    const safeHref = sanitizeHref(reviewUrl);

    const subject = `Change Order Awaiting Approval: ${title} (${projectName})`;
    const text = [
      `Hello ${clientName || 'Client'},`,
      '',
      `A new Additional Work Proposal (Change Order) has been issued for "${projectName}": ${title}`,
      `Original Price: ${currency} ${originalPrice}`,
      `Additional Work: +${currency} ${additionalAmount}`,
      `Revised Total: ${currency} ${revisedPrice}`,
      reviewUrl ? `\nReview and Approve/Decline here: ${reviewUrl}` : ''
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #d97706;">Additional Work Proposal (Change Order)</h2>
        <p>Hello ${escClient},</p>
        <p>A Change Order for <strong>${escProjectName}</strong> requires your decision before work begins:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Proposal</strong></td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${escTitle}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">Original Price</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${escCurrency} ${escOriginal}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">Additional Work</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #d97706;">+${escCurrency} ${escAdditional}</td></tr>
          <tr><td style="padding: 8px;"><strong>Revised Total</strong></td><td style="padding: 8px; color: #059669;"><strong>${escCurrency} ${escRevised}</strong></td></tr>
        </table>
        ${reviewUrl ? `<p><a href="${safeHref}" style="background: #0284c7; color: #fff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">Review Proposal</a></p>` : ''}
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendChangeOrderDecisionEmail({ to, recipientName, projectName, title, decision, respondedByName, currency, revisedPrice }) {
    const escRecipient = escapeHtml(recipientName || 'Studio Team');
    const escRespondedBy = escapeHtml(respondedByName || 'Client');
    const escTitle = escapeHtml(title);
    const escProjectName = escapeHtml(projectName);
    const escDecision = escapeHtml(decision);
    const escCurrency = escapeHtml(currency);
    const escRevised = escapeHtml(revisedPrice);

    const subject = `Change Order ${decision}: ${title} (${projectName})`;
    const text = [
      `Hello ${recipientName || 'Studio Team'},`,
      '',
      `${respondedByName || 'The client'} has ${decision} the Change Order "${title}" for "${projectName}".`,
      `Revised Project Total: ${currency} ${revisedPrice}`
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2>Change Order ${escDecision}</h2>
        <p>Hello ${escRecipient},</p>
        <p><strong>${escRespondedBy}</strong> has marked the Change Order <strong>${escTitle}</strong> on <strong>${escProjectName}</strong> as <strong>${escDecision}</strong>.</p>
        <p>Revised Project Total: <strong>${escCurrency} ${escRevised}</strong></p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendPasswordResetEmail({ to, name, resetUrl, resetToken = '' }) {
    const escName = escapeHtml(name || 'User');
    const escResetUrl = escapeHtml(resetUrl);
    const safeHref = sanitizeHref(resetUrl);
    const escToken = escapeHtml(resetToken);
    const subject = 'Archvizon — Password Reset Request';
    const text = [
      `Hello ${name || 'User'},`,
      '',
      'We received a request to reset your Archvizon password.',
      `Reset password here: ${resetUrl}`,
      resetToken ? `Reset token: ${resetToken}` : '',
      '',
      'This link expires in 1 hour. If you did not request this, you can safely ignore this email.'
    ]
      .filter(Boolean)
      .join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #0284c7;">Archvizon Password Reset</h2>
        <p>Hello ${escName},</p>
        <p>We received a request to reset your Archvizon account password. This link expires in 1 hour.</p>
        <p style="margin: 20px 0;">
          <a href="${safeHref}" style="background: #0284c7; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 12px; color: #475569; word-break: break-all;">Direct link: ${escResetUrl}</p>
        ${resetToken ? `<p style="padding: 10px; background: #f1f5f9; border-left: 3px solid #0284c7; font-family: monospace; font-size: 12px; word-break: break-all;">Reset code: ${escToken}</p>` : ''}
        <p style="font-size: 12px; color: #475569;">If you did not request a password reset, please ignore this email.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendRevisionSubmittedToPmEmail({
    to,
    pmName,
    clientName,
    clientEmail = '',
    projectName,
    projectCode,
    deliverableTitle,
    version,
    description,
    pinLabel = '',
    viaReviewLink = false
  }) {
    const escPm = escapeHtml(pmName || 'Project Manager');
    const escClient = escapeHtml(clientName || 'Client');
    const escClientEmail = escapeHtml(clientEmail);
    const escProjectName = escapeHtml(projectName);
    const escProjectCode = escapeHtml(projectCode);
    const escDelivTitle = escapeHtml(deliverableTitle || 'Render');
    const escVersion = escapeHtml(version || 1);
    const escPinLabel = escapeHtml(pinLabel);
    const escDescription = escapeHtml(description);

    const subject = `New Revision Request Pending Scope Review: ${projectName} (${projectCode})`;
    const text = [
      `Hello ${pmName || 'Project Manager'},`,
      '',
      `${clientName || 'Client'}${clientEmail ? ` (${clientEmail})` : ''} submitted a revision request${viaReviewLink ? ' via the Client Review Portal' : ''} on "${projectName}" (${projectCode}).`,
      `Deliverable: ${deliverableTitle || 'Render'} (v${version || 1})`,
      pinLabel ? `Pinned Area: ${pinLabel}` : '',
      `Feedback: "${description}"`,
      '',
      'Action Required: Please review and classify this request (Included, Studio Correction, or Additional Work) before assigning it to the artist.'
    ]
      .filter(Boolean)
      .join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #d97706;">Client Revision Request — PM Review Required</h2>
        <p>Hello ${escPm},</p>
        <p><strong>${escClient}</strong>${clientEmail ? ` (&lt;${escClientEmail}&gt;)` : ''} submitted a revision request${viaReviewLink ? ' via the Client Review Portal' : ''}.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 14px 0;">
          <tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;"><strong>Project</strong></td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${escProjectName} (${escProjectCode})</td></tr>
          <tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;"><strong>Deliverable</strong></td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${escDelivTitle} (v${escVersion})</td></tr>
          ${pinLabel ? `<tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;"><strong>Pinned Area</strong></td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${escPinLabel}</td></tr>` : ''}
        </table>
        <p style="padding: 12px; background: #fffbeb; border-left: 3px solid #d97706;">${escDescription}</p>
        <p style="font-size: 12px; color: #475569;">Please log in to your Archvizon studio workspace to assess scope before releasing it to the visualization artist.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }
}

module.exports = new EmailService();
