import { useState } from "react";
import { useStore, useAuth } from "@/data/store";
import { Supplier } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface SupplierFormProps {
  supplier?: Supplier;
  onClose: () => void;
}

export function SupplierForm({ supplier, onClose }: SupplierFormProps) {
  const { state, addSupplier, updateSupplier, addChangelog } = useStore();
  const { user } = useAuth();
  
  const [formData, setFormData] = useState<Partial<Supplier>>(
    supplier || {
      name: "", category: "", location: "", contact: "", phone: "", notes: "", active: true
    }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (supplier) {
      updateSupplier(supplier.id, formData);
      addChangelog({
        who: user?.name || "Unknown",
        role: user?.role || "",
        color: "bg-orange-500",
        msg: `تم تعديل بيانات المورد ${formData.name}`,
        time: "الآن"
      });
    } else {
      const id = `S${String(state.suppliers.length + 1).padStart(3, '0')}`;
      addSupplier({ ...formData, id } as Supplier);
      addChangelog({
        who: user?.name || "Unknown",
        role: user?.role || "",
        color: "bg-orange-500",
        msg: `تم إضافة مورد جديد ${formData.name}`,
        time: "الآن"
      });
    }
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>{supplier ? 'تعديل مورد' : 'إضافة مورد جديد'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>الاسم</Label>
            <Input required value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>الفئة</Label>
              <Input required value={formData.category || ''} onChange={e => setFormData({...formData, category: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>الموقع / المنطقة</Label>
              <Input required value={formData.location || ''} onChange={e => setFormData({...formData, location: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>جهة الاتصال</Label>
              <Input required value={formData.contact || ''} onChange={e => setFormData({...formData, contact: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>رقم الهاتف</Label>
              <Input required value={formData.phone || ''} onChange={e => setFormData({...formData, phone: e.target.value})} dir="ltr" className="text-right" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>ملاحظات</Label>
            <Textarea value={formData.notes || ''} onChange={e => setFormData({...formData, notes: e.target.value})} />
          </div>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button type="submit">{supplier ? 'حفظ التعديلات' : 'إضافة المورد'}</Button>
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}