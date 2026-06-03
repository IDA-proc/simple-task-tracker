import { useState, useRef } from "react";
import { useStore, useAuth } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { Location } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, Plus, Download, Upload, FileDown, CheckCircle, AlertTriangle } from "lucide-react";
import { LocationForm } from "./LocationForm";
import {
  exportLocationsTemplate,
  exportLocationsData,
  importLocations,
} from "@/utils/excelIO";

interface ImportResult {
  added: number;
  skipped: number;
  errors: string[];
}

export function LocationsTable() {
  const { state, addLocation, addChangelog } = useStore();
  const { user } = useAuth();
  const t = useT();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canEdit = user?.role === "Admin" || user?.role === "Programs";

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const { added, skipped, errors } = await importLocations(file, state.locations);
      for (const loc of added) {
        addLocation(loc);
      }
      if (added.length > 0) {
        addChangelog({
          who: user?.name || "Unknown",
          role: user?.role || "",
          color: "bg-blue-500",
          msg: `استيراد ${added.length} موقع من Excel`,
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
        <h2 className="text-2xl font-bold text-slate-800">{t("إدارة المواقع", "Locations Management")}</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportLocationsTemplate()}
            className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50"
            title={t("تحميل نموذج Excel فارغ لملء البيانات", "Download blank Excel template")}
          >
            <FileDown className="h-4 w-4" />
            {t("تحميل النموذج", "Download Template")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportLocationsData(state.locations)}
            className="gap-1.5 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
            title={t("تصدير البيانات الحالية إلى Excel", "Export current data to Excel")}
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
                className="gap-1.5 text-blue-700 border-blue-300 hover:bg-blue-50"
                title={t("استيراد مواقع من ملف Excel", "Import locations from Excel")}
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
              <Button onClick={() => setIsFormOpen(true)} className="bg-blue-600 hover:bg-blue-700 gap-1.5">
                <Plus className="h-4 w-4" />
                {t("إضافة موقع", "Add Location")}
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
            {importResult.added > 0 && <p>✓ {t("تمت إضافة", "Added")} <strong>{importResult.added}</strong> {t("موقع بنجاح", "location(s) successfully")}</p>}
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
              <TableHead className="font-bold text-slate-700">{t("المنطقة", "Area")}</TableHead>
              <TableHead className="font-bold text-slate-700">{t("النوع", "Type")}</TableHead>
              <TableHead className="font-bold text-slate-700">{t("المانح المرتبط", "Linked Donor")}</TableHead>
              <TableHead className="font-bold text-slate-700">{t("الحالة", "Status")}</TableHead>
              {canEdit && <TableHead className="text-center font-bold text-slate-700">{t("إجراء", "Action")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.locations.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="font-mono text-sm text-slate-500">{l.id}</TableCell>
                <TableCell className="font-medium text-slate-800">{l.name}</TableCell>
                <TableCell>{l.area} - {l.governorate}</TableCell>
                <TableCell>{l.type}</TableCell>
                <TableCell>{l.donor !== "none" ? l.donor : "-"}</TableCell>
                <TableCell>
                  <Badge variant={l.active ? "default" : "secondary"} className={l.active ? "bg-emerald-100 text-emerald-800" : ""}>
                    {l.active ? t("عامل", "Active") : t("مغلق", "Closed")}
                  </Badge>
                </TableCell>
                {canEdit && (
                  <TableCell className="text-center">
                    <Button variant="ghost" size="icon" onClick={() => setEditingLocation(l)}>
                      <Edit className="h-4 w-4 text-slate-400 hover:text-blue-600" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {(isFormOpen || editingLocation) && (
        <LocationForm
          location={editingLocation || undefined}
          onClose={() => { setIsFormOpen(false); setEditingLocation(null); }}
        />
      )}
    </div>
  );
}
