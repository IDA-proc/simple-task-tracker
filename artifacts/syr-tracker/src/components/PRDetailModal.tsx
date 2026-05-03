import { useState } from "react";
import { PR, PRHistoryEntry, Supplier, loadStageRules, loadProcThresholds } from "@/data/initialData";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DollarSign, MapPin, User, Package, Landmark, CheckCircle2, AlertTriangle, Printer, History, ArrowLeft, MessageSquarePlus, PenLine } from "lucide-react";
import { printPR } from "@/utils/printPR";
import { formatDate } from "@/utils/formatDate";

const ROLE_BADGE: Record<string, string> = {
  Management: "bg-violet-100 text-violet-800 border border-violet-200",
  Programs:   "bg-blue-100 text-blue-800 border border-blue-200",
  Procurement:"bg-orange-100 text-orange-800 border border-orange-200",
  Logistics:  "bg-teal-100 text-teal-800 border border-teal-200",
  Finance:    "bg-purple-100 text-purple-800 border border-purple-200",
  Admin:      "bg-slate-700 text-white",
};
const ROLE_AR: Record<string, string> = {
  Management: "إدارة", Programs: "برامج", Procurement: "مشتريات",
  Logistics: "لوجستيك", Finance: "مالية", Admin: "مدير",
};

function SignatoryChain({ methodName }: { methodName: string }) {
  const thresholds = loadProcThresholds();
  const match = thresholds.find(t => t.name === methodName);
  const sigs = match?.signatories || [];

  return (
    <div className="border border-teal-200 bg-teal-50/40 rounded-lg px-4 py-3 space-y-2">
      <div className="flex items-center gap-2">
        <PenLine className="h-4 w-4 text-teal-600 shrink-0" />
        <span className="text-xs font-bold text-teal-700 uppercase tracking-wide">عتبة الشراء</span>
        <span className="font-bold text-teal-900 text-sm">{methodName}</span>
      </div>
      {sigs.length > 0 ? (
        <div>
          <p className="text-xs text-slate-500 mb-2">سلسلة التوقيع المطلوبة:</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {sigs.map((s, idx) => (
              <div key={s.userId} className="flex items-center gap-1">
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-2.5 py-1 text-xs shadow-sm">
                  <span className="text-slate-400 font-mono text-[10px]">{idx + 1}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${ROLE_BADGE[s.role] || "bg-slate-100 text-slate-600"}`}>
                    {ROLE_AR[s.role] || s.role}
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
        <p className="text-xs text-slate-400 italic">لم يُحدَّد موقّعون لهذه العتبة بعد</p>
      )}
    </div>
  );
}

interface Props {
  pr: PR;
  suppliers: Supplier[];
  onClose: () => void;
  onAddComment?: (text: string) => void;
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
        لا يوجد سجل تدقيق بعد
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
        const dateStr = d.toLocaleDateString("ar-SY", { day: "2-digit", month: "short", year: "numeric" });
        const timeStr = d.toLocaleTimeString("ar-SY", { hour: "2-digit", minute: "2-digit" });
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

export function PRDetailModal({ pr, suppliers, onClose, onAddComment }: Props) {
  const stageRules = loadStageRules();
  const thresholds = loadProcThresholds();
  const maxStage   = stageRules[stageRules.length - 1]?.stage ?? 6;
  const stageRule  = stageRules.find(r => r.stage === pr.stage);
  const supplier   = suppliers.find(s => s.name === pr.supplier);
  const isOverdue  = pr.stage < maxStage && !pr.actualDel && pr.reqDelivery && new Date(pr.reqDelivery) < new Date();

  const [comment, setComment] = useState("");

  const handlePrint = () => printPR(pr, stageRules, suppliers, thresholds, pr.history);

  const handleComment = () => {
    const text = comment.trim();
    if (!text || !onAddComment) return;
    onAddComment(text);
    setComment("");
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[720px] max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="flex items-center gap-3 flex-wrap">
              <span className="font-mono text-blue-600 text-lg">{pr.id}</span>
              <Badge
                variant="outline"
                className={`text-xs border font-semibold ${stageRule?.color ?? ""} text-white border-transparent`}
              >
                {pr.stage} · {stageRule?.label ?? `مرحلة ${pr.stage}`}
              </Badge>
              {isOverdue && (
                <Badge variant="outline" className="text-xs border-red-300 bg-red-50 text-red-700 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> متأخر
                </Badge>
              )}
              {pr.stage === maxStage && (
                <Badge variant="outline" className="text-xs border-emerald-300 bg-emerald-50 text-emerald-700">
                  ✓ مكتمل
                </Badge>
              )}
            </DialogTitle>

            {/* Print button */}
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50 shrink-0"
              title="طباعة / حفظ PDF"
            >
              <Printer className="h-3.5 w-3.5" />
              طباعة / PDF
            </Button>
          </div>
        </DialogHeader>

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
          <Section title="بيانات الطلب" color="border-slate-200 bg-slate-50/50" icon={Package}>
            <Field label="التاريخ"       value={formatDate(pr.date)}      mono />
            <Field label="مقدم الطلب"    value={pr.requestor}      />
            <Field label="المانح"         value={pr.donor}          />
            <Field label="بند الميزانية" value={pr.code}      mono />
            <div className="col-span-2 space-y-0.5">
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide">الوصف</p>
              <p className="text-sm text-slate-800 leading-relaxed">{pr.desc}</p>
            </div>
          </Section>

          {/* Location & dates */}
          <Section title="الموقع والتواريخ" color="border-blue-100 bg-blue-50/30" icon={MapPin}>
            <Field label="المنطقة"              value={pr.area}       />
            <Field label="موقع التسليم"          value={pr.center}     />
            <Field label="التسليم المطلوب"       value={formatDate(pr.reqDelivery)} mono />
            <Field label="التسليم المتفق عليه"  value={formatDate(pr.agreedDel)}   mono />
            <Field label="الاستلام الفعلي"       value={formatDate(pr.actualDel)}   mono />
          </Section>

          {/* Cost */}
          <Section title="التكاليف والمورد" color="border-emerald-100 bg-emerald-50/30" icon={DollarSign}>
            <Field label="التكلفة التقديرية" value={`$${pr.estCost.toLocaleString()}`} mono />
            <Field label="التكلفة الفعلية"   value={pr.costUSD ? `$${pr.costUSD.toLocaleString()}` : undefined} mono />
            <Field label="المورد"             value={pr.supplier}       />
            {supplier?.category && <Field label="فئة المورد" value={supplier.category} />}
          </Section>

          {/* Procurement method + signatory chain */}
          {pr.procurementMethod && <SignatoryChain methodName={pr.procurementMethod} />}

          {/* Procurement */}
          {(pr.prReceived || pr.cbaPO || pr.cbaOK || pr.procSt || pr.personProcurement) && (
            <Section title="المشتريات" color="border-orange-100 bg-orange-50/30" icon={CheckCircle2}>
              <Field label="عتبة الشراء"     value={pr.procurementMethod}   />
              <Field label="استلام الطلب"    value={formatDate(pr.prReceived)} mono />
              <Field label="إعداد CBA/PO"    value={formatDate(pr.cbaPO)}      mono />
              <Field label="اعتماد CBA"      value={formatDate(pr.cbaOK)}      mono />
              <Field label="حالة المشتريات"  value={pr.procSt}          />
              <Field label="المسؤول"          value={pr.personProcurement} />
            </Section>
          )}

          {/* Finance */}
          {(pr.finFileDate || pr.finRec || pr.payDate || pr.finSt || pr.personFinance) && (
            <Section title="المالية" color="border-purple-100 bg-purple-50/30" icon={Landmark}>
              <Field label="تسليم الملف للمالية"  value={formatDate(pr.finFileDate)} mono />
              <Field label="استلام المالية للملف" value={formatDate(pr.finRec)}      mono />
              <Field label="تاريخ الدفع"           value={formatDate(pr.payDate)}     mono />
              <Field label="حالة الملف المالي"     value={pr.finSt}            />
              <Field label="المسؤول"               value={pr.personFinance}    />
            </Section>
          )}

          {/* Responsible persons */}
          {(pr.personPrograms || pr.personProcurement || pr.personLogistics || pr.personFinance) && (
            <div className="border border-slate-200 rounded-lg p-4 bg-white">
              <div className="flex items-center gap-2 mb-3 font-bold text-sm text-slate-700">
                <User className="h-4 w-4 opacity-60" />
                الموظفون المسؤولون
              </div>
              <div className="grid grid-cols-2 gap-2">
                {pr.personPrograms && (
                  <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-sm text-blue-800">
                    <span className="font-bold text-xs opacity-60">البرامج</span>
                    <span className="font-semibold">{pr.personPrograms}</span>
                  </div>
                )}
                {pr.personProcurement && (
                  <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 text-sm text-orange-800">
                    <span className="font-bold text-xs opacity-60">المشتريات</span>
                    <span className="font-semibold">{pr.personProcurement}</span>
                  </div>
                )}
                {pr.personLogistics && (
                  <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-sm text-emerald-800">
                    <span className="font-bold text-xs opacity-60">اللوجستيك</span>
                    <span className="font-semibold">{pr.personLogistics}</span>
                  </div>
                )}
                {pr.personFinance && (
                  <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-lg px-3 py-2 text-sm text-purple-800">
                    <span className="font-bold text-xs opacity-60">المالية</span>
                    <span className="font-semibold">{pr.personFinance}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Audit trail + Comments ── */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 bg-slate-50 border-b border-slate-200">
              <History className="h-4 w-4 text-slate-500" />
              <span className="font-bold text-sm text-slate-700">سجل التدقيق والتعليقات</span>
              {pr.history && pr.history.length > 0 && (
                <span className="mr-auto text-xs bg-slate-200 text-slate-600 rounded-full px-2 py-0.5 font-mono font-bold">
                  {pr.history.length} حدث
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
                    placeholder="أضف ملاحظة أو تعليقاً على هذا الطلب… (Ctrl+Enter للإرسال)"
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
                    إرسال
                  </Button>
                </div>
                <p className="text-xs text-slate-400 mt-1">التعليقات مرئية لجميع أعضاء الفريق ولا يمكن حذفها</p>
              </div>
            )}
          </div>

          {/* Print footer hint */}
          <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
            <Printer className="h-3.5 w-3.5 shrink-0" />
            اضغط "طباعة / PDF" لفتح نافذة الطباعة — اختر "حفظ كـ PDF" من خيارات الطابعة لحفظ ملف.
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
