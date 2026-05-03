import { PR, Supplier, StageRule } from "@/data/initialData";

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

export function printPR(pr: PR, stageRules: StageRule[], suppliers: Supplier[]) {
  const stageRule   = stageRules.find(r => r.stage === pr.stage);
  const supplier    = suppliers.find(s => s.name === pr.supplier);
  const maxStage    = stageRules[stageRules.length - 1]?.stage ?? 6;
  const isOverdue   = pr.stage < maxStage && !pr.actualDel && pr.reqDelivery && new Date(pr.reqDelivery) < new Date();
  const printDate   = new Date().toLocaleDateString("ar-SY", { year: "numeric", month: "long", day: "numeric" });

  // Color palette per stage (for progress bar)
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
    .pr-id-block {
      text-align: left;
    }
    .pr-id {
      font-size: 22px;
      font-weight: 700;
      color: #1d4ed8;
      font-family: monospace;
      letter-spacing: 1px;
    }
    .pr-date {
      font-size: 10px;
      color: #64748b;
      margin-top: 2px;
    }
    .print-date {
      font-size: 9px;
      color: #94a3b8;
    }

    /* Status badges */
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
    .badge-stage {
      background: ${stageColor};
      color: #fff;
    }
    .badge-overdue {
      background: #fee2e2;
      color: #b91c1c;
      border: 1px solid #fca5a5;
    }
    .badge-done {
      background: #d1fae5;
      color: #065f46;
      border: 1px solid #6ee7b7;
    }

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
    .stage-step.done {
      border-color: ${stageColor};
      color: #1e293b;
    }
    .stage-step.active {
      background: #f8fafc;
    }
    .stage-num {
      font-size: 10px;
      font-weight: 700;
      margin-bottom: 2px;
    }
    .stage-step.done .stage-num { color: ${stageColor}; }
    .stage-label { font-size: 7.5px; line-height: 1.2; }
    .stage-arrow {
      color: #cbd5e1;
      font-size: 14px;
      padding: 0 1px;
      flex-shrink: 0;
    }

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
    table {
      width: 100%;
      border-collapse: collapse;
    }
    tr:nth-child(even) { background: #f8fafc; }
    td {
      padding: 5px 10px;
      vertical-align: top;
      border-bottom: 1px solid #f1f5f9;
    }
    td.label {
      width: 38%;
      color: #64748b;
      font-weight: 500;
      font-size: 10px;
    }
    td.value {
      color: #0f172a;
      font-weight: 600;
      font-size: 11px;
    }

    /* Two-column layout */
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }

    /* Responsible persons */
    .persons-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      padding: 10px;
    }
    .person-card {
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 10px;
    }
    .person-dept {
      font-size: 9px;
      font-weight: 600;
      opacity: 0.6;
      margin-bottom: 2px;
    }
    .person-name {
      font-weight: 700;
      font-size: 11px;
    }
    .person-programs    { background: #eff6ff; border: 1px solid #bfdbfe; color: #1d4ed8; }
    .person-procurement { background: #fff7ed; border: 1px solid #fed7aa; color: #c2410c; }
    .person-logistics   { background: #f0fdf4; border: 1px solid #bbf7d0; color: #065f46; }
    .person-finance     { background: #faf5ff; border: 1px solid #e9d5ff; color: #7e22ce; }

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

    @media print {
      body { padding: 0; }
      @page { margin: 15mm 12mm; size: A4; }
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

  <!-- Footer -->
  <div class="footer">
    <span>SYR Procurement Tracker — وثيقة داخلية</span>
    <span>${pr.id} · طُبع بتاريخ ${printDate}</span>
  </div>

  <script>
    window.addEventListener('load', () => setTimeout(() => window.print(), 400));
  </script>
</body>
</html>`;

  const win = window.open("", "_blank", "width=900,height=700");
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}
