const nodemailer = require('nodemailer');
const config = require('../config/env');

class EmailService {
  constructor() {
    this._transporter = null;
  }

  isConfigured() {
    return Boolean(config.email?.host && config.email?.user && config.email?.pass);
  }

  getTransporter() {
    if (!this.isConfigured()) return null;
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
      const transporter = this.getTransporter();
      const info = await transporter.sendMail({
        from: config.email.from || 'noreply@archvizon.com',
        to,
        subject,
        text,
        html
      });
      return { sent: true, messageId: info.messageId, to };
    } catch (error) {
      console.error(`[EmailService] Failed to send email to ${to}:`, error.message);
      return { sent: false, error: error.message };
    }
  }

  async sendReviewLinkEmail({ to, clientName, studioName, projectName, projectCode, reviewUrl, customMessage = '' }) {
    const safeStudio = studioName || 'Your Visualization Studio';
    const safeClient = clientName || 'Client';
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
        <h2 style="color: #0284c7;">${safeStudio} — Client Review Portal</h2>
        <p>Hello ${safeClient},</p>
        <p>Your visualization deliverables for <strong>${projectName}</strong> (<code>${projectCode}</code>) are ready for review.</p>
        ${customMessage ? `<p style="padding: 12px; background: #f1f5f9; border-left: 3px solid #0284c7;">${customMessage}</p>` : ''}
        <p style="margin: 24px 0;">
          <a href="${reviewUrl}" style="background: #0284c7; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
            Open Client Review Portal
          </a>
        </p>
        <p style="font-size: 12px; color: #475569;">Direct link: ${reviewUrl}</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendChangeOrderCreatedEmail({ to, clientName, projectName, title, currency, originalPrice, additionalAmount, revisedPrice, reviewUrl = '' }) {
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
        <p>Hello ${clientName || 'Client'},</p>
        <p>A Change Order for <strong>${projectName}</strong> requires your decision before work begins:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;"><strong>Proposal</strong></td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${title}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">Original Price</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${currency} ${originalPrice}</td></tr>
          <tr><td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">Additional Work</td><td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #d97706;">+${currency} ${additionalAmount}</td></tr>
          <tr><td style="padding: 8px;"><strong>Revised Total</strong></td><td style="padding: 8px; color: #059669;"><strong>${currency} ${revisedPrice}</strong></td></tr>
        </table>
        ${reviewUrl ? `<p><a href="${reviewUrl}" style="background: #0284c7; color: #fff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">Review Proposal</a></p>` : ''}
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendChangeOrderDecisionEmail({ to, recipientName, projectName, title, decision, respondedByName, currency, revisedPrice }) {
    const subject = `Change Order ${decision}: ${title} (${projectName})`;
    const text = [
      `Hello ${recipientName || 'Studio Team'},`,
      '',
      `${respondedByName || 'The client'} has ${decision} the Change Order "${title}" for "${projectName}".`,
      `Revised Project Total: ${currency} ${revisedPrice}`
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2>Change Order ${decision}</h2>
        <p>Hello ${recipientName || 'Studio Team'},</p>
        <p><strong>${respondedByName || 'Client'}</strong> has marked the Change Order <strong>${title}</strong> on <strong>${projectName}</strong> as <strong>${decision}</strong>.</p>
        <p>Revised Project Total: <strong>${currency} ${revisedPrice}</strong></p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }

  async sendPasswordResetEmail({ to, name, resetUrl }) {
    const subject = 'Archvizon — Password Reset Request';
    const text = [
      `Hello ${name || 'User'},`,
      '',
      'We received a request to reset your Archvizon password.',
      `Reset token / link: ${resetUrl}`,
      '',
      'This token expires in 1 hour. If you did not request this, you can safely ignore this email.'
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #0284c7;">Archvizon Password Reset</h2>
        <p>Hello ${name || 'User'},</p>
        <p>We received a request to reset your Archvizon account password. This token expires in 1 hour.</p>
        <p style="padding: 12px; background: #f1f5f9; border-left: 3px solid #0284c7; font-family: monospace; word-break: break-all;">${resetUrl}</p>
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
        <p>Hello ${pmName || 'Project Manager'},</p>
        <p><strong>${clientName || 'Client'}</strong>${clientEmail ? ` (&lt;${clientEmail}&gt;)` : ''} submitted a revision request${viaReviewLink ? ' via the Client Review Portal' : ''}.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 14px 0;">
          <tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;"><strong>Project</strong></td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${projectName} (${projectCode})</td></tr>
          <tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;"><strong>Deliverable</strong></td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${deliverableTitle || 'Render'} (v${version || 1})</td></tr>
          ${pinLabel ? `<tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;"><strong>Pinned Area</strong></td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${pinLabel}</td></tr>` : ''}
        </table>
        <p style="padding: 12px; background: #fffbeb; border-left: 3px solid #d97706;">${description}</p>
        <p style="font-size: 12px; color: #475569;">Please log in to your Archvizon studio workspace to assess scope before releasing it to the visualization artist.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }
}

module.exports = new EmailService();
