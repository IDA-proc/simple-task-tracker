import nodemailer from "nodemailer";
import { logger } from "./logger";

function getTransporter() {
  const host = process.env["SMTP_HOST"];
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASS"];
  const from = process.env["SMTP_FROM"];

  if (!host || !user || !pass || !from) return null;

  return {
    transporter: nodemailer.createTransport({
      host,
      port: Number(process.env["SMTP_PORT"] ?? 587),
      secure: Number(process.env["SMTP_PORT"] ?? 587) === 465,
      auth: { user, pass },
    }),
    from,
  };
}

export interface SignatureNotifyPayload {
  to: { name: string; email: string }[];
  prId: string;
  prDesc: string;
  prCost: number;
  prMethod?: string;
  signerName?: string;
  allSignatories?: string[];
  appUrl: string;
}

function buildHtml(payload: SignatureNotifyPayload, recipient: { name: string; email: string }): string {
  const isNext = !!payload.signerName;
  const title  = isNext
    ? `دورك للتوقيع على الطلب ${payload.prId}`
    : `مطلوب توقيعك على الطلب ${payload.prId}`;

  const intro = isNext
    ? `قام <strong>${payload.signerName}</strong> بالتوقيع، والآن الدور عليك يا <strong>${recipient.name}</strong> للتوقيع على الطلب التالي:`
    : `عزيزي/عزيزتي <strong>${recipient.name}</strong>،<br>تم إرسال طلب الشراء التالي لسلسلة التوقيع ويستلزم توقيعك:`;

  const chainBlock = payload.allSignatories?.length
    ? `<div style="margin:16px 0;padding:12px 16px;background:#f8fafc;border-right:3px solid #3b82f6;border-radius:6px;font-size:13px;color:#475569;">
        <strong style="color:#1e293b">سلسلة الموقّعين:</strong>
        <span style="margin-right:8px">${payload.allSignatories.join(" ← ")}</span>
       </div>`
    : "";

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Tahoma,Arial,sans-serif;direction:rtl">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08)">
        <!-- Header -->
        <tr><td style="background:#1e293b;padding:24px 32px">
          <p style="margin:0;color:#94a3b8;font-size:12px">SYR Tracker — نظام إدارة المشتريات الإنسانية</p>
          <h1 style="margin:8px 0 0;color:#fff;font-size:20px;font-weight:700">${title}</h1>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:28px 32px">
          <p style="margin:0 0 20px;color:#374151;font-size:15px;line-height:1.7">${intro}</p>
          <!-- PR Card -->
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:20px">
            <tr><td style="padding:16px 20px;border-bottom:1px solid #e2e8f0">
              <p style="margin:0;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.5px">رقم الطلب</p>
              <p style="margin:4px 0 0;font-size:18px;font-weight:700;color:#1e293b;font-family:monospace">${payload.prId}</p>
            </td></tr>
            <tr><td style="padding:16px 20px;border-bottom:1px solid #e2e8f0">
              <p style="margin:0;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.5px">الوصف</p>
              <p style="margin:4px 0 0;font-size:14px;color:#334155">${payload.prDesc}</p>
            </td></tr>
            <tr><td style="padding:16px 20px;border-bottom:1px solid #e2e8f0">
              <p style="margin:0;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.5px">القيمة التقديرية</p>
              <p style="margin:4px 0 0;font-size:16px;font-weight:700;color:#1e293b">$${payload.prCost.toLocaleString()}</p>
            </td></tr>
            ${payload.prMethod ? `<tr><td style="padding:16px 20px">
              <p style="margin:0;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.5px">عتبة الشراء</p>
              <p style="margin:4px 0 0;font-size:14px;color:#0f766e;font-weight:600">${payload.prMethod}</p>
            </td></tr>` : ""}
          </table>
          ${chainBlock}
          <!-- CTA -->
          <div style="text-align:center;margin:28px 0 8px">
            <a href="${payload.appUrl}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:14px 36px;border-radius:8px;font-size:15px;font-weight:700;letter-spacing:.3px">
              فتح التطبيق للتوقيع ←
            </a>
          </div>
        </td></tr>
        <!-- Footer -->
        <tr><td style="padding:16px 32px;background:#f8fafc;border-top:1px solid #e2e8f0">
          <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center">هذا البريد تم إرساله تلقائياً من SYR Tracker — لا ترد على هذا البريد</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function sendSignatureNotifications(payload: SignatureNotifyPayload): Promise<void> {
  const cfg = getTransporter();
  if (!cfg) {
    logger.warn("SMTP not configured — skipping email notifications");
    return;
  }

  const isNext  = !!payload.signerName;
  const subject = isNext
    ? `[SYR Tracker] دورك للتوقيع على الطلب ${payload.prId}`
    : `[SYR Tracker] مطلوب توقيعك على الطلب ${payload.prId}`;

  await Promise.all(
    payload.to.map(async (recipient) => {
      try {
        await cfg.transporter.sendMail({
          from: `"SYR Tracker" <${cfg.from}>`,
          to:   `"${recipient.name}" <${recipient.email}>`,
          subject,
          html:  buildHtml(payload, recipient),
        });
        logger.info({ to: recipient.email, prId: payload.prId }, "Signature notification sent");
      } catch (err) {
        logger.error({ err, to: recipient.email, prId: payload.prId }, "Failed to send notification email");
      }
    })
  );
}
