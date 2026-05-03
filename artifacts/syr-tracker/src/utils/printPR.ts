import { PR, PRHistoryEntry, PRSignature, Supplier, StageRule, ProcurementThreshold, Signatory } from "@/data/initialData";

function row(label: string, value?: string | number) {
  if (!value && value !== 0) return "";
  return `
    <tr>
      <td class="label">${label}</td>
      <td class="value">${value}</td>
    </tr>`;
}

function section(title: string, color: string, rows: string) {
  const trimmed = rows.trim();
  if (!trimmed) return "";
  return `
    <div class="section" style="border-color:${color}">
      <div class="section-title" style="background:${color};color:#fff">${title}</div>
      <table>${trimmed}</table>
    </div>`;
}

function stageBar(stageRules: StageRule[], currentStage: number) {
  return stageRules.map(r => {
    const done = r.stage <= currentStage;
    const active = r.stage === currentStage;
    return `<div class="stage-step ${done ? "done" : ""} ${active ? "active" : ""}">
      <div class="stage-num">${r.stage}</div>
      <div class="stage-label">${r.label}</div>
    </div>`;
  }).join('<div class="stage-arrow">›</div>');
}

const ROLE_AR: Record<string, string> = {
  Management: "الإدارة", Programs: "البرامج", Procurement: "المشتريات",
  Logistics: "اللوجستيك", Finance: "المالية", Admin: "مدير النظام",
};

const ROLE_COLOR: Record<string, string> = {
  Management: "#7c3aed", Programs: "#1d4ed8", Procurement: "#c2410c",
  Logistics: "#065f46", Finance: "#6b21a8", Admin: "#0f172a",
};

const ROLE_BG: Record<string, string> = {
  Management: "#ede9fe", Programs: "#eff6ff", Procurement: "#fff7ed",
  Logistics: "#f0fdf4", Finance: "#faf5ff", Admin: "#f1f5f9",
};

const ROLE_AR_AUDIT: Record<string, string> = {
  Management: "الإدارة", Programs: "البرامج", Procurement: "المشتريات",
  Logistics: "اللوجستيك", Finance: "المالية", Admin: "مدير النظام",
};

function auditTrailBlock(history: PRHistoryEntry[]) {
  if (!history || history.length === 0) return "";
  const sorted = [...history].sort((a, b) => a.time.localeCompare(b.time));

  const rows = sorted.map((h, idx) => {
    const dt = new Date(h.time);
    const dateStr = dt.toLocaleDateString("ar-SY", { year: "numeric", month: "short", day: "numeric" });
    const timeStr = dt.toLocaleTimeString("ar-SY", { hour: "2-digit", minute: "2-digit" });
    const roleAr = ROLE_AR_AUDIT[h.role] ?? h.role;
    const isCreate = !h.from;
    const bgStyle = idx % 2 === 0 ? "background:#fff" : "background:#f8fafc";

    const changeCell = isCreate
      ? `<td class="audit-change" colspan="2" style="color:#065f46;font-style:italic">إنشاء الطلب — ${h.to}</td>`
      : `<td class="audit-from">${h.from ?? ""}</td><td class="audit-arrow">←</td><td class="audit-to">${h.to}</td>`;

    return `
      <tr style="${bgStyle}">
        <td class="audit-num">${idx + 1}</td>
        <td class="audit-datetime"><div class="audit-date">${dateStr}</div><div class="audit-time">${timeStr}</div></td>
        <td class="audit-who"><div class="audit-name">${h.who}</div><div class="audit-role">${roleAr}</div></td>
        <td class="audit-field">${h.field}</td>
        ${changeCell}
      </tr>`;
  }).join("");

  return `
  <div class="audit-section">
    <div class="audit-header">
      <span class="audit-icon">📋</span>
      سجل التغييرات والتدقيق
      <span class="audit-count">${history.length} حدث</span>
    </div>
    <table class="audit-table">
      <thead>
        <tr>
          <th>#</th>
          <th>التاريخ والوقت</th>
          <th>المستخدم</th>
          <th>الحقل</th>
          <th colspan="3">التغيير</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

function liveSignaturesBlock(signatures: PRSignature[], status?: string, submittedAt?: string) {
  if (!signatures || signatures.length === 0) return "";
  const sorted = [...signatures].sort((a, b) => a.order - b.order);
  const signedCount = sorted.filter(s => s.signedAt).length;
  const allSigned = signedCount === sorted.length;

  const statusLabel = allSigned
    ? `<span class="lsig-status-done">✓ مكتمل — جميع التوقيعات مستلمة</span>`
    : status === 'pending_signatures'
      ? `<span class="lsig-status-pending">⏳ بانتظار ${sorted.length - signedCount} توقيع من أصل ${sorted.length}</span>`
      : `<span class="lsig-status-draft">📝 مسودة</span>`;

  const submittedStr = submittedAt
    ? new Date(submittedAt).toLocaleDateString("ar-SY", { year: "numeric", month: "long", day: "numeric" })
    : null;

  const boxes = sorted.map((s, idx) => {
    const roleAr   = ROLE_AR[s.role]   ?? s.role;
    const roleCol  = ROLE_COLOR[s.role] ?? "#475569";
    const roleBg   = ROLE_BG[s.role]   ?? "#f8fafc";
    const signed   = !!s.signedAt;

    let signedAtStr = "";
    if (s.signedAt) {
      const d = new Date(s.signedAt);
      signedAtStr = d.toLocaleDateString("ar-SY", { year: "numeric", month: "short", day: "numeric" }) +
                    " · " + d.toLocaleTimeString("ar-SY", { hour: "2-digit", minute: "2-digit" });
    }

    return `
      <div class="lsig-box ${signed ? "lsig-box-signed" : "lsig-box-pending"}">
        <div class="lsig-order">${idx + 1}</div>
        <div class="lsig-dept" style="color:${roleCol};background:${roleBg}">${roleAr}</div>
        <div class="lsig-name">${s.name}</div>
        <div class="lsig-dept-label">${s.department}</div>
        ${signed ? `
          <div class="lsig-signed-badge">✓ وقّع</div>
          <div class="lsig-signed-date">${signedAtStr}</div>
          ${s.comment ? `<div class="lsig-comment">"${s.comment}"</div>` : ""}
          <div class="lsig-stamp">اعتُمد</div>
        ` : `
          <div class="lsig-pending-area">
            <div class="lsig-sig-line"></div>
            <div class="lsig-sig-caption">التوقيع</div>
            <div class="lsig-sig-line lsig-sig-line-short"></div>
            <div class="lsig-sig-caption">التاريخ</div>
          </div>
          <div class="lsig-pending-badge">⏳ لم يوقّع بعد</div>
        `}
      </div>`;
  }).join("");

  return `
  <div class="lsig-section">
    <div class="lsig-header">
      <span class="lsig-icon">✍</span>
      <span>سلسلة التوقيع والاعتماد — الحالة الفعلية</span>
      <span class="lsig-header-badge">${signedCount}/${sorted.length} وقّع</span>
    </div>
    <div class="lsig-status-row">
      ${statusLabel}
      ${submittedStr ? `<span class="lsig-submitted">تاريخ الاعتماد: ${submittedStr}</span>` : ""}
    </div>
    <div class="lsig-boxes-row">
      ${boxes}
    </div>
    <p class="lsig-note">يُعتمد هذا الطلب رسمياً بعد اكتمال توقيعات جميع الأطراف المذكورة أعلاه وفق سياسات المنظمة</p>
  </div>`;
}

function signatoryBlock(signatories: Signatory[]) {
  if (signatories.length === 0) return "";
  const boxes = signatories.map((s, idx) => {
    const roleAr  = ROLE_AR[s.role]  ?? s.role;
    const roleCol = ROLE_COLOR[s.role] ?? "#475569";
    const roleBg  = ROLE_BG[s.role]   ?? "#f8fafc";
    return `
      <div class="sig-box">
        <div class="sig-num">${idx + 1}</div>
        <div class="sig-dept" style="color:${roleCol};background:${roleBg}">${roleAr}</div>
        <div class="sig-name">${s.name}</div>
        <div class="sig-title" style="color:#94a3b8">${s.department}</div>
        <div class="sig-area">
          <div class="sig-line"></div>
          <div class="sig-caption">التوقيع</div>
          <div class="sig-line sig-line-short"></div>
          <div class="sig-caption">التاريخ</div>
        </div>
      </div>`;
  }).join("");

  return `
  <div class="sig-section">
    <div class="sig-header">
      <span class="sig-icon">✍</span>
      سلسلة التوقيع والاعتماد
    </div>
    <div class="sig-row">
      ${boxes}
    </div>
    <p class="sig-note">يُعتمد هذا الطلب بعد اكتمال توقيعات جميع الأطراف المذكورة أعلاه</p>
  </div>`;
}

export function printPR(pr: PR, stageRules: StageRule[], suppliers: Supplier[], thresholds?: ProcurementThreshold[], history?: PRHistoryEntry[]) {
  const stageRule   = stageRules.find(r => r.stage === pr.stage);
  const supplier    = suppliers.find(s => s.name === pr.supplier);
  const maxStage    = stageRules[stageRules.length - 1]?.stage ?? 6;
  const isOverdue   = pr.stage < maxStage && !pr.actualDel && pr.reqDelivery && new Date(pr.reqDelivery) < new Date();
  const printDate   = new Date().toLocaleDateString("ar-SY", { year: "numeric", month: "long", day: "numeric" });

  // Resolve signatories from threshold
  const matchedThreshold = thresholds?.find(t => t.name === pr.procurementMethod);
  const signatories: Signatory[] = matchedThreshold?.signatories ?? [];

  const stageColors: Record<string, string> = {
    "bg-slate-400":  "#94a3b8",
    "bg-blue-500":   "#3b82f6",
    "bg-indigo-500": "#6366f1",
    "bg-violet-500": "#8b5cf6",
    "bg-orange-500": "#f97316",
    "bg-purple-500": "#a855f7",
    "bg-emerald-500":"#10b981",
    "bg-teal-500":   "#14b8a6",
    "bg-pink-500":   "#ec4899",
    "bg-red-500":    "#ef4444",
  };
  const stageColor = stageColors[stageRule?.color ?? ""] ?? "#64748b";

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>تقرير الطلب — ${pr.id}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&display=swap');

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'IBM Plex Sans Arabic', Arial, sans-serif;
      font-size: 12px;
      color: #1e293b;
      background: #fff;
      direction: rtl;
      padding: 20px 28px;
    }

    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .org-name {
      font-size: 18px;
      font-weight: 700;
      color: #0f172a;
    }
    .org-sub {
      font-size: 10px;
      color: #64748b;
      margin-top: 2px;
    }
    .pr-id-block { text-align: left; }
    .pr-id {
      font-size: 22px;
      font-weight: 700;
      color: #1d4ed8;
      font-family: monospace;
      letter-spacing: 1px;
    }
    .pr-date { font-size: 10px; color: #64748b; margin-top: 2px; }
    .print-date { font-size: 9px; color: #94a3b8; }

    /* Badges */
    .badges {
      display: flex;
      gap: 8px;
      margin-bottom: 14px;
      flex-wrap: wrap;
      align-items: center;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 10px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 20px;
    }
    .badge-stage    { background: ${stageColor}; color: #fff; }
    .badge-method   { background: #f0fdfa; color: #0f766e; border: 1px solid #99f6e4; }
    .badge-overdue  { background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; }
    .badge-done     { background: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; }

    /* Stage timeline */
    .timeline-title {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      color: #94a3b8;
      letter-spacing: 1px;
      margin-bottom: 6px;
    }
    .timeline {
      display: flex;
      align-items: center;
      gap: 0;
      margin-bottom: 18px;
      overflow: hidden;
    }
    .stage-step {
      flex: 1;
      text-align: center;
      padding: 4px 2px;
      border-top: 3px solid #e2e8f0;
      font-size: 8.5px;
      color: #94a3b8;
    }
    .stage-step.done  { border-color: ${stageColor}; color: #1e293b; }
    .stage-step.active { background: #f8fafc; }
    .stage-num { font-size: 10px; font-weight: 700; margin-bottom: 2px; }
    .stage-step.done .stage-num { color: ${stageColor}; }
    .stage-label { font-size: 7.5px; line-height: 1.2; }
    .stage-arrow { color: #cbd5e1; font-size: 14px; padding: 0 1px; flex-shrink: 0; }

    /* Sections */
    .section {
      margin-bottom: 12px;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      overflow: hidden;
      border-right: 4px solid #94a3b8;
    }
    .section-title {
      font-size: 10px;
      font-weight: 700;
      padding: 5px 10px;
      letter-spacing: 0.5px;
    }
    table { width: 100%; border-collapse: collapse; }
    tr:nth-child(even) { background: #f8fafc; }
    td {
      padding: 5px 10px;
      vertical-align: top;
      border-bottom: 1px solid #f1f5f9;
    }
    td.label { width: 38%; color: #64748b; font-weight: 500; font-size: 10px; }
    td.value  { color: #0f172a; font-weight: 600; font-size: 11px; }

    /* Two-column layout */
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

    /* Responsible persons */
    .persons-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 10px; }
    .person-card { border-radius: 6px; padding: 6px 10px; font-size: 10px; }
    .person-dept { font-size: 9px; font-weight: 600; opacity: 0.6; margin-bottom: 2px; }
    .person-name { font-weight: 700; font-size: 11px; }
    .person-programs    { background: #eff6ff; border: 1px solid #bfdbfe; color: #1d4ed8; }
    .person-procurement { background: #fff7ed; border: 1px solid #fed7aa; color: #c2410c; }
    .person-logistics   { background: #f0fdf4; border: 1px solid #bbf7d0; color: #065f46; }
    .person-finance     { background: #faf5ff; border: 1px solid #e9d5ff; color: #7e22ce; }

    /* ── Signatory chain ── */
    .sig-section {
      margin-top: 24px;
      border: 2px solid #0f172a;
      border-radius: 8px;
      overflow: hidden;
      page-break-inside: avoid;
    }
    .sig-header {
      background: #0f172a;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      padding: 8px 14px;
      letter-spacing: 0.5px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sig-icon { font-size: 14px; }
    .sig-row {
      display: flex;
      gap: 0;
      padding: 0;
    }
    .sig-box {
      flex: 1;
      padding: 14px 12px 12px;
      border-left: 1px solid #e2e8f0;
      text-align: center;
      position: relative;
    }
    .sig-box:last-child { border-left: none; }
    .sig-num {
      position: absolute;
      top: 10px;
      right: 10px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #0f172a;
      color: #fff;
      font-size: 9px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sig-dept {
      display: inline-block;
      font-size: 9px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 10px;
      margin-bottom: 6px;
      border: 1px solid currentColor;
    }
    .sig-name {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 2px;
    }
    .sig-title {
      font-size: 9px;
      margin-bottom: 14px;
    }
    .sig-area {
      display: flex;
      flex-direction: column;
      gap: 4px;
      align-items: stretch;
    }
    .sig-line {
      border-bottom: 1.5px solid #0f172a;
      height: 28px;
      width: 100%;
    }
    .sig-line-short { height: 20px; }
    .sig-caption {
      font-size: 8px;
      color: #94a3b8;
      text-align: center;
      margin-bottom: 4px;
    }
    .sig-note {
      font-size: 9px;
      color: #94a3b8;
      text-align: center;
      padding: 6px 12px 8px;
      border-top: 1px solid #e2e8f0;
    }

    /* ── Live Signature Status ── */
    .lsig-section {
      margin-top: 24px;
      border: 2px solid #1d4ed8;
      border-radius: 8px;
      overflow: hidden;
      page-break-inside: avoid;
    }
    .lsig-header {
      background: #1d4ed8;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      padding: 8px 14px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .lsig-icon { font-size: 14px; }
    .lsig-header-badge {
      margin-right: auto;
      background: rgba(255,255,255,0.2);
      border-radius: 10px;
      padding: 2px 10px;
      font-size: 10px;
      font-weight: 700;
    }
    .lsig-status-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 6px 14px;
      background: #eff6ff;
      border-bottom: 1px solid #bfdbfe;
      font-size: 10px;
      font-weight: 600;
    }
    .lsig-status-done    { color: #065f46; background: #d1fae5; padding: 2px 10px; border-radius: 10px; }
    .lsig-status-pending { color: #92400e; background: #fef3c7; padding: 2px 10px; border-radius: 10px; }
    .lsig-status-draft   { color: #475569; background: #f1f5f9; padding: 2px 10px; border-radius: 10px; }
    .lsig-submitted { color: #1d4ed8; font-size: 9px; margin-right: auto; }
    .lsig-boxes-row {
      display: flex;
      gap: 0;
    }
    .lsig-box {
      flex: 1;
      padding: 12px 10px 10px;
      border-left: 1px solid #e2e8f0;
      text-align: center;
      position: relative;
    }
    .lsig-box:last-child { border-left: none; }
    .lsig-box-signed  { background: #f0fdf4; }
    .lsig-box-pending { background: #fafafa; }
    .lsig-order {
      position: absolute;
      top: 8px;
      right: 8px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #1d4ed8;
      color: #fff;
      font-size: 9px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .lsig-box-signed .lsig-order { background: #059669; }
    .lsig-dept {
      display: inline-block;
      font-size: 9px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 10px;
      margin-bottom: 5px;
      border: 1px solid currentColor;
    }
    .lsig-name {
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 2px;
    }
    .lsig-dept-label {
      font-size: 8.5px;
      color: #94a3b8;
      margin-bottom: 8px;
    }
    .lsig-signed-badge {
      display: inline-block;
      background: #d1fae5;
      color: #065f46;
      border: 1px solid #6ee7b7;
      border-radius: 10px;
      font-size: 9px;
      font-weight: 700;
      padding: 2px 10px;
      margin-bottom: 4px;
    }
    .lsig-signed-date {
      font-size: 8px;
      color: #64748b;
      margin-bottom: 4px;
      font-family: monospace;
    }
    .lsig-comment {
      font-size: 8.5px;
      color: #475569;
      font-style: italic;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 3px 6px;
      margin: 4px 0;
      text-align: right;
    }
    .lsig-stamp {
      display: inline-block;
      border: 2px solid #059669;
      color: #059669;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 800;
      padding: 3px 10px;
      margin-top: 6px;
      transform: rotate(-5deg);
      opacity: 0.85;
      letter-spacing: 1px;
    }
    .lsig-pending-area {
      display: flex;
      flex-direction: column;
      gap: 3px;
      align-items: stretch;
      margin-bottom: 6px;
    }
    .lsig-sig-line {
      border-bottom: 1.5px solid #94a3b8;
      height: 24px;
      width: 100%;
    }
    .lsig-sig-line-short { height: 18px; }
    .lsig-sig-caption {
      font-size: 7.5px;
      color: #cbd5e1;
      text-align: center;
      margin-bottom: 2px;
    }
    .lsig-pending-badge {
      display: inline-block;
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #fcd34d;
      border-radius: 10px;
      font-size: 8.5px;
      font-weight: 600;
      padding: 2px 8px;
    }
    .lsig-note {
      font-size: 9px;
      color: #94a3b8;
      text-align: center;
      padding: 6px 12px 8px;
      border-top: 1px solid #bfdbfe;
      background: #eff6ff;
    }

    /* Footer */
    .footer {
      margin-top: 18px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 9px;
      color: #94a3b8;
    }

    /* Description box */
    .desc-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 12px;
      font-size: 11px;
      line-height: 1.6;
      color: #1e293b;
    }
    .desc-label {
      font-size: 9px;
      font-weight: 700;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 4px;
    }

    /* ── Audit trail ── */
    .audit-section {
      margin-top: 20px;
      border: 1.5px solid #334155;
      border-radius: 8px;
      overflow: hidden;
      page-break-inside: auto;
    }
    .audit-header {
      background: #334155;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      padding: 7px 14px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .audit-icon { font-size: 13px; }
    .audit-count {
      margin-right: auto;
      background: rgba(255,255,255,0.15);
      border-radius: 10px;
      padding: 1px 8px;
      font-size: 9px;
      font-weight: 600;
    }
    .audit-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5px;
    }
    .audit-table thead tr {
      background: #f1f5f9;
    }
    .audit-table th {
      padding: 5px 8px;
      text-align: right;
      font-size: 9px;
      font-weight: 700;
      color: #475569;
      border-bottom: 1.5px solid #e2e8f0;
    }
    .audit-table td {
      padding: 5px 8px;
      vertical-align: middle;
      border-bottom: 1px solid #f1f5f9;
      font-size: 9.5px;
    }
    .audit-num {
      width: 24px;
      text-align: center;
      color: #94a3b8;
      font-size: 9px;
    }
    .audit-datetime { width: 72px; }
    .audit-date { font-weight: 600; color: #0f172a; }
    .audit-time { font-size: 8.5px; color: #64748b; }
    .audit-who { width: 80px; }
    .audit-name { font-weight: 700; color: #0f172a; }
    .audit-role { font-size: 8px; color: #64748b; }
    .audit-field { font-weight: 600; color: #1d4ed8; width: 90px; }
    .audit-from { color: #b91c1c; text-decoration: line-through; font-size: 9px; max-width: 80px; }
    .audit-arrow { color: #94a3b8; text-align: center; font-size: 11px; width: 14px; }
    .audit-to { color: #065f46; font-weight: 600; font-size: 9px; }
    .audit-change { font-size: 9.5px; }

    @media print {
      body { padding: 0; }
      @page { margin: 15mm 12mm; size: A4; }
      .audit-section { page-break-inside: auto; }
      .audit-table tr { page-break-inside: avoid; }
    }
  </style>
</head>
<body>

  <!-- Header -->
  <div class="header">
    <div>
      <div class="org-name">SYR Tracker</div>
      <div class="org-sub">نظام إدارة المشتريات الإنسانية — سوريا</div>
    </div>
    <div class="pr-id-block">
      <div class="pr-id">${pr.id}</div>
      <div class="pr-date">تاريخ الطلب: ${pr.date}</div>
      <div class="print-date">طُبع في: ${printDate}</div>
    </div>
  </div>

  <!-- Badges -->
  <div class="badges">
    <span class="badge badge-stage">مرحلة ${pr.stage} — ${stageRule?.label ?? ""}</span>
    ${pr.procurementMethod ? `<span class="badge badge-method">📋 ${pr.procurementMethod}</span>` : ""}
    ${isOverdue ? '<span class="badge badge-overdue">⚠ متأخر عن موعد التسليم</span>' : ""}
    ${pr.stage === maxStage ? '<span class="badge badge-done">✓ مكتمل ومدفوع</span>' : ""}
  </div>

  <!-- Stage Timeline -->
  <div class="timeline-title">مسار التقدم</div>
  <div class="timeline">
    ${stageBar(stageRules, pr.stage)}
  </div>

  <!-- Description -->
  <div class="desc-box">
    <div class="desc-label">وصف الطلب</div>
    ${pr.desc}
  </div>

  <!-- Two-column top sections -->
  <div class="two-col">
    ${section("بيانات الطلب", "#475569",
      row("تاريخ الطلب", pr.date) +
      row("مقدم الطلب", pr.requestor) +
      row("المانح", pr.donor) +
      row("بند الميزانية", pr.code)
    )}
    ${section("الموقع والتواريخ", "#3b82f6",
      row("المنطقة", pr.area) +
      row("موقع التسليم", pr.center) +
      row("التسليم المطلوب", pr.reqDelivery) +
      row("التسليم المتفق عليه", pr.agreedDel) +
      row("الاستلام الفعلي", pr.actualDel)
    )}
  </div>

  <!-- Two-column costs + procurement -->
  <div class="two-col">
    ${section("التكاليف والمورد", "#10b981",
      row("التكلفة التقديرية", pr.estCost ? `$${pr.estCost.toLocaleString()}` : undefined) +
      row("التكلفة الفعلية", pr.costUSD ? `$${pr.costUSD.toLocaleString()}` : undefined) +
      row("المورد", pr.supplier) +
      row("فئة المورد", supplier?.category)
    )}
    ${section("المشتريات", "#f97316",
      row("عتبة الشراء", pr.procurementMethod) +
      row("استلام الطلب", pr.prReceived) +
      row("إعداد CBA / PO", pr.cbaPO) +
      row("اعتماد CBA", pr.cbaOK) +
      row("حالة المشتريات", pr.procSt)
    )}
  </div>

  <!-- Finance section -->
  ${section("المالية", "#a855f7",
    row("تسليم الملف للمالية", pr.finFileDate) +
    row("استلام المالية للملف", pr.finRec) +
    row("حالة الملف المالي", pr.finSt) +
    row("تاريخ الدفع", pr.payDate)
  )}

  <!-- Responsible Persons -->
  ${(pr.personPrograms || pr.personProcurement || pr.personLogistics || pr.personFinance) ? `
  <div class="section" style="border-color:#64748b">
    <div class="section-title" style="background:#64748b;color:#fff">الموظفون المسؤولون</div>
    <div class="persons-grid">
      ${pr.personPrograms    ? `<div class="person-card person-programs"><div class="person-dept">البرامج</div><div class="person-name">${pr.personPrograms}</div></div>` : ""}
      ${pr.personProcurement ? `<div class="person-card person-procurement"><div class="person-dept">المشتريات</div><div class="person-name">${pr.personProcurement}</div></div>` : ""}
      ${pr.personLogistics   ? `<div class="person-card person-logistics"><div class="person-dept">اللوجستيك</div><div class="person-name">${pr.personLogistics}</div></div>` : ""}
      ${pr.personFinance     ? `<div class="person-card person-finance"><div class="person-dept">المالية</div><div class="person-name">${pr.personFinance}</div></div>` : ""}
    </div>
  </div>` : ""}

  <!-- Audit Trail -->
  ${auditTrailBlock(history ?? pr.history ?? [])}

  <!-- Live Signature Status (from issuance workflow) -->
  ${liveSignaturesBlock(pr.signatures ?? [], pr.issuanceStatus, pr.submittedAt)}

  <!-- Static Signatory Chain (from threshold config, shown only when no live sigs) -->
  ${(!pr.signatures || pr.signatures.length === 0) && signatories.length > 0 ? signatoryBlock(signatories) : ""}

  <!-- Footer -->
  <div class="footer">
    <span>SYR Procurement Tracker — وثيقة داخلية سرية</span>
    <span>${pr.id} · طُبع بتاريخ ${printDate}</span>
  </div>

  <script>
    window.addEventListener('load', () => setTimeout(() => window.print(), 400));
  </script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=900,height=750");
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}
