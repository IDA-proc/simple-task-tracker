import { useState } from "react";
import { useStore, useAuth } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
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
  const t = useT();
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{supplier ? t('تعديل مورد', 'Edit Supplier') : t('إضافة مورد جديد', 'Add New Supplier')}</DialogTitle>
          <DialogDescription>{supplier ? t('تعديل بيانات المورد', 'Update supplier details') : t('إدخال بيانات المورد الجديد', 'Enter new supplier details')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">

          <div className="space-y-1">
            <Label>{t("اسم الشركة / المورد", "Company / Supplier Name")} <span className="text-red-500">*</span></Label>
            <Input
              required
              value={formData.name || ''}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              placeholder={t("مثال: شركة النور للتوريدات", "e.g. Al-Nour Trading Co.")}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>{t("الفئة", "Category")} <span className="text-red-500">*</span></Label>
              <Select
                required
                value={formData.category || ""}
                onValueChange={val => setFormData({ ...formData, category: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t("اختر الفئة", "Select category")} />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("الموقع / المنطقة", "Location / Area")} <span className="text-red-500">*</span></Label>
              <Input
                required
                value={formData.location || ''}
                onChange={e => setFormData({ ...formData, location: e.target.value })}
                placeholder={t("مثال: دمشق", "e.g. Damascus")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>{t("جهة الاتصال", "Contact Person")} <span className="text-red-500">*</span></Label>
              <Input
                required
                value={formData.contact || ''}
                onChange={e => setFormData({ ...formData, contact: e.target.value })}
                placeholder={t("اسم المسؤول", "Contact name")}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("رقم الهاتف", "Phone Number")} <span className="text-red-500">*</span></Label>
              <Input
                required
                value={formData.phone || ''}
                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                dir="ltr"
                placeholder="+963 ..."
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>
              {t("البريد الإلكتروني", "Email")}
              <span className="text-xs text-slate-400 font-normal mr-1">({t("اختياري", "optional")})</span>
            </Label>
            <Input
              type="email"
              value={formData.email || ''}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
              dir="ltr"
              placeholder="info@company.com"
            />
          </div>

          <div className="space-y-1">
            <Label>{t("ملاحظات", "Notes")}</Label>
            <Textarea
              value={formData.notes || ''}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              placeholder={t("أي ملاحظات إضافية...", "Any additional notes...")}
              rows={2}
            />
          </div>

          <DialogFooter className="gap-2 sm:justify-start pt-1">
            <Button
              type="submit"
              disabled={!formData.name || !formData.category || !formData.location || !formData.contact || !formData.phone}
            >
              {supplier ? t('حفظ التعديلات', 'Save Changes') : t('إضافة المورد', 'Add Supplier')}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>{t("إلغاء", "Cancel")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
