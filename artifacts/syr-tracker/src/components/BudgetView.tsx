import { useState, useRef } from "react";
import { useStore, useAuth } from "@/data/store";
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
    if (!newLine.code.trim() || !newLine.desc.trim()) { setNewLineError("يرجى ملء الكود والوصف"); return; }
    const total = parseFloat(newLine.total);
    if (isNaN(total) || total <= 0) { setNewLineError("أدخل قيمة إجمالية صحيحة"); return; }
    const dup = budgetLines.find(b => b.donor === newLine.donor && b.code === newLine.code.trim());
    if (dup) { setNewLineError("هذا الكود موجود مسبقاً لنفس المانح"); return; }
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
        title="انقر للتعديل"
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
        title="انقر للتعديل"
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
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">الميزانية</h2>
          {canEdit && <p className="text-xs text-slate-400 mt-0.5">انقر على أي قيمة أو وصف لتعديله مباشرة</p>}
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Button
            variant="outline" size="sm"
            onClick={() => void exportManagementReport(budgetLines, prs, DONORS)}
            className="gap-1.5 text-indigo-700 border-indigo-300 hover:bg-indigo-50"
            title="تصدير تقرير تنفيذي شامل — ملخص + تفاصيل البنود + التجاوزات"
          >
            <BarChart3 className="h-4 w-4" />
            تقرير الإدارة
          </Button>
          <Button
            variant="outline" size="sm"
            onClick={() => void exportBudgetTemplate(DONORS, budgetLines)}
            className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50"
            title="تحميل نموذج Excel فارغ — يتضمن ورقة مرجعية بأسماء الماندين الصحيحة"
          >
            <FileDown className="h-4 w-4" />
            تحميل النموذج
          </Button>
          <Button
            variant="outline" size="sm"
            onClick={() => exportBudgetData(budgetLines, DONORS)}
            className="gap-1.5 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
            title="تصدير بنود الميزانية الحالية إلى Excel"
          >
            <Download className="h-4 w-4" />
            تصدير Excel
          </Button>
          {canEdit && (
            <>
              <Button
                variant="outline" size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="gap-1.5 text-purple-700 border-purple-300 hover:bg-purple-50"
                title="استيراد بنود الميزانية من ملف Excel"
              >
                <Upload className="h-4 w-4" />
                {importing ? "جارٍ الاستيراد..." : "استيراد Excel"}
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
                إضافة بند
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
                <p className="text-emerald-800">✓ تمت إضافة <strong>{importResult.added}</strong> بند ميزانية بنجاح</p>
              )}
              {importResult.skipped > 0 && (
                <p className="text-slate-600">⟳ تم تخطي <strong>{importResult.skipped}</strong> (موجود مسبقاً)</p>
              )}
              {importResult.unknownDonors.length > 0 && (
                <div className="bg-amber-100 border border-amber-300 rounded-md p-2.5 mt-1">
                  <p className="font-bold text-amber-900 mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    أسماء ماندين غير معروفة — تم رفض بنودها:
                  </p>
                  {importResult.unknownDonors.map((d, i) => (
                    <p key={i} className="font-mono text-amber-800 text-xs">«{d}»</p>
                  ))}
                  <p className="text-xs text-amber-700 mt-1.5">
                    الأسماء الصحيحة: <span className="font-mono font-bold">{donorNames.join(" | ")}</span>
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
                  {d.usedPct}% مستخدم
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
                    <p className="text-slate-400 text-xs">الإجمالي</p>
                    <p className="font-bold text-slate-800">${donorTotal.toLocaleString()}</p>
                  </div>
                  <div className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${badge}`}>
                    <span className={`w-2 h-2 rounded-full ${dot}`} />
                    {usedPct}% مستخدم
                  </div>
                </div>
              </div>
              <div className="mt-3 h-2.5 bg-slate-200 rounded-full flex overflow-hidden">
                <div className="bg-red-500  transition-all duration-700 rounded-r-full" style={{ width: `${pct(totalSpent, donorTotal)}%` }} />
                <div className="bg-amber-400 transition-all duration-700" style={{ width: `${pct(committed, donorTotal)}%` }} />
                <div className="bg-emerald-400 flex-1 rounded-l-full" />
              </div>
              <div className="flex justify-between text-xs text-slate-500 font-mono mt-1.5">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> مصروف: ${totalSpent.toLocaleString()}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> التزامات: ${committed.toLocaleString()}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> متاح: ${available.toLocaleString()}</span>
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
                            الإجمالي:&nbsp;
                            <EditableNum donor={line.donor} code={line.code} field="total" value={line.total} />
                          </div>
                          <div className="text-slate-400 flex items-center justify-end gap-1" title="مبالغ مصروفة خارج نظام الطلبات (مدفوعات مسبقة أو مباشرة)">
                            مسبق/خارجي:&nbsp;
                            <EditableNum donor={line.donor} code={line.code} field="spent" value={line.spent} />
                          </div>
                          {dSpent > 0 && <div className="text-red-500">طلبات مكتملة: ${dSpent.toLocaleString()}</div>}
                          {comm > 0   && <div className="text-amber-600">التزامات: ${comm.toLocaleString()}</div>}
                          <div className={`font-bold ${lAvail < 0 ? "text-red-700" : "text-emerald-700"}`}>
                            متاح: ${lAvail.toLocaleString()}
                          </div>
                        </div>

                        {canEdit && (
                          <button
                            onClick={() => setConfirmDelete({ donor: line.donor, code: line.code })}
                            className="text-slate-300 hover:text-red-500 transition-colors mt-0.5 shrink-0"
                            title="حذف هذا البند"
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
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-5 py-3 flex flex-wrap gap-5 text-xs text-slate-600" dir="rtl">
        <span className="font-semibold text-slate-500 w-full">دليل الألوان:</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-red-500 inline-block shrink-0" /> <strong>مصروف:</strong> مبالغ مسبقة/خارجية + طلبات مكتملة ومدفوعة (المرحلة 6)</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-amber-400 inline-block shrink-0" /> <strong>التزامات:</strong> طلبات نشطة لم تُدفع بعد (المراحل 1–5)</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-emerald-400 inline-block shrink-0" /> <strong>متاح:</strong> الرصيد المتبقي = الإجمالي − المصروف − الالتزامات</span>
        <span className="flex items-center gap-1.5 text-slate-400"><strong>مسبق/خارجي:</strong> مدفوعات تمت خارج نظام الطلبات (ادخلها يدوياً)</span>
      </div>

      {/* Add budget line dialog */}
      {addingLine && (
        <Dialog open onOpenChange={() => setAddingLine(false)}>
          <DialogContent className="max-w-md" dir="rtl">
            <DialogHeader>
              <DialogTitle>إضافة بند ميزانية جديد</DialogTitle>
              <DialogDescription>أضف بند ميزانية جديد لأحد المانحين</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1">
                <Label>المانح</Label>
                <Select value={newLine.donor} onValueChange={v => setNewLine(p => ({ ...p, donor: v }))}>
                  <SelectTrigger dir="rtl"><SelectValue /></SelectTrigger>
                  <SelectContent dir="rtl">
                    {DONORS.map(d => <SelectItem key={d.name} value={d.name}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>كود البند</Label>
                <Input
                  value={newLine.code}
                  onChange={e => setNewLine(p => ({ ...p, code: e.target.value }))}
                  placeholder="مثال: B.1.3"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <Label>الوصف</Label>
                <Input
                  value={newLine.desc}
                  onChange={e => setNewLine(p => ({ ...p, desc: e.target.value }))}
                  placeholder="وصف البند"
                  className="text-right"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>الميزانية الإجمالية (USD)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={newLine.total}
                    onChange={e => setNewLine(p => ({ ...p, total: e.target.value }))}
                    placeholder="0"
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1">
                  <Label>مصروف مسبق/خارجي (USD)</Label>
                  <p className="text-xs text-slate-400">مبالغ مدفوعة خارج نظام الطلبات</p>
                  <Input
                    type="number"
                    min={0}
                    value={newLine.spent}
                    onChange={e => setNewLine(p => ({ ...p, spent: e.target.value }))}
                    placeholder="0"
                    dir="ltr"
                  />
                </div>
              </div>
              {newLineError && <p className="text-sm text-red-600 text-right">{newLineError}</p>}
              <div className="flex gap-2 justify-end pt-1">
                <Button variant="outline" onClick={() => setAddingLine(false)}>إلغاء</Button>
                <Button onClick={handleAddLine} className="bg-slate-900 hover:bg-slate-800">إضافة</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Confirm delete dialog */}
      {confirmDelete && (
        <Dialog open onOpenChange={() => setConfirmDelete(null)}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader>
              <DialogTitle>تأكيد الحذف</DialogTitle>
              <DialogDescription>حذف بند الميزانية نهائياً من قاعدة البيانات</DialogDescription>
            </DialogHeader>
            <p className="text-sm text-slate-600 mt-2">
              هل تريد حذف بند <strong className="font-mono">{confirmDelete.code}</strong> من مانح <strong>{confirmDelete.donor}</strong>؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex gap-2 justify-end mt-4">
              <Button variant="outline" onClick={() => setConfirmDelete(null)}>إلغاء</Button>
              <Button
                variant="destructive"
                onClick={() => { deleteBudgetLine(confirmDelete.donor, confirmDelete.code); setConfirmDelete(null); }}
              >
                حذف
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
