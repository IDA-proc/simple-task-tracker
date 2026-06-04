import { useState } from "react";
import { PR, Supplier, loadDeptStaff, loadProcStatuses, loadFinStatuses, loadProcThresholds } from "@/data/initialData";
import { useT } from "@/i18n/LanguageContext";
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
  placeholder,
}: {
  label: string;
  value: string | undefined;
  options: string[];
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Select value={value || ""} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="_none">— {placeholder} —</SelectItem>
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
  const t = useT();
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
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            {t("تحديث الطلب", "Update Request")}{" "}
            <span className="font-mono text-blue-600 text-base">{pr.id}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm grid grid-cols-2 gap-x-6 gap-y-1.5 mb-2">
          <div className="text-slate-500">{t("المانح", "Donor")}: <span className="text-slate-800 font-semibold">{pr.donor}</span></div>
          <div className="text-slate-500">{t("البند", "Line")}: <span className="text-slate-800 font-mono font-semibold">{pr.code}</span></div>
          <div className="text-slate-500">{t("الموقع", "Location")}: <span className="text-slate-800">{pr.center}</span></div>
          <div className="text-slate-500">{t("مقدم الطلب", "Requestor")}: <span className="text-slate-800">{pr.requestor}</span></div>
          <div className="col-span-2 text-slate-500">
            {t("الوصف", "Description")}: <span className="text-slate-800">{pr.desc}</span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5 text-xs text-blue-700 bg-blue-50 rounded px-2 py-1.5 border border-blue-100 mt-1">
            <Info className="h-3.5 w-3.5 shrink-0" />
            {t("تحديد تاريخ الدفع يُنهي الطلب (مرحلة 6) ويُحدّث الميزانية تلقائياً", "Setting the payment date closes the request (stage 6) and auto-updates the budget")}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">

          {/* ── Programs ── */}
          {showPrograms && pr.stage === 1 && (
            <div className={`border ${ROLE_SECTION_COLORS.Programs.border} rounded-lg p-4`}>
              <SectionHeader title={t("بيانات البرامج", "Programs Data")} role="Programs" />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("مقدم الطلب", "Requestor")}</Label>
                  <Input value={formData.requestor || ""} onChange={e => handle("requestor", e.target.value)} />
                </div>
                <StaffSelect
                  label={t("الموظف المسؤول — البرامج", "Responsible Staff — Programs")}
                  value={formData.personPrograms}
                  options={staff.programs}
                  onChange={v => handle("personPrograms", v === "_none" ? "" : v)}
                  placeholder={t("اختر الموظف", "Select staff")}
                />
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("التكلفة التقديرية ($)", "Estimated Cost ($)")}</Label>
                  <Input type="number" value={formData.estCost || ""} onChange={e => handle("estCost", Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("تاريخ التسليم المطلوب", "Required Delivery Date")}</Label>
                  <Input type="date" value={toDateInputValue(formData.reqDelivery)} onChange={e => handle("reqDelivery", e.target.value)} />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs">{t("الوصف", "Description")}</Label>
                  <Textarea rows={2} value={formData.desc || ""} onChange={e => handle("desc", e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* ── Procurement ── */}
          {showProcurement && (
            <div className={`border ${ROLE_SECTION_COLORS.Procurement.border} rounded-lg p-4`}>
              <SectionHeader title={t("بيانات المشتريات", "Procurement Data")} role="Procurement" />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {t("تاريخ استلام الطلب", "PR Received Date")}
                    <FieldHint text={t("التاريخ الذي تلقّى فيه قسم المشتريات طلب الشراء رسمياً من البرامج — ينقل الطلب إلى مرحلة المشتريات", "Date procurement received the PR from programs — moves to procurement stage")} />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.prReceived)} onChange={e => handle("prReceived", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {t("تاريخ إعداد CBA / PO", "CBA / PO Prepared Date")}
                    <FieldHint text={t("مقارنة العروض (Cost Benefit Analysis) وإعداد أمر الشراء (Purchase Order) — ينقل الطلب إلى مرحلة التفاوض", "Cost Benefit Analysis & Purchase Order preparation — moves to negotiation stage")} />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.cbaPO)} onChange={e => handle("cbaPO", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {t("تاريخ اعتماد CBA", "CBA Approval Date")}
                    <FieldHint text={t("تاريخ موافقة الإدارة على مقارنة العروض ومنح أمر الشراء للمورد المختار", "Management approval date for CBA and awarding PO to selected supplier")} />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.cbaOK)} onChange={e => handle("cbaOK", e.target.value)} />
                </div>
                <StaffSelect
                  label={t("الموظف المسؤول — المشتريات", "Responsible Staff — Procurement")}
                  value={formData.personProcurement}
                  options={staff.procurement}
                  onChange={v => handle("personProcurement", v === "_none" ? "" : v)}
                  placeholder={t("اختر الموظف", "Select staff")}
                />
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-semibold text-orange-700">{t("عتبة الشراء", "Procurement Threshold")}</Label>
                  <Select value={formData.procurementMethod || ""} onValueChange={v => handle("procurementMethod", v === "_none" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder={t("اختر عتبة الشراء", "Select threshold")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">— {t("بدون", "None")} —</SelectItem>
                      {THRESHOLDS.map(thresh => (
                        <SelectItem key={thresh.id} value={thresh.name}>
                          <span className="font-semibold">{thresh.name}</span>
                          {!thresh.isEmergency && (
                            <span className="text-xs text-slate-500 mr-2">
                              ${thresh.minAmount.toLocaleString()}{thresh.maxAmount != null ? ` — $${thresh.maxAmount.toLocaleString()}` : "+"}
                            </span>
                          )}
                          {thresh.isEmergency && <span className="text-xs text-rose-500 mr-2">{t("طوارئ — أي مبلغ", "Emergency — any amount")}</span>}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("المورد الرئيسي", "Primary Supplier")}</Label>
                  <Select value={formData.supplier || ""} onValueChange={v => handle("supplier", v)}>
                    <SelectTrigger><SelectValue placeholder={t("اختر المورد", "Select supplier")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">— {t("بدون", "None")} —</SelectItem>
                      {suppliers.filter(s => s.active).map(s => (
                        <SelectItem key={s.name} value={s.name}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Multiple suppliers (#4) */}
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs">{t("موردون إضافيون (تحليل العروض)", "Additional Suppliers (CBA)")}</Label>
                  <div className="flex flex-wrap gap-1.5 p-2 border border-slate-200 rounded-lg bg-slate-50 min-h-[36px]">
                    {suppliers.filter(s => s.active && s.name !== formData.supplier).map(s => {
                      const inList = (formData.suppliers || []).includes(s.name);
                      return (
                        <button
                          key={s.name}
                          type="button"
                          onClick={() => {
                            const current: string[] = (formData.suppliers as string[] | undefined) || [];
                            setFormData(prev => ({ ...prev, suppliers: inList ? current.filter(x => x !== s.name) : [...current, s.name] }));
                          }}
                          className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${inList ? "bg-orange-600 text-white border-orange-600" : "bg-white text-slate-600 border-slate-300 hover:border-orange-300"}`}
                        >
                          {s.name}
                        </button>
                      );
                    })}
                    {suppliers.filter(s => s.active).length === 0 && (
                      <span className="text-xs text-slate-400">{t("لا يوجد موردون نشطون", "No active suppliers")}</span>
                    )}
                  </div>
                  {(formData.suppliers?.length ?? 0) > 0 && (
                    <p className="text-xs text-slate-500">{t("المختارون:", "Selected:")} {(formData.suppliers as string[]).join("، ")}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("التكلفة الفعلية ($)", "Actual Cost ($)")}</Label>
                  <Input type="number" value={formData.costUSD || ""} onChange={e => handle("costUSD", Number(e.target.value))} className="font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("حالة المشتريات", "Procurement Status")}</Label>
                  <Select value={formData.procSt || ""} onValueChange={v => handle("procSt", v)}>
                    <SelectTrigger><SelectValue placeholder={t("اختر الحالة", "Select status")} /></SelectTrigger>
                    <SelectContent>
                      {PROC_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("حالة الملف المالي", "Financial File Status")}</Label>
                  <Select value={formData.finSt || ""} onValueChange={v => handle("finSt", v)}>
                    <SelectTrigger><SelectValue placeholder={t("اختر الحالة", "Select status")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">— {t("بدون", "None")} —</SelectItem>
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
              <SectionHeader title={t("بيانات اللوجستيك", "Logistics Data")} role="Logistics" />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {t("تاريخ التسليم المتفق عليه", "Agreed Delivery Date")}
                    <FieldHint text={t("التاريخ المحدد مع المورد لتسليم البضاعة — ينقل الطلب إلى مرحلة الاستلام", "Date agreed with supplier for delivery — moves to receipt stage")} />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.agreedDel)} onChange={e => handle("agreedDel", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {t("تاريخ الاستلام الفعلي", "Actual Receipt Date")}
                    <FieldHint text={t("تاريخ استلام البضاعة فعلياً في الموقع — ينقل الطلب إلى مرحلة الدفع", "Date goods were actually received at site — moves to payment stage")} />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.actualDel)} onChange={e => handle("actualDel", e.target.value)} />
                </div>
                <StaffSelect
                  label={t("الموظف المسؤول — اللوجستيك", "Responsible Staff — Logistics")}
                  value={formData.personLogistics}
                  options={staff.logistics}
                  onChange={v => handle("personLogistics", v === "_none" ? "" : v)}
                  placeholder={t("اختر الموظف", "Select staff")}
                />
              </div>
            </div>
          )}

          {/* ── Finance ── */}
          {showFinance && (
            <div className={`border ${ROLE_SECTION_COLORS.Finance.border} rounded-lg p-4`}>
              <SectionHeader title={t("بيانات المالية", "Finance Data")} role="Finance" />
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {t("تاريخ تسليم الملف للمالية", "File Sent to Finance Date")}
                    <FieldHint text={t("تاريخ إرسال ملف الدفع من المشتريات إلى قسم المالية — ينقل الطلب إلى مرحلة المالية", "Date payment file was sent from procurement to finance — moves to finance stage")} />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.finFileDate)} onChange={e => handle("finFileDate", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    {t("تاريخ استلام المالية للملف", "Finance File Received Date")}
                    <FieldHint text={t("تأكيد استلام قسم المالية للملف وبدء معالجة طلب الدفع", "Finance department's confirmation of receipt and start of payment processing")} />
                  </Label>
                  <Input type="date" value={toDateInputValue(formData.finRec)} onChange={e => handle("finRec", e.target.value)} />
                </div>
                <StaffSelect
                  label={t("الموظف المسؤول — المالية", "Responsible Staff — Finance")}
                  value={formData.personFinance}
                  options={staff.finance}
                  onChange={v => handle("personFinance", v === "_none" ? "" : v)}
                  placeholder={t("اختر الموظف", "Select staff")}
                />
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-semibold text-purple-700">{t("تاريخ الدفع — يُغلق الطلب ويُحدّث الميزانية", "Payment Date — closes request and updates budget")}</Label>
                  <Input type="date" value={toDateInputValue(formData.payDate)} onChange={e => handle("payDate", e.target.value)} className="border-purple-200 focus:border-purple-400 font-mono" />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:justify-start pt-2">
            <Button type="submit" data-testid="btn-save-edit-pr">{t("حفظ التغييرات", "Save Changes")}</Button>
            <Button type="button" variant="outline" onClick={onClose} data-testid="btn-cancel-edit-pr">{t("إلغاء", "Cancel")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
