import { useState } from "react";
import { useStore, useAuth } from "@/data/store";
import { Supplier, loadSupplierCategories } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface SupplierFormProps {
  supplier?: Supplier;
  onClose: () => void;
}

export function SupplierForm({ supplier, onClose }: SupplierFormProps) {
  const { state, addSupplier, updateSupplier, addChangelog } = useStore();
  const { user } = useAuth();
  const categories = loadSupplierCategories();

  const [formData, setFormData] = useState<Partial<Supplier>>(
    supplier || {
      name: "", category: "", location: "", contact: "", phone: "", email: "", notes: "", active: true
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
      <DialogContent dir="rtl" className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{supplier ? 'تعديل مورد' : 'إضافة مورد جديد'}</DialogTitle>
          <DialogDescription>{supplier ? 'تعديل بيانات المورد' : 'إدخال بيانات المورد الجديد'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">

          {/* Name */}
          <div className="space-y-1">
            <Label>اسم الشركة / المورد <span className="text-red-500">*</span></Label>
            <Input
              required
              value={formData.name || ''}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              placeholder="مثال: شركة النور للتوريدات"
            />
          </div>

          {/* Category (dropdown) + Location */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>الفئة <span className="text-red-500">*</span></Label>
              <Select
                required
                value={formData.category || ""}
                onValueChange={val => setFormData({ ...formData, category: val })}
              >
                <SelectTrigger className="text-right">
                  <SelectValue placeholder="اختر الفئة" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>الموقع / المنطقة <span className="text-red-500">*</span></Label>
              <Input
                required
                value={formData.location || ''}
                onChange={e => setFormData({ ...formData, location: e.target.value })}
                placeholder="مثال: دمشق"
              />
            </div>
          </div>

          {/* Contact + Phone */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>جهة الاتصال <span className="text-red-500">*</span></Label>
              <Input
                required
                value={formData.contact || ''}
                onChange={e => setFormData({ ...formData, contact: e.target.value })}
                placeholder="اسم المسؤول"
              />
            </div>
            <div className="space-y-1">
              <Label>رقم الهاتف <span className="text-red-500">*</span></Label>
              <Input
                required
                value={formData.phone || ''}
                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                dir="ltr"
                placeholder="+963 ..."
              />
            </div>
          </div>

          {/* Email (optional) */}
          <div className="space-y-1">
            <Label>
              البريد الإلكتروني
              <span className="text-xs text-slate-400 font-normal mr-1">(اختياري)</span>
            </Label>
            <Input
              type="email"
              value={formData.email || ''}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
              dir="ltr"
              placeholder="info@company.com"
            />
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <Label>ملاحظات</Label>
            <Textarea
              value={formData.notes || ''}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              placeholder="أي ملاحظات إضافية..."
              rows={2}
            />
          </div>

          <DialogFooter className="gap-2 sm:justify-start pt-1">
            <Button
              type="submit"
              disabled={!formData.name || !formData.category || !formData.location || !formData.contact || !formData.phone}
            >
              {supplier ? 'حفظ التعديلات' : 'إضافة المورد'}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
