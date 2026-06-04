import { useState, useMemo, useRef } from "react";
import { useStore, useAuth } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { PRsTable, BudgetOverrunInfo } from "./PRsTable";
import { PRForm } from "./PRForm";
import { EditPRModal } from "./EditPRModal";
import { PRDetailModal } from "./PRDetailModal";
import { KanbanView } from "./KanbanView";
import Dashboard from "./Dashboard";
import { SummaryView } from "./SummaryView";
import { BudgetView } from "./BudgetView";
import { ChangelogView } from "./ChangelogView";
import { SuppliersTable } from "./SuppliersTable";
import { LocationsTable } from "./LocationsTable";
import { UsersAdmin } from "./UsersAdmin";
import { StageSettings } from "./StageSettings";
import { IssuanceView } from "./IssuanceView";
import { AnalyticsView } from "./AnalyticsView";
import { DeliveryTrackerView } from "./DeliveryTrackerView";
import { PR, loadStageRules } from "@/data/initialData";
import { Plus, Lock, LayoutGrid, Table2, FileDown, Upload, CheckCircle, AlertTriangle } from "lucide-react";
import { exportPRsTemplate, importPRs, PRImportResult } from "@/utils/excelIO";
import { toast } from "sonner";

interface PRImportDisplay {
  added: number;
  skipped: number;
  errors: string[];
  invalidBudgetLines: string[];
}

const ROLE_CHANGELOG_COLORS: Record<string, string> = {
  Admin:       "bg-slate-700",
  Management:  "bg-rose-600",
  Programs:    "bg-blue-600",
  Procurement: "bg-orange-500",
  Logistics:   "bg-emerald-600",
  Finance:     "bg-purple-600",
};

function generatePRId(existingPRs: PR[], effectiveDateStr?: string): string {
  const d     = effectiveDateStr ? new Date(effectiveDateStr) : new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year  = String(d.getFullYear()).slice(-2);
  const next  = String(existingPRs.length + 1).padStart(3, "0");
  return `SYR-${month}${year}-${next}`;
}

function nowTimestamp(): string {
  return new Date().toISOString();
}

const PR_STAGE_FILTER: Record<string, (stage: number) => boolean> = {
  requests:    () => true,
  procurement: s => s >= 2 && s <= 4,
  logistics:   s => s >= 3 && s <= 5,
  finance:     s => s >= 4,
};

function NoAccess() {
  const t = useT();
  return (
    <div className="flex flex-col items-center justify-center py-32 text-slate-400 gap-4">
      <Lock className="h-12 w-12 text-slate-300" />
      <p className="text-lg font-medium">{t("ليس لديك صلاحية للوصول إلى هذه الصفحة", "You don't have permission to access this page")}</p>
      <p className="text-sm text-slate-400">{t("تواصل مع مدير النظام لمنحك الصلاحية المطلوبة", "Contact the system administrator to get the required permission")}</p>
    </div>
  );
}

export function MainContent({ activeTab, onTabChange }: { activeTab: string; onTabChange?: (tab: string) => void }) {
  const { state, addPR, updatePR, addChangelog, addPRHistory } = useStore();
  const { user, hasPerm } = useAuth();
  const t = useT();

  const [isPRFormOpen, setIsPRFormOpen] = useState(false);
  const [editingPR, setEditingPR]       = useState<PR | null>(null);
  const [viewingPR, setViewingPR]       = useState<PR | null>(null);
  const [viewMode, setViewMode]         = useState<"table" | "kanban">("table");
  const [importingPR, setImportingPR]   = useState(false);
  const [prImportResult, setPRImportResult] = useState<PRImportDisplay | null>(null);
  const prFileInputRef = useRef<HTMLInputElement>(null);

  const role = user?.role || "";

  const TAB_LABELS: Record<string, string> = {
    requests:    t("الطلبات", "Requests"),
    procurement: t("طلبات المشتريات", "Procurement Requests"),
    logistics:   t("جدول التسليم", "Delivery Schedule"),
    finance:     t("الملفات المالية", "Financial Files"),
  };

  const stageFilter = PR_STAGE_FILTER[activeTab];
  const displayPRs = useMemo(() => {
    const withoutIssuanceDrafts = state.prs.filter(
      p => p.issuanceStatus !== 'draft' && p.issuanceStatus !== 'pending_signatures'
    );
    let filtered = stageFilter ? withoutIssuanceDrafts.filter(p => stageFilter(p.stage)) : withoutIssuanceDrafts;
    // Granular permissions filtering (#23) — only applies when restrictions are set
    if (user?.allowedDonors?.length) filtered = filtered.filter(p => user.allowedDonors!.includes(p.donor));
    if (user?.allowedAreas?.length)  filtered = filtered.filter(p => user.allowedAreas!.includes(p.area));
    return filtered;
  }, [state.prs, activeTab, user]);

  const budgetOverrun = useMemo(() => {
    const committed: Record<string, number> = {};
    for (const pr of state.prs) {
      if (pr.issuanceStatus === 'draft' || pr.issuanceStatus === 'pending_signatures') continue;
      const key = `${pr.donor}||${pr.code}`;
      committed[key] = (committed[key] ?? 0) + pr.estCost;
    }
    const result: Record<string, BudgetOverrunInfo> = {};
    for (const line of state.budgetLines) {
      const key = `${line.donor}||${line.code}`;
      const c = committed[key] ?? 0;
      const available = line.total - line.spent;
      if (c > available) {
        result[key] = { committed: c, available, overBy: c - available };
      }
    }
    return result;
  }, [state.prs, state.budgetLines]);

  const handlePRImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingPR(true);
    setPRImportResult(null);
    try {
      const result: PRImportResult = await importPRs(file, state.prs, state.budgetLines, state.locations);
      for (const prData of result.added) {
        const id = generatePRId([...state.prs]);
        const newPR: PR = { ...prData, id } as PR;
        addPR(newPR);
      }
      if (result.added.length > 0) {
        addChangelog({
          who:   user?.name || "مجهول",
          role,
          color: ROLE_CHANGELOG_COLORS[role] || "bg-slate-500",
          msg:   `استيراد ${result.added.length} طلب شراء من Excel`,
          time:  new Date().toISOString(),
        });
      }
      setPRImportResult({
        added: result.added.length,
        skipped: result.skipped,
        errors: result.errors,
        invalidBudgetLines: result.invalidBudgetLines,
      });
    } catch (err) {
      setPRImportResult({ added: 0, skipped: 0, errors: [String(err)], invalidBudgetLines: [] });
    } finally {
      setImportingPR(false);
      if (prFileInputRef.current) prFileInputRef.current.value = "";
    }
  };

  const handleCreatePR = (prData: Partial<PR>) => {
    const effectiveDateStr = (prData as Partial<PR> & { _effectiveDate?: string })._effectiveDate;
    const id = generatePRId(state.prs, effectiveDateStr);
    const { _effectiveDate: _ignored, ...cleanData } = prData as Partial<PR> & { _effectiveDate?: string };
    void _ignored;
    const now = nowTimestamp();
    const newPR: PR = {
      ...cleanData, id, stage: 1,
      issuanceStatus: 'submitted',
      createdBy:  user?.id,
      submittedAt: now,
      history: [{
        id: Math.random().toString(36).slice(2, 9),
        time: now,
        who:  user?.name || "مجهول",
        role,
        field: "إنشاء الطلب",
        to: `${prData.donor} / ${prData.code} — $${(prData.estCost || 0).toLocaleString()}`,
      }],
    } as PR;
    addPR(newPR);
    addChangelog({
      who:   user?.name || "مجهول",
      role,
      color: ROLE_CHANGELOG_COLORS[role] || "bg-slate-500",
      msg:   `أنشأ طلباً جديداً ${id} — ${prData.donor} / ${prData.code} — $${(prData.estCost || 0).toLocaleString()}`,
      time:  now,
    });
    toast.success(
      document.documentElement.lang === "en"
        ? `PR ${id} created successfully`
        : `تم إنشاء الطلب ${id} بنجاح`,
      { duration: 3000 }
    );
    setIsPRFormOpen(false);
  };

  const handleUpdatePR = (id: string, updates: Partial<PR>) => {
    const pr = state.prs.find(p => p.id === id);
    updatePR(id, updates);

    const stageRules = loadStageRules();
    const stageLabel = (s: number) => stageRules.find(r => r.stage === s)?.label ?? `مرحلة ${s}`;
    type FieldDef = { label: string; fmt?: (v: string) => string };
    const FIELDS: Partial<Record<keyof PR, FieldDef>> = {
      stage:             { label: "المرحلة",                    fmt: v => stageLabel(Number(v)) },
      procSt:            { label: "حالة المشتريات" },
      procurementMethod: { label: "عتبة الشراء" },
      finSt:             { label: "الحالة المالية" },
      supplier:          { label: "المورد" },
      costUSD:           { label: "التكلفة الفعلية",            fmt: v => `$${Number(v).toLocaleString()}` },
      personPrograms:    { label: "مسؤول البرامج" },
      personProcurement: { label: "مسؤول المشتريات" },
      personLogistics:   { label: "مسؤول اللوجستيك" },
      personFinance:     { label: "مسؤول المالية" },
      prReceived:        { label: "استلام الطلب" },
      cbaPO:             { label: "إعداد CBA/PO" },
      cbaOK:             { label: "اعتماد CBA" },
      agreedDel:         { label: "تاريخ التسليم المتفق عليه" },
      actualDel:         { label: "تاريخ الاستلام الفعلي" },
      finFileDate:       { label: "تسليم الملف للمالية" },
      finRec:            { label: "استلام المالية للملف" },
      payDate:           { label: "تاريخ الدفع" },
    };

    const now = nowTimestamp();
    const who = user?.name || "مجهول";
    const changes: string[] = [];

    for (const [key, def] of Object.entries(FIELDS) as [keyof PR, FieldDef][]) {
      const newVal = updates[key];
      if (newVal === undefined || newVal === null) continue;
      const oldVal = pr?.[key];
      const fmt = def.fmt ?? ((v: string) => v);
      const newStr = fmt(String(newVal));
      const oldStr = oldVal !== undefined && oldVal !== "" ? fmt(String(oldVal)) : undefined;
      if (newStr === oldStr) continue;
      changes.push(`${def.label}: ${newStr}`);
      addPRHistory(id, { time: now, who, role, field: def.label, from: oldStr, to: newStr });
    }

    addChangelog({
      who, role,
      color: ROLE_CHANGELOG_COLORS[role] || "bg-slate-500",
      msg:   `حدّث الطلب ${id}${changes.length > 0 ? " — " + changes.join("، ") : ""}`,
      time:  now,
    });
    toast.success(
      document.documentElement.lang === "en"
        ? `PR ${id} updated`
        : `تم حفظ التغييرات على الطلب ${id}`,
      { duration: 2500 }
    );
    setEditingPR(null);
  };

  const handleRejectPR = (prId: string, reason: string) => {
    const pr = state.prs.find(p => p.id === prId);
    if (!pr) return;
    const now = nowTimestamp();
    const who = user?.name || "مجهول";
    updatePR(prId, {
      stage: 1,
      procSt: document.documentElement.lang === "en" ? "Rejected" : "مرفوض",
      rejectionReason: reason,
      rejectedBy: who,
      rejectedAt: now,
    });
    addPRHistory(prId, {
      time: now, who, role,
      field: document.documentElement.lang === "en" ? "Status" : "الحالة",
      from: document.documentElement.lang === "en" ? `Stage ${pr.stage}` : `مرحلة ${pr.stage}`,
      to: document.documentElement.lang === "en" ? `Rejected — ${reason}` : `مرفوض — ${reason}`,
    });
    addChangelog({
      who, role,
      color: ROLE_CHANGELOG_COLORS[role] || "bg-slate-500",
      msg: `رفض الطلب ${prId}: ${reason}`,
      time: now,
    });
    toast.error(
      document.documentElement.lang === "en"
        ? `PR ${prId} rejected`
        : `تم رفض الطلب ${prId}`,
      { duration: 3000 }
    );
    setViewingPR(null);
  };

  switch (activeTab) {
    case "dashboard":
      return <Dashboard />;

    case "summary":
      return <SummaryView />;

    case "analytics":
      return <AnalyticsView />;

    case "delivery":
      return <DeliveryTrackerView />;

    case "issuance":
      return <IssuanceView />;

    case "budget":
      if (!hasPerm("budget")) return <NoAccess />;
      return <BudgetView />;

    case "suppliers":
      if (!hasPerm("suppliers")) return <NoAccess />;
      return <SuppliersTable />;

    case "locations":
      if (!hasPerm("locations")) return <NoAccess />;
      return <LocationsTable />;

    case "changelog":
      if (!hasPerm("changelog")) return <NoAccess />;
      return <ChangelogView />;

    case "users":
      if (!hasPerm("users")) return <NoAccess />;
      return <UsersAdmin />;

    case "settings":
      if (!hasPerm("settings")) return <NoAccess />;
      return <StageSettings />;

    case "requests":
    case "procurement":
    case "logistics":
    case "finance": {
      const pageKey = activeTab;
      if (!hasPerm(pageKey)) return <NoAccess />;

      const canEdit = role !== "Management" && hasPerm(pageKey, "edit");
      const canCreate = (role === "Programs" || role === "Admin") && activeTab === "requests";

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2 flex-wrap gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-800">{TAB_LABELS[activeTab] || activeTab}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{displayPRs.length} {t("طلب", "requests")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* View toggle */}
              <div className="flex items-center bg-slate-100 rounded-lg p-1 gap-1">
                <button
                  onClick={() => setViewMode("table")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === "table" ? "bg-white shadow-sm text-slate-800" : "text-slate-500 hover:text-slate-700"}`}
                  title={t("عرض جدول", "Table view")}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  {t("جدول", "Table")}
                </button>
                <button
                  onClick={() => setViewMode("kanban")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === "kanban" ? "bg-white shadow-sm text-slate-800" : "text-slate-500 hover:text-slate-700"}`}
                  title={t("عرض Kanban", "Kanban view")}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  {t("لوحة", "Board")}
                </button>
              </div>

              {canCreate && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void exportPRsTemplate(
                      state.budgetLines.filter(l => l.total - l.spent > 0),
                      state.locations,
                    )}
                    className="gap-1.5 text-slate-600 border-slate-300 hover:bg-slate-50"
                    title={t("تحميل نموذج Excel — يتضمن ورقة مرجعية ببنود الميزانية والمواقع الصحيحة", "Download Excel template — includes reference sheet with budget lines and locations")}
                  >
                    <FileDown className="h-4 w-4" />
                    {t("تحميل النموذج", "Download Template")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => prFileInputRef.current?.click()}
                    disabled={importingPR}
                    className="gap-1.5 text-blue-700 border-blue-300 hover:bg-blue-50"
                    title={t("استيراد طلبات من ملف Excel — يتحقق من تطابق الميزانية تلقائياً", "Import requests from Excel — auto-validates budget lines")}
                  >
                    <Upload className="h-4 w-4" />
                    {importingPR ? t("جارٍ الاستيراد...", "Importing...") : t("استيراد Excel", "Import Excel")}
                  </Button>
                  <input
                    ref={prFileInputRef}
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={handlePRImport}
                  />
                </>
              )}

              {canCreate && (
                <Button onClick={() => setIsPRFormOpen(true)} className="bg-blue-600 hover:bg-blue-700 gap-2">
                  <Plus className="h-4 w-4" />
                  {t("طلب جديد", "New Request")}
                </Button>
              )}
            </div>
          </div>

          {/* Import result banner */}
          {prImportResult && (
            <div className={`rounded-lg border px-4 py-3 text-sm space-y-1 ${
              prImportResult.invalidBudgetLines.length > 0
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : prImportResult.added === 0 && prImportResult.errors.length > 0
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}>
              <div className="flex items-start gap-3">
                {prImportResult.added > 0
                  ? <CheckCircle className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  : <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                }
                <div className="flex-1 space-y-1">
                  {prImportResult.added > 0 && (
                    <p className="text-emerald-800">✓ {t("تمت إضافة", "Added")} <strong>{prImportResult.added}</strong> {t("طلب شراء بنجاح (مرحلة 1)", "purchase request(s) successfully (stage 1)")}</p>
                  )}
                  {prImportResult.skipped > 0 && (
                    <p className="text-slate-600">⟳ {t("تم تخطي", "Skipped")} <strong>{prImportResult.skipped}</strong> ({t("مكرر", "duplicate")})</p>
                  )}
                  {prImportResult.invalidBudgetLines.length > 0 && (
                    <div className="bg-amber-100 border border-amber-300 rounded-md p-2.5 mt-1">
                      <p className="font-bold text-amber-900 mb-1 flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {t("بنود ميزانية غير مطابقة — تم رفض طلباتها:", "Unmatched budget lines — requests rejected:")}
                      </p>
                      {prImportResult.invalidBudgetLines.map((b, i) => (
                        <p key={i} className="font-mono text-amber-800 text-xs">«{b}»</p>
                      ))}
                      <p className="text-xs text-amber-700 mt-1.5">{t("افتح ورقة «مرجع — بنود الميزانية» في الملف المُنزَّل للاطلاع على القيم الصحيحة", "Open the 'Budget Lines Reference' sheet in the downloaded file for correct values")}</p>
                    </div>
                  )}
                  {prImportResult.errors
                    .filter(e => !prImportResult.invalidBudgetLines.some(b => e.includes(b)))
                    .map((e, i) => (
                      <p key={i} className={`text-xs ${e.startsWith("تحذير") ? "text-amber-700" : "text-red-700"}`}>
                        {e.startsWith("تحذير") ? "⚠ " : "✗ "}{e}
                      </p>
                    ))
                  }
                </div>
                <button
                  onClick={() => setPRImportResult(null)}
                  className="text-slate-400 hover:text-slate-600 shrink-0"
                >✕</button>
              </div>
            </div>
          )}

          {viewMode === "table" ? (
            <PRsTable
              prs={displayPRs}
              userRole={role}
              onEdit={canEdit ? pr => setEditingPR(pr) : undefined}
              onView={pr => setViewingPR(pr)}
              budgetOverrun={budgetOverrun}
            />
          ) : (
            <KanbanView
              prs={displayPRs}
              userRole={role}
              onView={pr => setViewingPR(pr)}
              onEdit={canEdit ? pr => setEditingPR(pr) : undefined}
            />
          )}

          {isPRFormOpen && (
            <PRForm
              onClose={() => setIsPRFormOpen(false)}
              onSubmit={handleCreatePR}
              budgetLines={state.budgetLines}
              locations={state.locations}
              donors={Array.from(new Set(state.budgetLines.map(b => b.donor)))}
            />
          )}

          {editingPR && (
            <EditPRModal
              pr={editingPR}
              userRole={role}
              onClose={() => setEditingPR(null)}
              onSubmit={updates => handleUpdatePR(editingPR.id, updates)}
              suppliers={state.suppliers}
            />
          )}

          {viewingPR && (
            <PRDetailModal
              pr={viewingPR}
              suppliers={state.suppliers}
              userRole={role}
              onClose={() => setViewingPR(null)}
              onReject={canEdit && role !== "Programs" ? (reason) => handleRejectPR(viewingPR.id, reason) : undefined}
              onUpdate={(updates) => {
                updatePR(viewingPR.id, updates);
                setViewingPR(prev => prev ? { ...prev, ...updates } : prev);
              }}
              onAddComment={(text) => {
                const entry = {
                  id:    Math.random().toString(36).slice(2, 9),
                  time:  nowTimestamp(),
                  who:   user?.name || "مجهول",
                  role,
                  field: "ملاحظة",
                  to:    text,
                };
                addPRHistory(viewingPR.id, entry);
                setViewingPR(prev => prev
                  ? { ...prev, history: [...(prev.history ?? []), entry] }
                  : prev
                );
              }}
            />
          )}
        </div>
      );
    }

    default:
      return <div className="text-slate-400 text-center py-20">{t("الصفحة غير موجودة", "Page not found")}</div>;
  }
}
