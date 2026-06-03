import { useState, useRef } from "react";
import { useStore, useAuth } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { DONORS } from "@/data/initialData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarDays, Pencil, Trash2, Plus, Check, X, FileDown, Download, Upload, CheckCircle, AlertTriangle, BarChart3 } from "lucide-react";
import { exportBudgetTemplate, exportBudgetData, importBudget, exportManagementReport } from "@/utils/excelIO";

interface ImportResult { added: number; skipped: number; errors: string[]; unknownDonors: string[]; }

function pct(part: number, total: number): number {
  if (total === 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

function healthColor(usedPct: number): { badge: string; dot: string } {
  if (usedPct >= 100) return { badge: "bg-red-100 text-red-800",      dot: "bg-red-500" };
  if (usedPct >= 85)  return { badge: "bg-orange-100 text-orange-800", dot: "bg-orange-500" };
  if (usedPct >= 60)  return { badge: "bg-amber-100 text-amber-800",   dot: "bg-amber-500" };
  return               { badge: "bg-emerald-100 text-emerald-800",     dot: "bg-emerald-500" };
}

interface EditingLine {
  donor: string;
  code: string;
  field: "total" | "spent" | "desc";
  value: string;
}

interface NewLineForm {
  donor: string;
  code: string;
  desc: string;
  total: string;
  spent: string;
}

export function BudgetView() {
  const { state, updateBudgetLine, addBudgetLine, deleteBudgetLine } = useStore();
  const { hasPerm, user } = useAuth();
  const t = useT();
  const { budgetLines, prs } = state;

  const canEdit = hasPerm("budget", "edit");

  const [editing, setEditing] = useState<EditingLine | null>(null);
  const [addingLine, setAddingLine] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ donor: string; code: string } | null>(null);
  const [newLine, setNewLine] = useState<NewLineForm>({ donor: DONORS[0].name, code: "", desc: "", total: "", spent: "0" });
  const [newLineError, setNewLineError] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const donorNames = DONORS.map(d => d.name);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const { added, skipped, errors, unknownDonors } = await importBudget(file, budgetLines, donorNames);
      for (const line of added) addBudgetLine(line);
      setImportResult({ added: added.length, skipped, errors, unknownDonors });
    } catch (err) {
      setImportResult({ added: 0, skipped: 0, errors: [String(err)], unknownDonors: [] });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const startEdit = (donor: string, code: string, field: EditingLine["field"], current: string | number) => {
    setEditing({ donor, code, field, value: String(current) });
  };

  const commitEdit = () => {
    if (!editing) return;
    const { donor, code, field, value } = editing;
    if (field === "total" || field === "spent") {
      const num = parseFloat(value);
      if (isNaN(num) || num < 0) { setEditing(null); return; }
      updateBudgetLine(donor, code, { [field]: num });
    } else {
      if (value.trim()) updateBudgetLine(donor, code, { desc: value.trim() });
    }
    setEditing(null);
  };

  const cancelEdit = () => setEditing(null);

  const handleAddLine = () => {
    setNewLineError("");
    if (!newLine.code.trim() || !newLine.desc.trim()) { setNewLineError(t("يرجى ملء الكود والوصف", "Please fill in the code and description")); return; }
    const total = parseFloat(newLine.total);
    if (isNaN(total) || total <= 0) { setNewLineError(t("أدخل قيمة إجمالية صحيحة", "Enter a valid total value")); return; }
    const dup = budgetLines.find(b => b.donor === newLine.donor && b.code === newLine.code.trim());
    if (dup) { setNewLineError(t("هذا الكود موجود مسبقاً لنفس المانح", "This code already exists for the same donor")); return; }
    addBudgetLine({
      donor: newLine.donor,
      code: newLine.code.trim(),
      desc: newLine.desc.trim(),
      total,
      spent: parseFloat(newLine.spent) || 0,
    });
    setAddingLine(false);
    setNewLine({ donor: DONORS[0].name, code: "", desc: "", total: "", spent: "0" });
  };

  const EditableNum = ({ donor, code, field, value }: { donor: string; code: string; field: "total" | "spent"; value: number }) => {
    const isMe = editing?.donor === donor && editing.code === code && editing.field === field;
    if (!canEdit) return <strong className="text-slate-700">${value.toLocaleString()}</strong>;
    if (isMe) {
      return (
        <span className="inline-flex items-center gap-1">
          <Input
            autoFocus
            type="number"
            min={0}
            value={editing.value}
            onChange={e => setEditing({ ...editing, value: e.target.value })}
            onKeyDown={e => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") cancelEdit(); }}
            className="h-6 w-24 text-xs px-1 font-mono text-right"
          />
          <button onClick={commitEdit} className="text-emerald-600 hover:text-emerald-700"><Check className="h-3.5 w-3.5" /></button>
          <button onClick={cancelEdit} className="text-slate-400 hover:text-slate-600"><X className="h-3.5 w-3.5" /></button>
        </span>
      );
    }
    return (
      <button
        onClick={() => startEdit(donor, code, field, value)}
        className="font-bold text-slate-700 hover:text-blue-700 hover:underline underline-offset-2 transition-colors cursor-pointer group inline-flex items-center gap-0.5"
        title={t("انقر للتعديل", "Click to edit")}
      >
        ${value.toLocaleString()}
        <Pencil className="h-2.5 w-2.5 text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity" />
      </button>
    );
  };

  const EditableDesc = ({ donor, code, value }: { donor: string; code: string; value: string }) => {
    const isMe = editing?.donor === donor && editing.code === code && editing.field === "desc";
    if (!canEdit) return <p className="text-sm text-slate-600 leading-snug">{value}</p>;
    if (isMe) {
      return (
        <span className="flex items-center gap-1 w-full">
          <Input
            autoFocus
            value={editing.value}
            onChange={e => setEditing({ ...editing, value: e.target.value })}
            onKeyDown={e => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") cancelEdit(); }}
            className="h-7 text-sm text-right flex-1"
          />
          <button onClick={commitEdit} className="text-emerald-600 hover:text-emerald-700 shrink-0"><Check className="h-3.5 w-3.5" /></button>
          <button onClick={cancelEdit} className="text-slate-400 hover:text-slate-600 shrink-0"><X className="h-3.5 w-3.5" /></button>
        </span>
      );
    }
    return (
      <button
        onClick={() => startEdit(donor, code, "desc", value)}
        className="text-sm text-slate-600 leading-snug hover:text-blue-700 text-right w-full transition-colors group inline-flex items-center gap-1"
        title={t("انقر للتعديل", "Click to edit")}
      >
        {value}
        <Pencil className="h-2.5 w-2.5 text-blue-400 opacity-0 group-hover:opacity-100 shrink-0" />
      </button>
    );
  };

  const donorTotals = DONORS.map(donor => {
    const lines = budgetLines.filter(b => b.donor === donor.name);
    const total = lines.reduce((s, l) => s + l.total, 0);
    const baseSpent = lines.reduce((s, l) => s + l.spent, 0);
    const prSpent = prs.filter(pr => pr.donor === donor.name && pr.stage === 6).reduce((s, pr) => s + (pr.costUSD || 0), 0);
    const committed = prs.filter(pr => pr.donor === donor.name && pr.stage < 6).reduce((s, pr) => s + (pr.costUSD || pr.estCost), 0);
    const totalSpent = baseSpent + prSpent;
    const available = total - totalSpent - committed;
    const usedPct = pct(totalSpent + committed, total);
    return { ...donor, total, totalSpent, committed, available, usedPct };
  }).filter(d => budgetLines.some(b => b.donor === d.name));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">{t("الميزانية", "Budget")}</h2>
          {canEdit && <p className="text-xs text-slate-400 mt-0.5">{t("انقر على أي قيمة أو وصف لتعديله مباشرة", "Click any value or description to edit it directly")}</p>}
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Button
            variant="outline" size="sm"
            onClick={() => void exportManagementReport(budgetLines, prs, DONORS)}
            className="gap-1.5 text-indigo-700 border-indigo-300 hover:bg-indigo-50"
            title={t("تصدير تقرير تنفيذي شامل — ملخص + تفاصيل البنود + التجاوزات", "Export comprehensive executive report")}
          >
            <BarChart3 className="h-4 w-4" />
            {t("تقرير الإدارة", "Management Report")}
          </Button>
          <Button
            variant="outline" size="sm"
            onClick={() => void exportBudgetTemplate(DONORS, budgetLines)}
            className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50"
            title={t("تحميل نموذج Excel فارغ", "Download blank Excel template")}
          >
            <FileDown className="h-4 w-4" />
            {t("تحميل النموذج", "Download Template")}
          </Button>
          <Button
            variant="outline" size="sm"
            onClick={() => exportBudgetData(budgetLines, DONORS)}
            className="gap-1.5 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
            title={t("تصدير بنود الميزانية الحالية إلى Excel", "Export current budget lines to Excel")}
          >
            <Download className="h-4 w-4" />
            {t("تصدير Excel", "Export Excel")}
          </Button>
          {canEdit && (
            <>
              <Button
                variant="outline" size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="gap-1.5 text-purple-700 border-purple-300 hover:bg-purple-50"
                title={t("استيراد بنود الميزانية من ملف Excel", "Import budget lines from Excel")}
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
              <Button onClick={() => setAddingLine(true)} className="bg-slate-900 hover:bg-slate-800 gap-2 text-sm">
                <Plus className="h-4 w-4" />
                {t("إضافة بند", "Add Line")}
              </Button>
            </>
          )}
        </div>
      </div>

      {importResult && (
        <div className={`rounded-lg border px-4 py-3 text-sm space-y-1.5 ${
          importResult.unknownDonors.length > 0
            ? "bg-amber-50 border-amber-300 text-amber-900"
            : importResult.errors.length > 0 && importResult.added === 0
            ? "bg-red-50 border-red-200 text-red-800"
            : "bg-emerald-50 border-emerald-200 text-emerald-800"
        }`}>
          <div className="flex items-start gap-3">
            {importResult.added > 0
              ? <CheckCircle className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              : <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            }
            <div className="flex-1 space-y-1">
              {importResult.added > 0 && (
                <p className="text-emerald-800">✓ {t("تمت إضافة", "Added")} <strong>{importResult.added}</strong> {t("بند ميزانية بنجاح", "budget line(s) successfully")}</p>
              )}
              {importResult.skipped > 0 && (
                <p className="text-slate-600">⟳ {t("تم تخطي", "Skipped")} <strong>{importResult.skipped}</strong> ({t("موجود مسبقاً", "already exists")})</p>
              )}
              {importResult.unknownDonors.length > 0 && (
                <div className="bg-amber-100 border border-amber-300 rounded-md p-2.5 mt-1">
                  <p className="font-bold text-amber-900 mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {t("أسماء ماندين غير معروفة — تم رفض بنودها:", "Unknown donor names — their lines were rejected:")}
                  </p>
                  {importResult.unknownDonors.map((d, i) => (
                    <p key={i} className="font-mono text-amber-800 text-xs">«{d}»</p>
                  ))}
                  <p className="text-xs text-amber-700 mt-1.5">
                    {t("الأسماء الصحيحة:", "Valid names:")} <span className="font-mono font-bold">{donorNames.join(" | ")}</span>
                  </p>
                </div>
              )}
              {importResult.errors.filter(e => !importResult.unknownDonors.some(d => e.includes(d))).map((e, i) => (
                <p key={i} className="text-red-700 text-xs">✗ {e}</p>
              ))}
            </div>
            <button onClick={() => setImportResult(null)} className="text-slate-400 hover:text-slate-600 shrink-0">✕</button>
          </div>
        </div>
      )}

      {/* Donor summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {donorTotals.map(d => {
          const { badge } = healthColor(d.usedPct);
          return (
            <Card key={d.name} className="shadow-sm">
              <CardContent className="p-4">
                <p className="font-mono font-bold text-slate-800 text-sm mb-1">{d.name}</p>
                <p className="text-2xl font-bold text-slate-700 font-mono">${d.total.toLocaleString()}</p>
                <div className={`mt-2 text-xs font-bold px-2 py-0.5 rounded-full inline-block ${badge}`}>
                  {d.usedPct}% {t("مستخدم", "used")}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Per-donor breakdown */}
      {DONORS.map(donorInfo => {
        const donorLines = budgetLines.filter(b => b.donor === donorInfo.name);
        if (donorLines.length === 0) return null;

        const donorTotal = donorLines.reduce((s, l) => s + l.total, 0);
        const baseSpent  = donorLines.reduce((s, l) => s + l.spent, 0);
        const prSpent    = prs.filter(pr => pr.donor === donorInfo.name && pr.stage === 6).reduce((s, pr) => s + (pr.costUSD || 0), 0);
        const committed  = prs.filter(pr => pr.donor === donorInfo.name && pr.stage < 6).reduce((s, pr) => s + (pr.costUSD || pr.estCost), 0);
        const totalSpent = baseSpent + prSpent;
        const available  = donorTotal - totalSpent - committed;
        const usedPct    = pct(totalSpent + committed, donorTotal);
        const { badge, dot } = healthColor(usedPct);

        return (
          <Card key={donorInfo.name} className="shadow-sm border-slate-200 overflow-hidden">
            <CardHeader className="bg-slate-50 border-b border-slate-100 py-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <CardTitle className="text-lg font-bold text-slate-800 font-mono">{donorInfo.name}</CardTitle>
                  {(donorInfo.start || donorInfo.end) && (
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" />
                      {donorInfo.start || "—"} → {donorInfo.end || "—"}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 text-sm font-mono">
                  <div className="text-right space-y-0.5">
                    <p className="text-slate-400 text-xs">{t("الإجمالي", "Total")}</p>
                    <p className="font-bold text-slate-800">${donorTotal.toLocaleString()}</p>
                  </div>
                  <div className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${badge}`}>
                    <span className={`w-2 h-2 rounded-full ${dot}`} />
                    {usedPct}% {t("مستخدم", "used")}
                  </div>
                </div>
              </div>
              <div className="mt-3 h-2.5 bg-slate-200 rounded-full flex overflow-hidden">
                <div className="bg-red-500  transition-all duration-700 rounded-r-full" style={{ width: `${pct(totalSpent, donorTotal)}%` }} />
                <div className="bg-amber-400 transition-all duration-700" style={{ width: `${pct(committed, donorTotal)}%` }} />
                <div className="bg-emerald-400 flex-1 rounded-l-full" />
              </div>
              <div className="flex justify-between text-xs text-slate-500 font-mono mt-1.5">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> {t("مصروف", "Spent")}: ${totalSpent.toLocaleString()}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> {t("التزامات", "Committed")}: ${committed.toLocaleString()}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> {t("متاح", "Available")}: ${available.toLocaleString()}</span>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="divide-y divide-slate-50">
                {donorLines.map(line => {
                  const dSpent   = prs.filter(pr => pr.donor === line.donor && pr.code === line.code && pr.stage === 6).reduce((s, pr) => s + (pr.costUSD || 0), 0);
                  const comm     = prs.filter(pr => pr.donor === line.donor && pr.code === line.code && pr.stage < 6).reduce((s, pr) => s + (pr.costUSD || pr.estCost), 0);
                  const lSpent   = line.spent + dSpent;
                  const lAvail   = line.total - lSpent - comm;
                  const lUsedPct = pct(lSpent + comm, line.total);
                  const lh       = healthColor(lUsedPct);

                  return (
                    <div key={line.code} className="px-5 py-4 hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="font-mono font-bold text-slate-700 text-sm bg-slate-100 px-2 py-0.5 rounded">{line.code}</span>
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${lh.badge}`}>{lUsedPct}%</span>
                          </div>
                          <EditableDesc donor={line.donor} code={line.code} value={line.desc} />
                        </div>

                        <div className="text-right font-mono text-xs space-y-1 shrink-0">
                          <div className="text-slate-400 flex items-center justify-end gap-1">
                            {t("الإجمالي", "Total")}:&nbsp;
                            <EditableNum donor={line.donor} code={line.code} field="total" value={line.total} />
                          </div>
                          <div className="text-slate-400 flex items-center justify-end gap-1" title={t("مبالغ مصروفة خارج نظام الطلبات (مدفوعات مسبقة أو مباشرة)", "Amounts spent outside the requests system (advance or direct payments)")}>
                            {t("مسبق/خارجي", "Advance/External")}:&nbsp;
                            <EditableNum donor={line.donor} code={line.code} field="spent" value={line.spent} />
                          </div>
                          {dSpent > 0 && <div className="text-red-500">{t("طلبات مكتملة", "Completed requests")}: ${dSpent.toLocaleString()}</div>}
                          {comm > 0   && <div className="text-amber-600">{t("التزامات", "Committed")}: ${comm.toLocaleString()}</div>}
                          <div className={`font-bold ${lAvail < 0 ? "text-red-700" : "text-emerald-700"}`}>
                            {t("متاح", "Available")}: ${lAvail.toLocaleString()}
                          </div>
                        </div>

                        {canEdit && (
                          <button
                            onClick={() => setConfirmDelete({ donor: line.donor, code: line.code })}
                            className="text-slate-300 hover:text-red-500 transition-colors mt-0.5 shrink-0"
                            title={t("حذف هذا البند", "Delete this line")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="h-2 w-full bg-slate-100 rounded-full flex overflow-hidden shadow-inner">
                        <div className="bg-red-500  transition-all duration-500" style={{ width: `${pct(lSpent, line.total)}%` }} />
                        <div className="bg-amber-400 transition-all duration-500" style={{ width: `${pct(comm, line.total)}%` }} />
                        <div className="bg-emerald-400 flex-1" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Legend */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-5 py-3 flex flex-wrap gap-5 text-xs text-slate-600">
        <span className="font-semibold text-slate-500 w-full">{t("دليل الألوان:", "Color guide:")}</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-red-500 inline-block shrink-0" /> <strong>{t("مصروف:", "Spent:")}</strong> {t("مبالغ مسبقة/خارجية + طلبات مكتملة ومدفوعة (المرحلة 6)", "Advance/external amounts + completed & paid requests (stage 6)")}</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-amber-400 inline-block shrink-0" /> <strong>{t("التزامات:", "Committed:")}</strong> {t("طلبات نشطة لم تُدفع بعد (المراحل 1–5)", "Active requests not yet paid (stages 1–5)")}</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-emerald-400 inline-block shrink-0" /> <strong>{t("متاح:", "Available:")}</strong> {t("الرصيد المتبقي = الإجمالي − المصروف − الالتزامات", "Remaining balance = Total − Spent − Committed")}</span>
        <span className="flex items-center gap-1.5 text-slate-400"><strong>{t("مسبق/خارجي:", "Advance/External:")}</strong> {t("مدفوعات تمت خارج نظام الطلبات (ادخلها يدوياً)", "Payments made outside the requests system (enter manually)")}</span>
      </div>

      {/* Add budget line dialog */}
      {addingLine && (
        <Dialog open onOpenChange={() => setAddingLine(false)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t("إضافة بند ميزانية جديد", "Add New Budget Line")}</DialogTitle>
              <DialogDescription>{t("أضف بند ميزانية جديد لأحد المانحين", "Add a new budget line for a donor")}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1">
                <Label>{t("المانح", "Donor")}</Label>
                <Select value={newLine.donor} onValueChange={v => setNewLine(p => ({ ...p, donor: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DONORS.map(d => <SelectItem key={d.name} value={d.name}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>{t("كود البند", "Line Code")}</Label>
                <Input
                  value={newLine.code}
                  onChange={e => setNewLine(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                  placeholder={t("مثال: PHC-01", "e.g. PHC-01")}
                  dir="ltr"
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>{t("وصف البند", "Line Description")}</Label>
                <Input
                  value={newLine.desc}
                  onChange={e => setNewLine(p => ({ ...p, desc: e.target.value }))}
                  placeholder={t("وصف مختصر للبند", "Brief description of the line")}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{t("الإجمالي ($)", "Total ($)")}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={newLine.total}
                    onChange={e => setNewLine(p => ({ ...p, total: e.target.value }))}
                    placeholder="0"
                    className="font-mono"
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("مصروف مسبقاً ($)", "Pre-spent ($)")}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={newLine.spent}
                    onChange={e => setNewLine(p => ({ ...p, spent: e.target.value }))}
                    placeholder="0"
                    className="font-mono"
                    dir="ltr"
                  />
                </div>
              </div>
              {newLineError && <p className="text-sm text-red-600">{newLineError}</p>}
              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={() => setAddingLine(false)}>{t("إلغاء", "Cancel")}</Button>
                <Button onClick={handleAddLine} className="bg-slate-900 hover:bg-slate-800">{t("إضافة البند", "Add Line")}</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Confirm delete */}
      {confirmDelete && (
        <Dialog open onOpenChange={() => setConfirmDelete(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                {t("حذف البند", "Delete Line")}
              </DialogTitle>
              <DialogDescription>
                {t(`هل أنت متأكد من حذف البند "${confirmDelete.code}" للمانح "${confirmDelete.donor}"؟ لا يمكن التراجع.`,
                   `Are you sure you want to delete line "${confirmDelete.code}" for donor "${confirmDelete.donor}"? This cannot be undone.`)}
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-2 justify-end mt-2">
              <Button variant="outline" onClick={() => setConfirmDelete(null)}>{t("إلغاء", "Cancel")}</Button>
              <Button
                className="bg-red-600 hover:bg-red-700"
                onClick={() => {
                  deleteBudgetLine(confirmDelete.donor, confirmDelete.code);
                  setConfirmDelete(null);
                }}
              >
                {t("حذف", "Delete")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
