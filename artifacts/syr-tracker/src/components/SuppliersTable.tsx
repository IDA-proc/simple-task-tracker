import { useState } from "react";
import { useStore, useAuth } from "@/data/store";
import { Supplier } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, Plus } from "lucide-react";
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
              <TableHead className="text-right font-bold text-slate-700">جهة الاتصال / الهاتف</TableHead>
              <TableHead className="text-right font-bold text-slate-700">الحالة</TableHead>
              {canEdit && <TableHead className="text-center font-bold text-slate-700">إجراء</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.suppliers.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-sm text-slate-500">{s.id}</TableCell>
                <TableCell className="font-medium text-slate-800">{s.name}</TableCell>
                <TableCell>{s.category}</TableCell>
                <TableCell>{s.location}</TableCell>
                <TableCell className="font-mono text-sm" dir="ltr">
                  <div className="text-right">{s.contact}</div>
                  <div className="text-slate-500">{s.phone}</div>
                </TableCell>
                <TableCell>
                  <Badge variant={s.active ? "default" : "secondary"} className={s.active ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : ""}>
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