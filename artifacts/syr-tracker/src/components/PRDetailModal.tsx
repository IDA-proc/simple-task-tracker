import { PR, Supplier, loadStageRules } from "@/data/initialData";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Calendar, DollarSign, MapPin, User, Package, TruckIcon, Landmark, CheckCircle2, Clock, AlertTriangle } from "lucide-react";

interface Props {
  pr: PR;
  suppliers: Supplier[];
  onClose: () => void;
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

function Section({ title, color, icon: Icon, children }: { title: string; color: string; icon: React.ElementType; children: React.ReactNode }) {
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

export function PRDetailModal({ pr, suppliers, onClose }: Props) {
  const stageRules = loadStageRules();
  const maxStage = stageRules[stageRules.length - 1]?.stage ?? 6;
  const stageRule = stageRules.find(r => r.stage === pr.stage);
  const supplier = suppliers.find(s => s.name === pr.supplier);

  const isOverdue = pr.stage < maxStage && !pr.actualDel && pr.reqDelivery && new Date(pr.reqDelivery) < new Date();

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[720px] max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span className="font-mono text-blue-600 text-lg">{pr.id}</span>
            <Badge variant="outline" className={`text-xs border font-semibold ${stageRule?.color ?? ""} text-white border-transparent`}>
              {pr.stage} · {stageRule?.label ?? `مرحلة ${pr.stage}`}
            </Badge>
            {isOverdue && (
              <Badge variant="outline" className="text-xs border-red-300 bg-red-50 text-red-700 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> متأخر
              </Badge>
            )}
          </DialogTitle>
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

        <div className="space-y-3 pt-1">
          {/* Basic info */}
          <Section title="بيانات الطلب" color="border-slate-200 bg-slate-50/50" icon={Package}>
            <Field label="التاريخ" value={pr.date} mono />
            <Field label="مقدم الطلب" value={pr.requestor} />
            <Field label="المانح" value={pr.donor} />
            <Field label="بند الميزانية" value={pr.code} mono />
            <div className="col-span-2 space-y-0.5">
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide">الوصف</p>
              <p className="text-sm text-slate-800">{pr.desc}</p>
            </div>
          </Section>

          {/* Location & dates */}
          <Section title="الموقع والتواريخ" color="border-blue-100 bg-blue-50/30" icon={MapPin}>
            <Field label="المنطقة" value={pr.area} />
            <Field label="موقع التسليم" value={pr.center} />
            <Field label="التسليم المطلوب" value={pr.reqDelivery} mono />
            <Field label="التسليم المتفق عليه" value={pr.agreedDel} mono />
            <Field label="الاستلام الفعلي" value={pr.actualDel} mono />
          </Section>

          {/* Cost */}
          <Section title="التكاليف" color="border-emerald-100 bg-emerald-50/30" icon={DollarSign}>
            <Field label="التكلفة التقديرية" value={`$${pr.estCost.toLocaleString()}`} mono />
            <Field label="التكلفة الفعلية" value={pr.costUSD ? `$${pr.costUSD.toLocaleString()}` : undefined} mono />
            <Field label="المورد" value={pr.supplier} />
            {supplier?.category && <Field label="فئة المورد" value={supplier.category} />}
          </Section>

          {/* Procurement */}
          {(pr.prReceived || pr.cbaPO || pr.cbaOK || pr.procSt || pr.personProcurement) && (
            <Section title="المشتريات" color="border-orange-100 bg-orange-50/30" icon={CheckCircle2}>
              <Field label="استلام الطلب" value={pr.prReceived} mono />
              <Field label="إعداد CBA/PO" value={pr.cbaPO} mono />
              <Field label="اعتماد CBA" value={pr.cbaOK} mono />
              <Field label="حالة المشتريات" value={pr.procSt} />
              <Field label="المسؤول" value={pr.personProcurement} />
            </Section>
          )}

          {/* Finance */}
          {(pr.finFileDate || pr.finRec || pr.payDate || pr.finSt || pr.personFinance) && (
            <Section title="المالية" color="border-purple-100 bg-purple-50/30" icon={Landmark}>
              <Field label="تسليم الملف للمالية" value={pr.finFileDate} mono />
              <Field label="استلام المالية للملف" value={pr.finRec} mono />
              <Field label="تاريخ الدفع" value={pr.payDate} mono />
              <Field label="حالة الملف المالي" value={pr.finSt} />
              <Field label="المسؤول" value={pr.personFinance} />
            </Section>
          )}

          {/* Responsible persons summary */}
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
                    <span>{pr.personPrograms}</span>
                  </div>
                )}
                {pr.personProcurement && (
                  <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 text-sm text-orange-800">
                    <span className="font-bold text-xs opacity-60">المشتريات</span>
                    <span>{pr.personProcurement}</span>
                  </div>
                )}
                {pr.personLogistics && (
                  <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-sm text-emerald-800">
                    <span className="font-bold text-xs opacity-60">اللوجستيك</span>
                    <span>{pr.personLogistics}</span>
                  </div>
                )}
                {pr.personFinance && (
                  <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-lg px-3 py-2 text-sm text-purple-800">
                    <span className="font-bold text-xs opacity-60">المالية</span>
                    <span>{pr.personFinance}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
