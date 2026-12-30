import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';
import { log } from '../lib/logger';
import { getSupabaseAdmin } from '../lib/supabase';

export interface NewJobNotificationAttachment {
  fileName: string;
  url: string;
  buffer?: Buffer;
  mimeType?: string;
  sizeBytes?: number;
}

export interface NewJobNotificationPayload {
  jobId: string;
  jobNumber: string;
  name: string;
  phone: string;
  email: string;
  service: string;
  description: string;
  attachments: NewJobNotificationAttachment[];
}

export interface DownloadLinkEmailFile {
  fileName: string;
  sizeBytes?: number;
  downloadUrl: string;
}

export interface DownloadLinkEmailPayload {
  to: string;
  itemTitle: string;
  orderNumber?: string;
  expiresMinutes?: number;
  files: DownloadLinkEmailFile[];
}

const DEFAULT_EMAIL_LOGO_URL =
  'https://res.cloudinary.com/qht1dcyy/image/upload/v1798527224/garments-one/general/garments-one-rnd-logo-1798527223611.png';

const MAX_SMTP_ATTACHMENTS_BYTES = 20 * 1024 * 1024; // 20 MB safe cap for SMTP delivery

let smtpTransporter: Transporter | null = null;

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export function getAdminNotifyRecipients(): string[] {
  return env.ADMIN_NOTIFY_EMAIL.split(',')
    .map((e) => e.trim())
    .filter(Boolean);
}

function getSmtpTransporter(): Transporter {
  if (!smtpTransporter) {
    const secure = env.SMTP_SECURE ?? env.SMTP_PORT === 465;
    smtpTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return smtpTransporter;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getPrimaryFrontendUrl(): string {
  const first = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .find(Boolean);
  return first || 'http://localhost:3000';
}

function buildWhatsAppReplyUrl(phone: string, name: string, jobNumber: string, service: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const text = `Hi ${name}, we received your Garments One custom job enquiry ${jobNumber} (${service}). How can we help you get started?`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function buildJobEmailHtml(
  payload: NewJobNotificationPayload,
  options?: { filesAttached?: boolean }
): string {
  const adminUrl = `${getPrimaryFrontendUrl()}/admin/jobs?job=${encodeURIComponent(payload.jobId)}`;
  const waUrl = buildWhatsAppReplyUrl(payload.phone, payload.name, payload.jobNumber, payload.service);
  const submittedAt = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });

  const hasAttachments = payload.attachments.length > 0;
  const attachmentsHtml = hasAttachments
    ? payload.attachments
        .map((att) => {
          const size = formatBytes(att.sizeBytes ?? att.buffer?.length);
          const safeUrl = escapeHtml(att.url);
          const safeName = escapeHtml(att.fileName);
          return `
            <tr>
              <td style="padding:10px 12px;border-bottom:1px solid #e9e5d9;font-size:13px;color:#171717;">
                <strong>${safeName}</strong>${size ? ` <span style="color:#686868;">(${escapeHtml(size)})</span>` : ''}
              </td>
              <td align="right" style="padding:10px 12px;border-bottom:1px solid #e9e5d9;font-size:13px;white-space:nowrap;">
                ${
                  att.url
                    ? `<a href="${safeUrl}" style="color:#7a5900;font-weight:700;text-decoration:underline;">Open file</a>`
                    : `<span style="color:#686868;">Attached</span>`
                }
              </td>
            </tr>`;
        })
        .join('')
    : `
      <tr>
        <td style="padding:12px;font-size:13px;color:#686868;">No reference files were uploaded with this enquiry.</td>
      </tr>`;

  const attachNote =
    hasAttachments && options?.filesAttached
      ? `<p style="margin:8px 0 0;font-size:12px;color:#1b6b3a;">&#10003; Uploaded files are also attached directly to this email.</p>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>New Custom Job ${escapeHtml(payload.jobNumber)}</title>
</head>
<body style="margin:0;padding:0;background-color:#faf5e6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#171717;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#faf5e6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e9e5d9;border-radius:10px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:#171717;padding:18px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <span style="display:inline-block;background-color:#ffffff;border-radius:6px;padding:6px 10px;line-height:0;">
                      <img
                        src="${escapeHtml(process.env.EMAIL_LOGO_URL || DEFAULT_EMAIL_LOGO_URL)}"
                        alt="Garments One Research &amp; Development"
                        width="165"
                        style="display:block;width:165px;max-width:100%;height:auto;border:0;"
                      />
                    </span>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;background-color:#e9b92e;color:#171717;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:5px 11px;border-radius:999px;">
                      New Job Enquiry
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Hero summary -->
          <tr>
            <td style="padding:24px 24px 16px;border-bottom:1px solid #e9e5d9;">
              <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#7a5900;">
                ${escapeHtml(payload.service)}
              </p>
              <h1 style="margin:6px 0 6px;font-size:24px;line-height:1.25;color:#171717;">
                Job ID: ${escapeHtml(payload.jobNumber)}
              </h1>
              <p style="margin:0;font-size:13px;color:#686868;">
                Submitted on ${escapeHtml(submittedAt)} IST
              </p>
            </td>
          </tr>

          <!-- Customer details -->
          <tr>
            <td style="padding:20px 24px 8px;">
              <h2 style="margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#686868;">
                Customer Details
              </h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#fffdf6;border:1px solid #e9e5d9;border-radius:8px;">
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #e9e5d9;font-size:13px;color:#686868;width:34%;">Name</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #e9e5d9;font-size:14px;font-weight:700;color:#171717;">${escapeHtml(payload.name)}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #e9e5d9;font-size:13px;color:#686868;">Phone / WhatsApp</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #e9e5d9;font-size:14px;font-weight:600;color:#171717;">
                    <a href="tel:${escapeHtml(payload.phone)}" style="color:#171717;text-decoration:none;">${escapeHtml(payload.phone)}</a>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;font-size:13px;color:#686868;">Email</td>
                  <td style="padding:10px 14px;font-size:14px;font-weight:600;color:#171717;">
                    <a href="mailto:${escapeHtml(payload.email)}" style="color:#7a5900;text-decoration:underline;">${escapeHtml(payload.email)}</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Requirement brief -->
          <tr>
            <td style="padding:16px 24px 8px;">
              <h2 style="margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#686868;">
                Requirement Brief
              </h2>
              <div style="background-color:#fffdf6;border:1px solid #e9e5d9;border-left:4px solid #e9b92e;border-radius:6px;padding:14px 16px;font-size:14px;line-height:1.6;color:#171717;">
                ${escapeHtml(payload.description).replace(/\n/g, '<br/>')}
              </div>
            </td>
          </tr>

          <!-- Attachments -->
          <tr>
            <td style="padding:16px 24px 20px;">
              <h2 style="margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#686868;">
                Reference Files (${payload.attachments.length})
              </h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e9e5d9;border-radius:8px;overflow:hidden;background-color:#ffffff;">
                ${attachmentsHtml}
              </table>
              ${attachNote}
            </td>
          </tr>

          <!-- CTA buttons -->
          <tr>
            <td style="padding:4px 24px 28px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="padding-right:10px;padding-bottom:8px;">
                    <a href="${escapeHtml(adminUrl)}" style="display:inline-block;background-color:#171717;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:11px 20px;border-radius:6px;">
                      Open in Admin Panel
                    </a>
                  </td>
                  <td style="padding-bottom:8px;">
                    <a href="${escapeHtml(waUrl)}" style="display:inline-block;background-color:#e9b92e;color:#171717;font-size:14px;font-weight:700;text-decoration:none;padding:11px 20px;border-radius:6px;">
                      WhatsApp Customer
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:12px 0 0;font-size:12px;color:#686868;">
                Tip: Hit <strong>Reply</strong> in your inbox to respond directly to ${escapeHtml(payload.email)}.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#171717;padding:14px 24px;font-size:12px;color:#a8a49c;text-align:center;">
              Garment One Research &amp; Development Pvt. Ltd. &bull; Automated Admin Alert
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Sends instant notifications when a customer submits a custom job order:
 * 1. Saves an in-app notification row in Supabase `admin_notifications`
 * 2. Sends branded HTML email (with uploaded files attached) to all comma-separated `ADMIN_NOTIFY_EMAIL` recipients
 * 3. Sends JSON webhook if `ADMIN_NOTIFY_WEBHOOK_URL` is configured
 */
export async function notifyAdminNewJob(payload: NewJobNotificationPayload): Promise<void> {
  const tasks: Promise<unknown>[] = [insertAdminJobNotification(payload)];

  const recipients = getAdminNotifyRecipients();
  if (isSmtpConfigured() && recipients.length > 0) {
    tasks.push(sendSmtpJobEmail(payload));
  } else if (env.RESEND_API_KEY && recipients.length > 0) {
    tasks.push(sendResendJobEmail(payload));
  }

  if (env.ADMIN_NOTIFY_WEBHOOK_URL) {
    tasks.push(sendWebhookJobAlert(payload));
  }

  await Promise.allSettled(tasks);
}

async function insertAdminJobNotification(payload: NewJobNotificationPayload): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('admin_notifications').insert({
      type: 'job_order',
      title: `New Custom Job ${payload.jobNumber} — ${payload.service}`,
      message: payload.description,
      job_order_id: payload.jobId,
      customer_name: payload.name,
      customer_phone: payload.phone,
      customer_email: payload.email,
      service: payload.service,
      attachments: payload.attachments.map((a) => ({
        fileName: a.fileName,
        url: a.url,
      })),
      is_read: false,
    });
    if (error) {
      console.error('[notifyAdminNewJob] Failed to insert admin_notifications row:', error.message);
    }
  } catch (err) {
    console.error('[notifyAdminNewJob] admin_notifications error:', err);
  }
}

export async function sendSmtpJobEmail(payload: NewJobNotificationPayload) {
  const transporter = getSmtpTransporter();
  const recipients = getAdminNotifyRecipients();
  if (recipients.length === 0) {
    throw new Error('ADMIN_NOTIFY_EMAIL has no recipients configured.');
  }

  // Attach file buffers directly up to 20 MB total; larger files remain accessible via Cloudinary links.
  let totalBytes = 0;
  const emailAttachments: Array<{
    filename: string;
    content?: Buffer;
    path?: string;
    contentType?: string;
  }> = [];

  for (const att of payload.attachments) {
    const size = att.buffer?.length ?? att.sizeBytes ?? 0;
    if (att.buffer && totalBytes + size <= MAX_SMTP_ATTACHMENTS_BYTES) {
      totalBytes += size;
      emailAttachments.push({
        filename: att.fileName,
        content: att.buffer,
        contentType: att.mimeType || 'application/octet-stream',
      });
    } else if (!att.buffer && att.url && totalBytes + size <= MAX_SMTP_ATTACHMENTS_BYTES) {
      totalBytes += size;
      emailAttachments.push({
        filename: att.fileName,
        path: att.url,
        contentType: att.mimeType || undefined,
      });
    }
  }

  const info = await transporter.sendMail({
    from: env.SMTP_FROM || env.SMTP_USER,
    to: recipients,
    replyTo: payload.email,
    subject: `[Garments One] New Custom Job ${payload.jobNumber} — ${payload.service}`,
    html: buildJobEmailHtml(payload, { filesAttached: emailAttachments.length > 0 }),
    attachments: emailAttachments.length > 0 ? emailAttachments : undefined,
  });

  log.mail(
    `Sent job alert ${payload.jobNumber} (${emailAttachments.length} attachment(s)) -> ${recipients.join(', ')}`
  );
  return info;
}

async function sendResendJobEmail(payload: NewJobNotificationPayload): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: getAdminNotifyRecipients(),
      reply_to: payload.email,
      subject: `[Garments One] New Custom Job ${payload.jobNumber} — ${payload.service}`,
      html: buildJobEmailHtml(payload, { filesAttached: false }),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error('[notifyAdminNewJob] Resend email failed:', res.status, errText);
  }
}

async function sendWebhookJobAlert(payload: NewJobNotificationPayload): Promise<void> {
  const text = [
    `New Custom Job: ${payload.jobNumber}`,
    `Service: ${payload.service}`,
    `Customer: ${payload.name} (${payload.phone}, ${payload.email})`,
    `Brief: ${payload.description.slice(0, 300)}`,
    payload.attachments.length > 0
      ? `Files: ${payload.attachments.map((a) => `${a.fileName} (${a.url})`).join(', ')}`
      : 'Files: none',
  ].join('\n');

  const res = await fetch(env.ADMIN_NOTIFY_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'job_order.created',
      text,
      jobId: payload.jobId,
      jobNumber: payload.jobNumber,
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      service: payload.service,
      description: payload.description,
      attachments: payload.attachments.map((a) => ({ fileName: a.fileName, url: a.url })),
    }),
  });

  if (!res.ok) {
    console.error('[notifyAdminNewJob] Webhook failed:', res.status);
  }
}

export function buildDownloadLinkEmailHtml(payload: DownloadLinkEmailPayload): string {
  const expiresMinutes = payload.expiresMinutes ?? 10;
  const downloadsPageUrl = `${getPrimaryFrontendUrl()}/account/downloads`;
  const sentAt = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });

  const filesHtml = payload.files
    .map((file) => {
      const size = formatBytes(file.sizeBytes);
      const safeName = escapeHtml(file.fileName);
      const safeUrl = escapeHtml(file.downloadUrl);
      return `
        <tr>
          <td style="padding:12px 14px;border-bottom:1px solid #e9e5d9;font-size:13px;color:#171717;vertical-align:middle;">
            <strong>${safeName}</strong>${size ? `<br/><span style="font-size:12px;color:#686868;">${escapeHtml(size)}</span>` : ''}
          </td>
          <td align="right" style="padding:12px 14px;border-bottom:1px solid #e9e5d9;white-space:nowrap;vertical-align:middle;">
            <a href="${safeUrl}" style="display:inline-block;background-color:#e9b92e;color:#171717;font-size:13px;font-weight:700;text-decoration:none;padding:9px 16px;border-radius:6px;">
              Download
            </a>
          </td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Your Download Link — ${escapeHtml(payload.itemTitle)}</title>
</head>
<body style="margin:0;padding:0;background-color:#faf5e6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#171717;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#faf5e6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e9e5d9;border-radius:10px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:#171717;padding:18px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <span style="display:inline-block;background-color:#ffffff;border-radius:6px;padding:6px 10px;line-height:0;">
                      <img
                        src="${escapeHtml(process.env.EMAIL_LOGO_URL || DEFAULT_EMAIL_LOGO_URL)}"
                        alt="Garments One Research &amp; Development"
                        width="165"
                        style="display:block;width:165px;max-width:100%;height:auto;border:0;"
                      />
                    </span>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;background-color:#e9b92e;color:#171717;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:5px 11px;border-radius:999px;">
                      Valid ${expiresMinutes} mins
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Hero -->
          <tr>
            <td style="padding:24px 24px 16px;border-bottom:1px solid #e9e5d9;">
              <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#7a5900;">
                ${payload.orderNumber ? `Order ${escapeHtml(payload.orderNumber)}` : 'Digital Download'}
              </p>
              <h1 style="margin:6px 0 6px;font-size:22px;line-height:1.3;color:#171717;">
                ${escapeHtml(payload.itemTitle)}
              </h1>
              <p style="margin:0;font-size:13px;color:#686868;">
                Here is your requested download link, generated on ${escapeHtml(sentAt)} IST.
              </p>
            </td>
          </tr>

          <!-- Files -->
          <tr>
            <td style="padding:20px 24px 12px;">
              <h2 style="margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#686868;">
                Your File${payload.files.length === 1 ? '' : 's'} (${payload.files.length})
              </h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e9e5d9;border-radius:8px;overflow:hidden;background-color:#ffffff;">
                ${filesHtml}
              </table>
            </td>
          </tr>

          <!-- Security note -->
          <tr>
            <td style="padding:8px 24px 20px;">
              <div style="background-color:#fffdf6;border:1px solid #e9e5d9;border-left:4px solid #e9b92e;border-radius:6px;padding:12px 14px;font-size:13px;line-height:1.55;color:#171717;">
                <strong>Important:</strong> Each link is <strong>valid for ${expiresMinutes} minutes</strong> and is <strong>single-use</strong> for your account security. Please do not forward or share these links.
              </div>
            </td>
          </tr>

          <!-- Account CTA -->
          <tr>
            <td style="padding:0 24px 26px;">
              <p style="margin:0 0 12px;font-size:13px;color:#686868;">
                If the link expires before you finish downloading, you can generate a fresh link anytime from your account.
              </p>
              <a href="${escapeHtml(downloadsPageUrl)}" style="display:inline-block;background-color:#171717;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;padding:10px 18px;border-radius:6px;">
                Open My Downloads
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#171717;padding:14px 24px;font-size:12px;color:#a8a49c;text-align:center;">
              Garment One Research &amp; Development Pvt. Ltd. &bull; Support: mail@garmentsone.com
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendDownloadLinkEmail(payload: DownloadLinkEmailPayload) {
  if (!isSmtpConfigured()) {
    throw new Error('Email service is not configured right now. Please try again later.');
  }
  if (!payload.to || !payload.to.includes('@')) {
    throw new Error('No valid email address found on your account.');
  }
  if (payload.files.length === 0) {
    throw new Error('No downloadable files are attached to this item yet.');
  }

  const expiresMinutes = payload.expiresMinutes ?? 10;
  const transporter = getSmtpTransporter();
  const subjectPrefix = payload.orderNumber ? `[${payload.orderNumber}] ` : '';

  const info = await transporter.sendMail({
    from: env.SMTP_FROM || env.SMTP_USER,
    to: payload.to,
    subject: `${subjectPrefix}Your Garments One download link — ${payload.itemTitle}`,
    html: buildDownloadLinkEmailHtml({ ...payload, expiresMinutes }),
  });

  log.mail(
    `Sent ${expiresMinutes}m download link (${payload.files.length} file(s)) for "${payload.itemTitle}" -> ${payload.to}`
  );
  return info;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
