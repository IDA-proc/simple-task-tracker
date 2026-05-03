import { useState } from "react";
import { PR, Supplier, loadDeptStaff, loadProcStatuses, loadFinStatuses, loadProcThresholds } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Info } from "lucide-react";

interface EditPRModalProps {
  pr: PR;
  userRole: string;
  onClose: () => void;
  onSubmit: (updates: Partial<PR>) => void;
  suppliers: Supplier[];
}

const ROLE_SECTION_COLORS: Record<string, { header: string; border: string; dot: string }> = {
  Programs:    { header: "text-blue-800",   border: "border-blue-100",   dot: "bg-blue-500" },
  Procurement: { header: "text-orange-800", border: "border-orange-100", dot: "bg-orange-500" },
  Logistics:   { header: "text-emerald-800",border: "border-emerald-100",dot: "bg-emerald-500" },
  Finance:     { header: "text-purple-800", border: "border-purple-100", dot: "bg-purple-500" },
  Admin:       { header: "text-slate-800",  border: "border-slate-200",  dot: "bg-slate-500" },
};

function toDateInputValue(val: string | undefined): string {
  if (!val) return "";
  const d = new Date(val);
  if (isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
}

function SectionHeader({ title, role }: { title: string; role: string }) {
  const c = ROLE_SECTION_COLORS[role] || ROLE_SECTION_COLORS.Admin;
  return (
    <div className={`flex items-center gap-2 mb-3 font-bold text-sm ${c.header}`}>
      <span className={`w-2.5 h-2.5 rounded-full ${c.dot}`} />
      {title}
    </div>
  );
}

function FieldHint({ text }: { text: string }) {
  return (
    <span
      className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-slate-200 text-slate-500 text-[9px] font-bold cursor-help hover:bg-blue-100 hover:text-blue-600 transition-colors mr-1 align-middle"
      title={text}
    >
      ?
    </span>
  );
}

function StaffSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Select value={value || ""} onValueChange={onChange}>
        <SelectTrigger dir="rtl">
          <SelectValue placeholder="اختر الموظف المسؤول" />
        </SelectTrigger>
        <SelectContent dir="rtl">
          <SelectItem value="_none">— بدون —</SelectItem>
          {options.map(name => (
            <SelectItem key={name} value={name}>{name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function EditPRModal({ pr, userRole, onClose, onSubmit, suppliers }: EditPRModalProps) {
  const [formData, setFormData] = useState<Partial<PR>>({ ...pr });
  const staff          = loadDeptStaff();
  const PROC_STATUSES  = loadProcStatuses();
  const FIN_STATUSES   = loadFinStatuses();
  const THRESHOLDS     = loadProcThresholds();

  const handle = (field: keyof PR, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let stage = formData.stage ?? pr.stage;

    if (userRole === "Procurement" || userRole === "Admin") {
      if (formData.prReceived) stage = Math.max(stage, 2);
      if (formData.cbaPO)      stage = Math.max(stage, 3);
      if (formData.procSt === "Pending for Delivery") stage = Math.max(stage, 3);
    }
    if (userRole === "Logistics" || userRole === "Admin") {
      if (formData.agreedDel) stage = Math.max(stage, 4);
      if (formData.actualDel) stage = Math.max(stage, 5);
    }
    if (userRole === "Finance" || userRole === "Admin") {
      if (formData.finFileDate) stage = Math.max(stage, 5);
      if (formData.payDate)     stage = 6;
    }

    onSubmit({ ...formData, stage });
  };

  const showPrograms    = userRole === "Programs"    || userRole === "Admin";
  const showProcurement = userRole === "Procurement" || userRole === "Admin";
  const showLogistics   = userRole === "Logistics"   || userRole === "Admin";
  const showFinance     = userRole === "Finance"      || userRole === "Admin";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            تحديث الطلب{" "}
            <span className="font-mono text-blue-600 text-base">{pr.id}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm grid grid-cols-2 gap-x-6 gap-y-1.5 mb-2">
          <div className="text-slate-500">المانح: <span className="text-slate-800 font-semibold">{pr.donor}</span></div>
          <div className="text-slate-500">البند: <span className="text-slate-800 font-mono font-semibold">{pr.code}</span></div>
          <div className="text-slate-500">الموقع: <span className="text-slate-800">{pr.center}</span></div>
          <div className="text-slate-500">مقدم الطلب: <span className="text-slate-800">{pr.requestor}</span></div>
          <div className="col-span-2 text-slate-500">
            الوصف: <span className="text-slate-800">{pr.desc}</span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5 text-xs text-blue-700 bg-blue-50 rounded px-2 py-1.5 border border-blue-100 mt-1">
            <Info className="h-3.5 w-3.5 shrink-0" />
            تحديد تاريخ الدفع يُنهي الطلب (مرحلة 6) ويُحدّث الميزانية تلقائياً
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">

          {/* ── Programs ── */}
          {showPrograms && pr.stage === 1 && (
            <div className={`border ${ROLE_SECTION_COLORS.Programs.border} rounded-lg p-4`}>
              <SectionHeader title="بيانات البرامج" role="Programs" />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">مقدم الطلب</Label>
                  <Input value={formData.requestor || ""} onChange={e => handle("requestor", e.target.value)} />
                </div>
                <StaffSelect
                  label="الموظف المسؤول — البرامج"
                  value={formData.personPrograms}
                  options={staff.programs}
                  onChange={v => handle("personPrograms", v === "_none" ? "" : v)}
                />
                <div className="space-y-1.5">
                  <Label className="text-xs">التكلفة التقديرية ($)</Label>
                  <Input type="number" value={formData.estCost || ""} onChange={e => handle("estCost", Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">تاريخ التسليم المطلوب</Label>
                  <Input type="date" value={toDateInputValue(formData.reqDelivery)} onChange={e => handle("reqDelivery", e.target.value)} />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs">الوصف</Label>
                  <Textarea rows={2} value={formData.desc || ""} onChange={e => handle("desc", e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* ── Procurement ── */}
          {showProcurement && (
            <div className={`border ${ROLE_SECTION_COLORS.Procurement.border} rounded-lg p-4`}>
              <SectionHeader title="بيانات المشتريات" role="Procurement" />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    تاريخ استلام الطلب
                    <FieldHint text="التاريخ الذي تلقّى فيه قسم المشتريات طلب الشراء رسمياً من البرامج — ينقل الطلب إلى مرحلة المشتريات" />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.prReceived)} onChange={e => handle("prReceived", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    تاريخ إعداد CBA / PO
                    <FieldHint text="مقارنة العروض (Cost Benefit Analysis) وإعداد أمر الشراء (Purchase Order) — ينقل الطلب إلى مرحلة التفاوض" />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.cbaPO)} onChange={e => handle("cbaPO", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    تاريخ اعتماد CBA
                    <FieldHint text="تاريخ موافقة الإدارة على مقارنة العروض ومنح أمر الشراء للمورد المختار" />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.cbaOK)} onChange={e => handle("cbaOK", e.target.value)} />
                </div>
                <StaffSelect
                  label="الموظف المسؤول — المشتريات"
                  value={formData.personProcurement}
                  options={staff.procurement}
                  onChange={v => handle("personProcurement", v === "_none" ? "" : v)}
                />
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-semibold text-orange-700">عتبة الشراء</Label>
                  <Select value={formData.procurementMethod || ""} onValueChange={v => handle("procurementMethod", v === "_none" ? "" : v)}>
                    <SelectTrigger dir="rtl"><SelectValue placeholder="اختر عتبة الشراء" /></SelectTrigger>
                    <SelectContent dir="rtl">
                      <SelectItem value="_none">— بدون —</SelectItem>
                      {THRESHOLDS.map(t => (
                        <SelectItem key={t.id} value={t.name}>
                          <span className="font-semibold">{t.name}</span>
                          {!t.isEmergency && (
                            <span className="text-xs text-slate-500 mr-2">
                              ${t.minAmount.toLocaleString()}{t.maxAmount != null ? ` — $${t.maxAmount.toLocaleString()}` : "+"}
                            </span>
                          )}
                          {t.isEmergency && <span className="text-xs text-rose-500 mr-2">طوارئ — أي مبلغ</span>}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">المورد</Label>
                  <Select value={formData.supplier || ""} onValueChange={v => handle("supplier", v)}>
                    <SelectTrigger dir="rtl"><SelectValue placeholder="اختر المورد" /></SelectTrigger>
                    <SelectContent dir="rtl">
                      <SelectItem value="_none">— بدون —</SelectItem>
                      {suppliers.filter(s => s.active).map(s => (
                        <SelectItem key={s.name} value={s.name}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">التكلفة الفعلية ($)</Label>
                  <Input type="number" value={formData.costUSD || ""} onChange={e => handle("costUSD", Number(e.target.value))} className="font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">حالة المشتريات</Label>
                  <Select value={formData.procSt || ""} onValueChange={v => handle("procSt", v)}>
                    <SelectTrigger dir="rtl"><SelectValue placeholder="اختر الحالة" /></SelectTrigger>
                    <SelectContent dir="rtl">
                      {PROC_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">حالة الملف المالي</Label>
                  <Select value={formData.finSt || ""} onValueChange={v => handle("finSt", v)}>
                    <SelectTrigger dir="rtl"><SelectValue placeholder="اختر الحالة" /></SelectTrigger>
                    <SelectContent dir="rtl">
                      <SelectItem value="_none">— بدون —</SelectItem>
                      {FIN_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {/* ── Logistics ── */}
          {showLogistics && (
            <div className={`border ${ROLE_SECTION_COLORS.Logistics.border} rounded-lg p-4`}>
              <SectionHeader title="بيانات اللوجستيك" role="Logistics" />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    تاريخ التسليم المتفق عليه
                    <FieldHint text="التاريخ المحدد مع المورد لتسليم البضاعة — ينقل الطلب إلى مرحلة الاستلام" />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.agreedDel)} onChange={e => handle("agreedDel", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    تاريخ الاستلام الفعلي
                    <FieldHint text="تاريخ استلام البضاعة فعلياً في الموقع — ينقل الطلب إلى مرحلة الدفع" />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.actualDel)} onChange={e => handle("actualDel", e.target.value)} />
                </div>
                <StaffSelect
                  label="الموظف المسؤول — اللوجستيك"
                  value={formData.personLogistics}
                  options={staff.logistics}
                  onChange={v => handle("personLogistics", v === "_none" ? "" : v)}
                />
              </div>
            </div>
          )}

          {/* ── Finance ── */}
          {showFinance && (
            <div className={`border ${ROLE_SECTION_COLORS.Finance.border} rounded-lg p-4`}>
              <SectionHeader title="بيانات المالية" role="Finance" />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    تاريخ تسليم الملف للمالية
                    <FieldHint text="تاريخ إرسال ملف الدفع من المشتريات إلى قسم المالية — ينقل الطلب إلى مرحلة المالية" />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.finFileDate)} onChange={e => handle("finFileDate", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    تاريخ استلام المالية للملف
                    <FieldHint text="تأكيد استلام قسم المالية للملف وبدء معالجة طلب الدفع" />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.finRec)} onChange={e => handle("finRec", e.target.value)} />
                </div>
                <StaffSelect
                  label="الموظف المسؤول — المالية"
                  value={formData.personFinance}
                  options={staff.finance}
                  onChange={v => handle("personFinance", v === "_none" ? "" : v)}
                />
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-semibold text-purple-700">تاريخ الدفع — يُغلق الطلب ويُحدّث الميزانية</Label>
                  <Input type="date" value={toDateInputValue(formData.payDate)} onChange={e => handle("payDate", e.target.value)} className="border-purple-200 focus:border-purple-400 font-mono" />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:justify-start pt-2">
            <Button type="submit" data-testid="btn-save-edit-pr">حفظ التغييرات</Button>
            <Button type="button" variant="outline" onClick={onClose} data-testid="btn-cancel-edit-pr">إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
