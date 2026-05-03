import { useState } from "react";
import { useStore, useAuth } from "@/data/store";
import { Supplier } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, Plus, Mail } from "lucide-react";
import { SupplierForm } from "./SupplierForm";

export function SuppliersTable() {
  const { state, updateSupplier, addChangelog } = useStore();
  const { user } = useAuth();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const canEdit = user?.role === "Admin" || user?.role === "Procurement";

  const handleToggleActive = (supplier: Supplier) => {
    updateSupplier(supplier.id, { active: !supplier.active });
    addChangelog({
      who: user?.name || "Unknown",
      role: user?.role || "",
      color: "bg-orange-500",
      msg: `تم ${supplier.active ? 'إيقاف' : 'تفعيل'} المورد ${supplier.name}`,
      time: "الآن"
    });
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
            {state.suppliers.map((s) => (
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
                    <Button variant="ghost" size="sm" onClick={() => handleToggleActive(s)} className="text-xs">
                      {s.active ? "إيقاف" : "تفعيل"}
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {(isFormOpen || editingSupplier) && (
        <SupplierForm
          supplier={editingSupplier || undefined}
          onClose={() => { setIsFormOpen(false); setEditingSupplier(null); }}
        />
      )}
    </div>
  );
}
