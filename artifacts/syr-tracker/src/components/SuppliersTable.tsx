import { useState } from "react";
import { useStore, useAuth } from "@/data/store";
import { Supplier } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Edit, Plus, Mail, AlertTriangle } from "lucide-react";
import { SupplierForm } from "./SupplierForm";

function ConfirmDialog({
  open, supplier, onConfirm, onCancel,
}: {
  open: boolean; supplier: Supplier | null; onConfirm: () => void; onCancel: () => void;
}) {
  if (!open || !supplier) return null;
  return (
    <Dialog open onOpenChange={onCancel}>
      <DialogContent className="max-w-sm" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            {supplier.active ? "إيقاف المورد" : "تفعيل المورد"}
          </DialogTitle>
          <DialogDescription>
            {supplier.active
              ? `هل أنت متأكد من إيقاف المورد "${supplier.name}"؟ لن يظهر في قوائم الاختيار.`
              : `هل تريد تفعيل المورد "${supplier.name}" مجدداً؟`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 justify-end mt-2">
          <Button variant="outline" onClick={onCancel}>إلغاء</Button>
          <Button
            onClick={onConfirm}
            className={supplier.active ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"}
          >
            {supplier.active ? "إيقاف" : "تفعيل"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SuppliersTable() {
  const { state, updateSupplier, addChangelog } = useStore();
  const { user } = useAuth();
  const [isFormOpen, setIsFormOpen]           = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [confirmSupplier, setConfirmSupplier] = useState<Supplier | null>(null);

  const canEdit = user?.role === "Admin" || user?.role === "Procurement";

  const handleToggleActive = () => {
    if (!confirmSupplier) return;
    updateSupplier(confirmSupplier.id, { active: !confirmSupplier.active });
    addChangelog({
      who:   user?.name || "Unknown",
      role:  user?.role || "",
      color: "bg-orange-500",
      msg:   `تم ${confirmSupplier.active ? "إيقاف" : "تفعيل"} المورد ${confirmSupplier.name}`,
      time:  new Date().toISOString(),
    });
    setConfirmSupplier(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-slate-800">إدارة الموردين</h2>
        {canEdit && (
          <Button onClick={() => setIsFormOpen(true)} className="bg-orange-600 hover:bg-orange-700">
            <Plus className="h-4 w-4 ml-2" />
            إضافة مورد
          </Button>
        )}
      </div>

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <Table dir="rtl">
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="text-right font-bold text-slate-700">ID</TableHead>
              <TableHead className="text-right font-bold text-slate-700">الاسم</TableHead>
              <TableHead className="text-right font-bold text-slate-700">الفئة</TableHead>
              <TableHead className="text-right font-bold text-slate-700">الموقع</TableHead>
              <TableHead className="text-right font-bold text-slate-700">التواصل</TableHead>
              <TableHead className="text-right font-bold text-slate-700">الحالة</TableHead>
              {canEdit && <TableHead className="text-center font-bold text-slate-700">إجراء</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.suppliers.map(s => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-sm text-slate-500">{s.id}</TableCell>
                <TableCell className="font-medium text-slate-800">{s.name}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs font-medium text-orange-700 border-orange-200 bg-orange-50">
                    {s.category}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-slate-600">{s.location}</TableCell>
                <TableCell className="text-sm">
                  <div className="font-medium text-slate-700">{s.contact}</div>
                  <div className="text-slate-500 font-mono text-xs" dir="ltr">{s.phone}</div>
                  {s.email && (
                    <div className="flex items-center gap-1 text-xs text-blue-600 mt-0.5" dir="ltr">
                      <Mail className="h-3 w-3 shrink-0" />
                      <a href={`mailto:${s.email}`} className="hover:underline truncate max-w-[140px]">{s.email}</a>
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={s.active ? "default" : "secondary"}
                    className={s.active ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : ""}
                  >
                    {s.active ? "نشط" : "غير نشط"}
                  </Badge>
                </TableCell>
                {canEdit && (
                  <TableCell className="text-center space-x-2 space-x-reverse">
                    <Button variant="ghost" size="icon" onClick={() => setEditingSupplier(s)}>
                      <Edit className="h-4 w-4 text-slate-400 hover:text-blue-600" />
                    </Button>
                    <Button
                      variant="ghost" size="sm"
                      onClick={() => setConfirmSupplier(s)}
                      className={`text-xs ${s.active ? "text-red-500 hover:text-red-700" : "text-emerald-600 hover:text-emerald-700"}`}
                    >
                      {s.active ? "إيقاف" : "تفعيل"}
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={!!confirmSupplier}
        supplier={confirmSupplier}
        onConfirm={handleToggleActive}
        onCancel={() => setConfirmSupplier(null)}
      />

      {(isFormOpen || editingSupplier) && (
        <SupplierForm
          supplier={editingSupplier || undefined}
          onClose={() => { setIsFormOpen(false); setEditingSupplier(null); }}
        />
      )}
    </div>
  );
}
