import { useState } from "react";
import { useLang, useT } from "@/i18n/LanguageContext";
import { PR, PRHistoryEntry, Supplier, loadStageRules, loadProcThresholds } from "@/data/initialData";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DollarSign, MapPin, User, Package, Landmark, CheckCircle2, AlertTriangle, Printer, History, ArrowLeft, MessageSquarePlus, PenLine, XCircle, Paperclip, ExternalLink, Share2, BookOpen } from "lucide-react";
import { printPR } from "@/utils/printPR";
import { formatDate } from "@/utils/formatDate";
import { useAuth } from "@/data/store";

const ROLE_BADGE: Record<string, string> = {
  Management: "bg-violet-100 text-violet-800 border border-violet-200",
  Programs:   "bg-blue-100 text-blue-800 border border-blue-200",
  Procurement:"bg-orange-100 text-orange-800 border border-orange-200",
  Logistics:  "bg-teal-100 text-teal-800 border border-teal-200",
  Finance:    "bg-purple-100 text-purple-800 border border-purple-200",
  Admin:      "bg-slate-700 text-white",
};
const ROLE_AR: Record<string, { ar: string; en: string }> = {
  Management: { ar: "إدارة", en: "Management" },
  Programs:   { ar: "برامج", en: "Programs" },
  Procurement:{ ar: "مشتريات", en: "Procurement" },
  Logistics:  { ar: "لوجستيك", en: "Logistics" },
  Finance:    { ar: "مالية", en: "Finance" },
  Admin:      { ar: "مدير", en: "Admin" },
};

function SignatoryChain({ methodName }: { methodName: string }) {
  const t2 = useT();
  const thresholds = loadProcThresholds();
  const match = thresholds.find(th => th.name === methodName);
  const sigs = match?.signatories || [];

  return (
    <div className="border border-teal-200 bg-teal-50/40 rounded-lg px-4 py-3 space-y-2">
      <div className="flex items-center gap-2">
        <PenLine className="h-4 w-4 text-teal-600 shrink-0" />
        <span className="text-xs font-bold text-teal-700 uppercase tracking-wide">{t2("عتبة الشراء", "Procurement Method")}</span>
        <span className="font-bold text-teal-900 text-sm">{methodName}</span>
      </div>
      {sigs.length > 0 ? (
        <div>
          <p className="text-xs text-slate-500 mb-2">{t2("سلسلة التوقيع المطلوبة:", "Required signature chain:")}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {sigs.map((s, idx) => (
              <div key={s.userId} className="flex items-center gap-1">
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-2.5 py-1 text-xs shadow-sm">
                  <span className="text-slate-400 font-mono text-[10px]">{idx + 1}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${ROLE_BADGE[s.role] || "bg-slate-100 text-slate-600"}`}>
                    {(document.documentElement.lang === "en" ? ROLE_AR[s.role]?.en : ROLE_AR[s.role]?.ar) || s.role}
                  </span>
                  <span className="text-slate-800 font-medium">{s.name}</span>
                </div>
                {idx < sigs.length - 1 && (
                  <span className="text-slate-300 text-xs">←</span>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-400 italic">{t2("لم يُحدَّد موقّعون لهذه العتبة بعد", "No signatories defined for this method yet")}</p>
      )}
    </div>
  );
}

interface Props {
  pr: PR;
  suppliers: Supplier[];
  userRole?: string;
  onClose: () => void;
  onAddComment?: (text: string) => void;
  onReject?: (reason: string) => void;
  onUpdate?: (updates: Partial<PR>) => void;
}

function Field({ label, value, mono }: { label: string; value?: string | number; mono?: boolean }) {
  if (!value && value !== 0) return null;
  return (
    <div className="space-y-0.5">
      <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide">{label}</p>
      <p className={`text-sm text-slate-800 font-medium ${mono ? "font-mono" : ""}`}>{value}</p>
    </div>
  );
}

function Section({ title, color, icon: Icon, children }: {
  title: string; color: string; icon: React.ElementType; children: React.ReactNode;
}) {
  return (
    <div className={`border rounded-lg p-4 ${color}`}>
      <div className="flex items-center gap-2 mb-3 font-bold text-sm">
        <Icon className="h-4 w-4 opacity-70" />
        {title}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {children}
      </div>
    </div>
  );
}

const ROLE_COLORS: Record<string, string> = {
  Admin:       "bg-slate-600",
  Management:  "bg-rose-500",
  Programs:    "bg-blue-500",
  Procurement: "bg-orange-500",
  Logistics:   "bg-emerald-500",
  Finance:     "bg-purple-500",
};

function HistoryTimeline({ history }: { history: PRHistoryEntry[] }) {
  if (!history || history.length === 0) {
    return (
      <div className="text-center py-6 text-slate-400 text-sm">
        <History className="h-6 w-6 mx-auto mb-2 opacity-40" />
        {document.documentElement.lang === "en" ? "No audit log yet" : "لا يوجد سجل تدقيق بعد"}
      </div>
    );
  }
  const sorted = [...history].sort((a, b) => a.time.localeCompare(b.time));
  return (
    <div className="space-y-0">
      {sorted.map((entry, idx) => {
        const isCreate = entry.field === "إنشاء الطلب";
        const dotColor = ROLE_COLORS[entry.role] ?? "bg-slate-400";
        const d = new Date(entry.time);
        const locale = typeof document !== "undefined" && document.documentElement.lang === "en" ? "en-GB" : "ar-SY";
        const dateStr = d.toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" });
        const timeStr = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
        return (
          <div key={entry.id} className="flex gap-3">
            {/* spine */}
            <div className="flex flex-col items-center shrink-0 w-6">
              <div className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${isCreate ? "ring-2 ring-offset-1 ring-blue-300" : ""} ${dotColor}`} />
              {idx < sorted.length - 1 && <div className="w-px flex-1 bg-slate-200 mt-1" />}
            </div>
            {/* content */}
            <div className="pb-4 flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <span className="text-xs font-bold text-slate-700">{entry.who}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full text-white font-medium ${dotColor}`}>{entry.role}</span>
                <span className="text-[10px] text-slate-400 font-mono">{dateStr} · {timeStr}</span>
              </div>
              <div className="text-sm text-slate-600">
                {isCreate ? (
                  <span className="font-medium text-blue-700">{entry.field} — {entry.to}</span>
                ) : (
                  <span>
                    <span className="font-semibold text-slate-700">{entry.field}</span>
                    {entry.from && (
                      <>
                        <span className="mx-1.5 text-slate-400 line-through text-xs">{entry.from}</span>
                        <ArrowLeft className="h-3 w-3 inline-block mx-1 text-slate-400" />
                      </>
                    )}
                    <span className="font-medium text-slate-800">{entry.to}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function PRDetailModal({ pr, suppliers, userRole, onClose, onAddComment, onReject, onUpdate }: Props) {
  const t = useT();
  const { isEn } = useLang();
  const { user } = useAuth();
  const stageRules = loadStageRules();
  const thresholds = loadProcThresholds();
  const maxStage   = stageRules[stageRules.length - 1]?.stage ?? 6;
  const stageRule  = stageRules.find(r => r.stage === pr.stage);
  const supplier   = suppliers.find(s => s.name === pr.supplier);
  const isOverdue  = pr.stage < maxStage && !pr.actualDel && pr.reqDelivery && new Date(pr.reqDelivery) < new Date();
  const isRejected = pr.procSt === "مرفوض" || pr.procSt === "Rejected";

  const [comment, setComment]                   = useState("");
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReason, setRejectReason]         = useState("");
  const [showAddAttach, setShowAddAttach]       = useState(false);
  const [attachName, setAttachName]             = useState("");
  const [attachUrl, setAttachUrl]               = useState("");
  const [showSaveTmpl, setShowSaveTmpl]         = useState(false);
  const [tmplName, setTmplName]                 = useState("");
  const [copiedLink, setCopiedLink]             = useState(false);

  const handlePrint = () => printPR(pr, stageRules, suppliers, thresholds, pr.history);

  const handleShare = () => {
    const url = `${window.location.origin}${window.location.pathname}?view=${pr.id}`;
    navigator.clipboard.writeText(url).then(() => { setCopiedLink(true); setTimeout(() => setCopiedLink(false), 2500); }).catch(() => {});
  };

  const handleAddAttachment = () => {
    if (!attachName.trim() || !attachUrl.trim() || !onUpdate) return;
    const newA = { name: attachName.trim(), url: attachUrl.trim(), addedAt: new Date().toISOString(), addedBy: user?.name || "مستخدم" };
    onUpdate({ attachments: [...(pr.attachments || []), newA] });
    setAttachName(""); setAttachUrl(""); setShowAddAttach(false);
  };

  const handleSaveAsTemplate = () => {
    if (!tmplName.trim()) return;
    const tpl = { name: tmplName.trim(), donor: pr.donor, code: pr.code, area: pr.area, center: pr.center, desc: pr.desc, requestor: pr.requestor || "", project: pr.project || "", procurementMethod: pr.procurementMethod || "" };
    try {
      const existing = JSON.parse(localStorage.getItem("syr_pr_templates_v1") || "[]");
      const updated = [tpl, ...existing.filter((x: typeof tpl) => x.name !== tpl.name)].slice(0, 20);
      localStorage.setItem("syr_pr_templates_v1", JSON.stringify(updated));
    } catch {}
    setShowSaveTmpl(false); setTmplName("");
  };

  const handleRejectConfirm = () => {
    const reason = rejectReason.trim();
    if (!reason || !onReject) return;
    onReject(reason);
    setShowRejectDialog(false);
    setRejectReason("");
  };

  const handleComment = () => {
    const text = comment.trim();
    if (!text || !onAddComment) return;
    onAddComment(text);
    setComment("");
  };

  return (
    <>
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[720px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="flex items-center gap-3 flex-wrap">
              <span className="font-mono text-blue-600 text-lg">{pr.id}</span>
              <Badge
                variant="outline"
                className={`text-xs border font-semibold ${stageRule?.color ?? ""} text-white border-transparent`}
              >
                {pr.stage} · {stageRule?.label ?? `${t("مرحلة", "Stage")} ${pr.stage}`}
              </Badge>
              {isOverdue && (
                <Badge variant="outline" className="text-xs border-red-300 bg-red-50 text-red-700 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> {t("متأخر", "Overdue")}
                </Badge>
              )}
              {pr.stage === maxStage && (
                <Badge variant="outline" className="text-xs border-emerald-300 bg-emerald-50 text-emerald-700">
                  ✓ {t("مكتمل", "Complete")}
                </Badge>
              )}
            </DialogTitle>

            <div className="flex items-center gap-2 shrink-0">
              {/* Reject button */}
              {onReject && pr.stage > 1 && !isRejected && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowRejectDialog(true)}
                  className="gap-1.5 text-red-600 border-red-300 hover:bg-red-50 shrink-0"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {t("رفض", "Reject")}
                </Button>
              )}
              {/* Save as Template (#19) */}
              {showSaveTmpl ? (
                <div className="flex gap-1 items-center">
                  <Input value={tmplName} onChange={e => setTmplName(e.target.value)} placeholder={t("اسم القالب…", "Template name…")} className="text-xs h-7 w-28" autoFocus />
                  <button type="button" onClick={handleSaveAsTemplate} disabled={!tmplName.trim()} className="text-xs bg-emerald-600 text-white px-2 py-1 rounded-lg hover:bg-emerald-700 disabled:opacity-50">✓</button>
                  <button type="button" onClick={() => setShowSaveTmpl(false)} className="text-xs text-slate-400 hover:text-slate-600 px-1">✕</button>
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setShowSaveTmpl(true)} className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50 shrink-0 text-xs" title={t("حفظ كقالب", "Save as Template")}>
                  <BookOpen className="h-3.5 w-3.5" />
                  {t("قالب", "Template")}
                </Button>
              )}
              {/* Share link (#24) */}
              <Button variant="outline" size="sm" onClick={handleShare} className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50 shrink-0" title={t("نسخ رابط المشاركة", "Copy share link")}>
                {copiedLink ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <Share2 className="h-3.5 w-3.5" />}
                {copiedLink ? t("تم النسخ", "Copied!") : t("مشاركة", "Share")}
              </Button>
              {/* Print button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50 shrink-0"
                title={t("طباعة / حفظ PDF", "Print / Save PDF")}
              >
                <Printer className="h-3.5 w-3.5" />
                {t("طباعة / PDF", "Print / PDF")}
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Rejection banner */}
        {isRejected && (
          <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-3">
            <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-red-700">{t("تم رفض هذا الطلب وإعادته للمرحلة الأولى", "This PR was rejected and returned to Stage 1")}</p>
              {pr.rejectionReason && <p className="text-xs text-red-600 mt-0.5">{t("السبب:", "Reason:")} {pr.rejectionReason}</p>}
              {pr.rejectedBy    && <p className="text-xs text-red-500 mt-0.5">{t("بواسطة:", "By:")} {pr.rejectedBy} {pr.rejectedAt ? `· ${new Date(pr.rejectedAt).toLocaleDateString()}` : ""}</p>}
            </div>
          </div>
        )}

        {/* Stage progress bar */}
        <div className="flex gap-1 mt-1">
          {stageRules.map(r => (
            <div
              key={r.stage}
              className={`flex-1 h-1.5 rounded-full transition-all ${r.stage <= pr.stage ? r.color : "bg-slate-200"}`}
              title={r.label}
            />
          ))}
        </div>

        {/* Stage labels */}
        <div className="flex mt-0.5 mb-1">
          {stageRules.map(r => (
            <div
              key={r.stage}
              className={`flex-1 text-center text-[9px] truncate px-0.5 ${r.stage === pr.stage ? "font-bold text-slate-700" : "text-slate-300"}`}
            >
              {r.label}
            </div>
          ))}
        </div>

        <div className="space-y-3 pt-1">
          {/* Basic info */}
          <Section title={t("بيانات الطلب", "PR Details")} color="border-slate-200 bg-slate-50/50" icon={Package}>
            <Field label={t("التاريخ", "Date")}              value={formatDate(pr.date)}      mono />
            <Field label={t("مقدم الطلب", "Requestor")}      value={pr.requestor}      />
            <Field label={t("المانح", "Donor")}               value={pr.donor}          />
            <Field label={t("بند الميزانية", "Budget Line")} value={pr.code}      mono />
            <div className="col-span-2 space-y-0.5">
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide">{t("الوصف", "Description")}</p>
              <p className="text-sm text-slate-800 leading-relaxed">{pr.desc}</p>
            </div>
          </Section>

          {/* Location & dates */}
          <Section title={t("الموقع والتواريخ", "Location & Dates")} color="border-blue-100 bg-blue-50/30" icon={MapPin}>
            <Field label={t("المنطقة", "Region")}                        value={pr.area}       />
            <Field label={t("موقع التسليم", "Delivery Location")}         value={pr.center}     />
            <Field label={t("التسليم المطلوب", "Requested Delivery")}     value={formatDate(pr.reqDelivery)} mono />
            <Field label={t("التسليم المتفق عليه", "Agreed Delivery")}   value={formatDate(pr.agreedDel)}   mono />
            <Field label={t("الاستلام الفعلي", "Actual Delivery")}        value={formatDate(pr.actualDel)}   mono />
          </Section>

          {/* Cost */}
          <Section title={t("التكاليف والمورد", "Costs & Supplier")} color="border-emerald-100 bg-emerald-50/30" icon={DollarSign}>
            <Field label={t("التكلفة التقديرية", "Estimated Cost")} value={`$${pr.estCost.toLocaleString()}`} mono />
            <Field label={t("التكلفة الفعلية", "Actual Cost")}      value={pr.costUSD ? `$${pr.costUSD.toLocaleString()}` : undefined} mono />
            <Field label={t("المورد", "Supplier")}                   value={pr.supplier}       />
            {supplier?.category && <Field label={t("فئة المورد", "Supplier Category")} value={supplier.category} />}
          </Section>

          {/* Procurement method + signatory chain */}
          {pr.procurementMethod && <SignatoryChain methodName={pr.procurementMethod} />}

          {/* Procurement */}
          {(pr.prReceived || pr.cbaPO || pr.cbaOK || pr.procSt || pr.personProcurement) && (
            <Section title={t("المشتريات", "Procurement")} color="border-orange-100 bg-orange-50/30" icon={CheckCircle2}>
              <Field label={t("عتبة الشراء", "Proc. Method")}      value={pr.procurementMethod}   />
              <Field label={t("استلام الطلب", "PR Received")}       value={formatDate(pr.prReceived)} mono />
              <Field label={t("إعداد CBA/PO", "CBA/PO Prep")}      value={formatDate(pr.cbaPO)}      mono />
              <Field label={t("اعتماد CBA", "CBA Approved")}        value={formatDate(pr.cbaOK)}      mono />
              <Field label={t("حالة المشتريات", "Proc. Status")}    value={pr.procSt}          />
              <Field label={t("المسؤول", "Responsible")}            value={pr.personProcurement} />
            </Section>
          )}

          {/* Finance */}
          {(pr.finFileDate || pr.finRec || pr.payDate || pr.finSt || pr.personFinance) && (
            <Section title={t("المالية", "Finance")} color="border-purple-100 bg-purple-50/30" icon={Landmark}>
              <Field label={t("تسليم الملف للمالية", "File to Finance")}    value={formatDate(pr.finFileDate)} mono />
              <Field label={t("استلام المالية للملف", "Finance Received")}  value={formatDate(pr.finRec)}      mono />
              <Field label={t("تاريخ الدفع", "Payment Date")}               value={formatDate(pr.payDate)}     mono />
              <Field label={t("حالة الملف المالي", "Finance Status")}       value={pr.finSt}            />
              <Field label={t("المسؤول", "Responsible")}                     value={pr.personFinance}    />
            </Section>
          )}

          {/* Responsible persons */}
          {(pr.personPrograms || pr.personProcurement || pr.personLogistics || pr.personFinance) && (
            <div className="border border-slate-200 rounded-lg p-4 bg-white">
              <div className="flex items-center gap-2 mb-3 font-bold text-sm text-slate-700">
                <User className="h-4 w-4 opacity-60" />
                {t("الموظفون المسؤولون", "Responsible Staff")}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {pr.personPrograms && (
                  <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-sm text-blue-800">
                    <span className="font-bold text-xs opacity-60">{t("البرامج", "Programs")}</span>
                    <span className="font-semibold">{pr.personPrograms}</span>
                  </div>
                )}
                {pr.personProcurement && (
                  <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 text-sm text-orange-800">
                    <span className="font-bold text-xs opacity-60">{t("المشتريات", "Procurement")}</span>
                    <span className="font-semibold">{pr.personProcurement}</span>
                  </div>
                )}
                {pr.personLogistics && (
                  <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-sm text-emerald-800">
                    <span className="font-bold text-xs opacity-60">{t("اللوجستيك", "Logistics")}</span>
                    <span className="font-semibold">{pr.personLogistics}</span>
                  </div>
                )}
                {pr.personFinance && (
                  <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-lg px-3 py-2 text-sm text-purple-800">
                    <span className="font-bold text-xs opacity-60">{t("المالية", "Finance")}</span>
                    <span className="font-semibold">{pr.personFinance}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Attachments (#22) ── */}
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/40">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-700">
                <Paperclip className="h-4 w-4 opacity-60" />
                {t("مرفقات ووثائق", "Attachments & Documents")}
                {pr.attachments?.length ? <span className="text-xs bg-blue-100 text-blue-700 px-1.5 rounded-full font-mono">{pr.attachments.length}</span> : null}
              </div>
              {onUpdate && (
                <button type="button" onClick={() => setShowAddAttach(s => !s)} className="text-xs text-blue-600 hover:underline">
                  {showAddAttach ? t("إلغاء", "Cancel") : t("+ رابط جديد", "+ New Link")}
                </button>
              )}
            </div>
            {showAddAttach && (
              <div className="mb-3 flex flex-wrap gap-1.5 items-center">
                <Input placeholder={t("اسم المرفق…", "Attachment name…")} value={attachName} onChange={e => setAttachName(e.target.value)} className="text-xs h-8 flex-1 min-w-[130px]" />
                <Input placeholder="https://…" value={attachUrl} onChange={e => setAttachUrl(e.target.value)} className="text-xs h-8 flex-1 min-w-[160px] font-mono" type="url" />
                <button type="button" onClick={handleAddAttachment} disabled={!attachName.trim() || !attachUrl.trim()} className="text-xs bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-700 disabled:opacity-50 h-8">
                  {t("إضافة", "Add")}
                </button>
              </div>
            )}
            {pr.attachments?.length ? pr.attachments.map((a, idx) => (
              <div key={idx} className="flex items-center gap-2 py-1.5 border-b border-slate-100 last:border-0">
                <ExternalLink className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline truncate flex-1">{a.name}</a>
                <span className="text-xs text-slate-400 shrink-0">{a.addedBy} · {new Date(a.addedAt).toLocaleDateString()}</span>
              </div>
            )) : <p className="text-xs text-slate-400 text-center py-1">{t("لا توجد مرفقات — أضف روابط للوثائق والمستندات", "No attachments — add links to documents and files")}</p>}
          </div>

          {/* ── Audit trail + Comments ── */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 bg-slate-50 border-b border-slate-200">
              <History className="h-4 w-4 text-slate-500" />
              <span className="font-bold text-sm text-slate-700">{t("سجل التدقيق والتعليقات", "Audit Log & Comments")}</span>
              {pr.history && pr.history.length > 0 && (
                <span className="mr-auto text-xs bg-slate-200 text-slate-600 rounded-full px-2 py-0.5 font-mono font-bold">
                  {pr.history.length} {t("حدث", "events")}
                </span>
              )}
            </div>
            <div className="p-4">
              <HistoryTimeline history={pr.history ?? []} />
            </div>

            {/* Comment input */}
            {onAddComment && (
              <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3">
                <div className="flex gap-2 items-start">
                  <textarea
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleComment(); }}
                    placeholder={t("أضف ملاحظة أو تعليقاً على هذا الطلب… (Ctrl+Enter للإرسال)", "Add a note or comment on this PR… (Ctrl+Enter to submit)")}
                    rows={2}
                    className="flex-1 resize-none border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200 placeholder:text-slate-400"
                  />
                  <Button
                    size="sm"
                    onClick={handleComment}
                    disabled={!comment.trim()}
                    className="gap-1.5 bg-blue-600 hover:bg-blue-700 shrink-0 self-end"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    {t("إرسال", "Submit")}
                  </Button>
                </div>
                <p className="text-xs text-slate-400 mt-1">{t("التعليقات مرئية لجميع أعضاء الفريق ولا يمكن حذفها", "Comments are visible to all team members and cannot be deleted")}</p>
              </div>
            )}
          </div>

          {/* Print footer hint */}
          <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
            <Printer className="h-3.5 w-3.5 shrink-0" />
            {t('اضغط "طباعة / PDF" لفتح نافذة الطباعة — اختر "حفظ كـ PDF" من خيارات الطابعة لحفظ ملف.', 'Click "Print / PDF" to open the print dialog — choose "Save as PDF" from the printer options.')}
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {/* ── Reject confirmation dialog ── */}

    {showRejectDialog && (
      <Dialog open onOpenChange={() => setShowRejectDialog(false)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <XCircle className="h-5 w-5" />
              {t("رفض الطلب", "Reject PR")} — {pr.id}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
              {t(
                "سيتم رفض هذا الطلب وإعادته إلى المرحلة الأولى (البرامج). هذا الإجراء يُسجَّل في سجل التدقيق.",
                "This PR will be rejected and returned to Stage 1 (Programs). This action is recorded in the audit log."
              )}
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                {t("سبب الرفض *", "Rejection reason *")}
              </label>
              <Textarea
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder={t("أدخل سبب الرفض بوضوح…", "Enter the rejection reason clearly…")}
                rows={3}
                className="resize-none text-sm"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setShowRejectDialog(false); setRejectReason(""); }}>
              {t("إلغاء", "Cancel")}
            </Button>
            <Button
              onClick={handleRejectConfirm}
              disabled={!rejectReason.trim()}
              className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
            >
              <XCircle className="h-4 w-4" />
              {t("تأكيد الرفض", "Confirm Rejection")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )}
    </>
  );
}

