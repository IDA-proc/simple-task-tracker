import { useState, useRef } from "react";
import { useStore, useAuth } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { Supplier } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Edit, Plus, Mail, AlertTriangle, Download, Upload, FileDown, CheckCircle } from "lucide-react";
import { SupplierForm } from "./SupplierForm";
import {
  exportSuppliersTemplate,
  exportSuppliersData,
  importSuppliers,
} from "@/utils/excelIO";

interface ImportResult {
  added: number;
  skipped: number;
  errors: string[];
}

function ConfirmDialog({
  open, supplier, onConfirm, onCancel,
}: {
  open: boolean; supplier: Supplier | null; onConfirm: () => void; onCancel: () => void;
}) {
  const t = useT();
  if (!open || !supplier) return null;
  return (
    <Dialog open onOpenChange={onCancel}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            {supplier.active ? t("إيقاف المورد", "Deactivate Supplier") : t("تفعيل المورد", "Activate Supplier")}
          </DialogTitle>
          <DialogDescription>
            {supplier.active
              ? t(`هل أنت متأكد من إيقاف المورد "${supplier.name}"؟ لن يظهر في قوائم الاختيار.`, `Are you sure you want to deactivate "${supplier.name}"? They won't appear in selection lists.`)
              : t(`هل تريد تفعيل المورد "${supplier.name}" مجدداً؟`, `Do you want to reactivate "${supplier.name}"?`)}
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 justify-end mt-2">
          <Button variant="outline" onClick={onCancel}>{t("إلغاء", "Cancel")}</Button>
          <Button
            onClick={onConfirm}
            className={supplier.active ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"}
          >
            {supplier.active ? t("إيقاف", "Deactivate") : t("تفعيل", "Activate")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SuppliersTable() {
  const { state, updateSupplier, addSupplier, addChangelog } = useStore();
  const { user } = useAuth();
  const t = useT();
  const [isFormOpen, setIsFormOpen]           = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [confirmSupplier, setConfirmSupplier] = useState<Supplier | null>(null);
  const [importing, setImporting]             = useState(false);
  const [importResult, setImportResult]       = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const { added, skipped, errors } = await importSuppliers(file, state.suppliers);
      for (const sup of added) {
        addSupplier(sup);
      }
      if (added.length > 0) {
        addChangelog({
          who: user?.name || "Unknown",
          role: user?.role || "",
          color: "bg-orange-500",
          msg: `استيراد ${added.length} مورد من Excel`,
          time: new Date().toISOString(),
        });
      }
      setImportResult({ added: added.length, skipped, errors });
    } catch (err) {
      setImportResult({ added: 0, skipped: 0, errors: [String(err)] });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-2">
        <h2 className="text-2xl font-bold text-slate-800">{t("إدارة الموردين", "Suppliers Management")}</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportSuppliersTemplate()}
            className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50"
            title={t("تحميل نموذج Excel فارغ لملء البيانات", "Download blank Excel template")}
          >
            <FileDown className="h-4 w-4" />
            {t("تحميل النموذج", "Download Template")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportSuppliersData(state.suppliers)}
            className="gap-1.5 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
            title={t("تصدير الموردين الحاليين إلى Excel", "Export suppliers to Excel")}
          >
            <Download className="h-4 w-4" />
            {t("تصدير Excel", "Export Excel")}
          </Button>
          {canEdit && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="gap-1.5 text-orange-700 border-orange-300 hover:bg-orange-50"
                title={t("استيراد موردين من ملف Excel", "Import suppliers from Excel")}
              >
                <Upload className="h-4 w-4" />
                {importing ? t("جارٍ الاستيراد...", "Importing...") : t("استيراد Excel", "Import Excel")}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleImport}
              />
              <Button onClick={() => setIsFormOpen(true)} className="bg-orange-600 hover:bg-orange-700 gap-1.5">
                <Plus className="h-4 w-4" />
                {t("إضافة مورد", "Add Supplier")}
              </Button>
            </>
          )}
        </div>
      </div>

      {importResult && (
        <div className={`rounded-lg border px-4 py-3 text-sm flex items-start gap-3 ${
          importResult.errors.length > 0 && importResult.added === 0
            ? "bg-red-50 border-red-200 text-red-800"
            : "bg-emerald-50 border-emerald-200 text-emerald-800"
        }`}>
          {importResult.added > 0
            ? <CheckCircle className="h-4 w-4 shrink-0 mt-0.5" />
            : <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          }
          <div>
            {importResult.added > 0 && <p>✓ {t("تمت إضافة", "Added")} <strong>{importResult.added}</strong> {t("مورد بنجاح", "supplier(s) successfully")}</p>}
            {importResult.skipped > 0 && <p>⟳ {t("تم تخطي", "Skipped")} <strong>{importResult.skipped}</strong> ({t("موجود مسبقاً", "already exists")})</p>}
            {importResult.errors.map((e, i) => <p key={i} className="text-red-700">✗ {e}</p>)}
          </div>
          <button onClick={() => setImportResult(null)} className="mr-auto text-slate-400 hover:text-slate-600 shrink-0">✕</button>
        </div>
      )}

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="font-bold text-slate-700">ID</TableHead>
              <TableHead className="font-bold text-slate-700">{t("الاسم", "Name")}</TableHead>
              <TableHead className="font-bold text-slate-700">{t("الفئة", "Category")}</TableHead>
              <TableHead className="font-bold text-slate-700">{t("الموقع", "Location")}</TableHead>
              <TableHead className="font-bold text-slate-700">{t("التواصل", "Contact")}</TableHead>
              <TableHead className="font-bold text-slate-700">{t("الحالة", "Status")}</TableHead>
              {canEdit && <TableHead className="text-center font-bold text-slate-700">{t("إجراء", "Action")}</TableHead>}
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
                    {s.active ? t("نشط", "Active") : t("غير نشط", "Inactive")}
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
                      {s.active ? t("إيقاف", "Deactivate") : t("تفعيل", "Activate")}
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
