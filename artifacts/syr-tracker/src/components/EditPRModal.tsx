import { useState } from "react";
import { PR, Supplier } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface EditPRModalProps {
  pr: PR;
  userRole: string;
  onClose: () => void;
  onSubmit: (updates: Partial<PR>) => void;
  suppliers: Supplier[];
}

const PROC_STATUSES = [
  "Collecting Quotations",
  "CBA & PO Preparation",
  "Pending for Delivery",
  "Pending for Payment",
  "Received",
  "COMPLETED",
  "CANCELLED"
];

const FIN_STATUSES = [
  "تم تسليم الملف بانتظار دفع PTT",
  "تم التنفيذ وبحاجة لدفع كاش",
  "لم يتم التنفيذ بسبب عدم وجود كاش"
];

export function EditPRModal({ pr, userRole, onClose, onSubmit, suppliers }: EditPRModalProps) {
  const [formData, setFormData] = useState<Partial<PR>>({ ...pr });

  const handleChange = (field: keyof PR, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Auto-advance stage based on updates
    let newStage = formData.stage || pr.stage;
    
    if (userRole === "Procurement") {
      if (formData.procSt === "Collecting Quotations") newStage = Math.max(newStage, 2);
      if (formData.cbaPO) newStage = Math.max(newStage, 3);
    }
    
    if (userRole === "Logistics") {
      if (formData.actualDel) newStage = Math.max(newStage, 4);
    }
    
    if (userRole === "Finance") {
      if (formData.finFileDate) newStage = Math.max(newStage, 5);
      if (formData.payDate) newStage = 6;
    }

    onSubmit({ ...formData, stage: newStage });
  };

  // Determine what fields to show based on role
  const isPrograms = userRole === "Programs" || userRole === "Admin";
  const isProcurement = userRole === "Procurement" || userRole === "Admin";
  const isLogistics = userRole === "Logistics" || userRole === "Admin";
  const isFinance = userRole === "Finance" || userRole === "Admin";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center justify-between">
            <span>تحديث الطلب <span className="font-mono text-blue-600">{pr.id}</span></span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 pt-4">
          
          {/* Read-only summary for context */}
          <div className="bg-slate-50 p-4 rounded-md text-sm grid grid-cols-2 gap-2 mb-6">
            <div><span className="text-slate-500">المانح:</span> {pr.donor}</div>
            <div><span className="text-slate-500">البند:</span> {pr.code}</div>
            <div><span className="text-slate-500">الموقع:</span> {pr.center}</div>
            <div><span className="text-slate-500">مقدم الطلب:</span> {pr.requestor}</div>
            <div className="col-span-2"><span className="text-slate-500">الوصف:</span> {pr.desc}</div>
          </div>

          <div className="space-y-6">
            {isPrograms && pr.stage === 1 && (
              <div className="space-y-4 border border-blue-100 p-4 rounded-lg">
                <h3 className="font-bold text-blue-800">بيانات البرامج</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>تاريخ التسليم المطلوب</Label>
                    <Input type="date" value={formData.reqDelivery || ''} onChange={e => handleChange('reqDelivery', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>التكلفة التقديرية</Label>
                    <Input type="number" value={formData.estCost || ''} onChange={e => handleChange('estCost', Number(e.target.value))} />
                  </div>
                </div>
              </div>
            )}

            {isProcurement && (
              <div className="space-y-4 border border-orange-100 p-4 rounded-lg">
                <h3 className="font-bold text-orange-800">بيانات المشتريات</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>حالة المشتريات</Label>
                    <Select value={formData.procSt || ''} onValueChange={v => handleChange('procSt', v)}>
                      <SelectTrigger dir="rtl"><SelectValue placeholder="اختر الحالة" /></SelectTrigger>
                      <SelectContent dir="rtl">
                        {PROC_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>المورد</Label>
                    <Select value={formData.supplier || ''} onValueChange={v => handleChange('supplier', v)}>
                      <SelectTrigger dir="rtl"><SelectValue placeholder="اختر المورد" /></SelectTrigger>
                      <SelectContent dir="rtl">
                        {suppliers.map(s => <SelectItem key={s.name} value={s.name}>{s.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>التكلفة الفعلية (USD)</Label>
                    <Input type="number" value={formData.costUSD || ''} onChange={e => handleChange('costUSD', Number(e.target.value))} />
                  </div>
                  <div className="space-y-2">
                    <Label>المسؤول (Person)</Label>
                    <Input value={formData.person || ''} onChange={e => handleChange('person', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>تاريخ إنشاء CBA/PO</Label>
                    <Input type="date" value={formData.cbaPO ? new Date(formData.cbaPO).toISOString().split('T')[0] : ''} onChange={e => handleChange('cbaPO', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>تاريخ اعتماد CBA</Label>
                    <Input type="date" value={formData.cbaOK ? new Date(formData.cbaOK).toISOString().split('T')[0] : ''} onChange={e => handleChange('cbaOK', e.target.value)} />
                  </div>
                </div>
              </div>
            )}

            {isLogistics && (
              <div className="space-y-4 border border-emerald-100 p-4 rounded-lg">
                <h3 className="font-bold text-emerald-800">بيانات اللوجستيك</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>تاريخ التسليم المتفق عليه</Label>
                    <Input type="date" value={formData.agreedDel ? new Date(formData.agreedDel).toISOString().split('T')[0] : ''} onChange={e => handleChange('agreedDel', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>تاريخ الاستلام الفعلي</Label>
                    <Input type="date" value={formData.actualDel ? new Date(formData.actualDel).toISOString().split('T')[0] : ''} onChange={e => handleChange('actualDel', e.target.value)} />
                  </div>
                </div>
              </div>
            )}

            {isFinance && (
              <div className="space-y-4 border border-purple-100 p-4 rounded-lg">
                <h3 className="font-bold text-purple-800">بيانات المالية</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2 col-span-2">
                    <Label>الحالة المالية</Label>
                    <Select value={formData.finSt || ''} onValueChange={v => handleChange('finSt', v)}>
                      <SelectTrigger dir="rtl"><SelectValue placeholder="اختر الحالة" /></SelectTrigger>
                      <SelectContent dir="rtl">
                        {FIN_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>تاريخ تسليم الملف للمالية</Label>
                    <Input type="date" value={formData.finFileDate ? new Date(formData.finFileDate).toISOString().split('T')[0] : ''} onChange={e => handleChange('finFileDate', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>تاريخ الدفع (Pay Date)</Label>
                    <Input type="date" value={formData.payDate ? new Date(formData.payDate).toISOString().split('T')[0] : ''} onChange={e => handleChange('payDate', e.target.value)} />
                    <p className="text-xs text-slate-500 mt-1">تحديد هذا التاريخ يغلق الطلب (مرحلة 6) ويخصم من الميزانية</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button type="submit">حفظ التغييرات</Button>
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}