import { useState, useMemo } from "react";
import { useStore, useAuth } from "@/data/store";
import { Button } from "@/components/ui/button";
import { PRsTable } from "./PRsTable";
import { PRForm } from "./PRForm";
import { EditPRModal } from "./EditPRModal";
import { PRDetailModal } from "./PRDetailModal";
import { KanbanView } from "./KanbanView";
import Dashboard from "./Dashboard";
import { BudgetView } from "./BudgetView";
import { ChangelogView } from "./ChangelogView";
import { SuppliersTable } from "./SuppliersTable";
import { LocationsTable } from "./LocationsTable";
import { UsersAdmin } from "./UsersAdmin";
import { StageSettings } from "./StageSettings";
import { PR } from "@/data/initialData";
import { Plus, Lock, LayoutGrid, Table2 } from "lucide-react";

const ROLE_CHANGELOG_COLORS: Record<string, string> = {
  Admin:       "bg-slate-700",
  Management:  "bg-rose-600",
  Programs:    "bg-blue-600",
  Procurement: "bg-orange-500",
  Logistics:   "bg-emerald-600",
  Finance:     "bg-purple-600",
};

function generatePRId(existingPRs: PR[]): string {
  const now   = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year  = String(now.getFullYear()).slice(-2);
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

const TAB_LABELS: Record<string, string> = {
  requests:    "الطلبات",
  procurement: "طلبات المشتريات",
  logistics:   "جدول التسليم",
  finance:     "الملفات المالية",
};

function NoAccess() {
  return (
    <div className="flex flex-col items-center justify-center py-32 text-slate-400 gap-4">
      <Lock className="h-12 w-12 text-slate-300" />
      <p className="text-lg font-medium">ليس لديك صلاحية للوصول إلى هذه الصفحة</p>
      <p className="text-sm text-slate-400">تواصل مع مدير النظام لمنحك الصلاحية المطلوبة</p>
    </div>
  );
}

export function MainContent({ activeTab }: { activeTab: string }) {
  const { state, addPR, updatePR, addChangelog } = useStore();
  const { user, hasPerm } = useAuth();

  const [isPRFormOpen, setIsPRFormOpen] = useState(false);
  const [editingPR, setEditingPR]     = useState<PR | null>(null);
  const [viewingPR, setViewingPR]     = useState<PR | null>(null);
  const [viewMode, setViewMode]       = useState<"table" | "kanban">("table");

  const role = user?.role || "";

  const stageFilter = PR_STAGE_FILTER[activeTab];
  const displayPRs = useMemo(() => {
    if (!stageFilter) return state.prs;
    return state.prs.filter(p => stageFilter(p.stage));
  }, [state.prs, activeTab]);

  const handleCreatePR = (prData: Partial<PR>) => {
    const id = generatePRId(state.prs);
    const newPR: PR = { ...prData, id, stage: 1 } as PR;
    addPR(newPR);
    addChangelog({
      who:   user?.name || "مجهول",
      role,
      color: ROLE_CHANGELOG_COLORS[role] || "bg-slate-500",
      msg:   `أنشأ طلباً جديداً ${id} — ${prData.donor} / ${prData.code} — $${(prData.estCost || 0).toLocaleString()}`,
      time:  nowTimestamp(),
    });
    setIsPRFormOpen(false);
  };

  const handleUpdatePR = (id: string, updates: Partial<PR>) => {
    updatePR(id, updates);
    const pr = state.prs.find(p => p.id === id);
    const changes: string[] = [];
    if (pr) {
      if (updates.procSt    && updates.procSt !== pr.procSt)     changes.push(`الحالة: ${updates.procSt}`);
      if (updates.supplier  && updates.supplier !== pr.supplier)  changes.push(`المورد: ${updates.supplier}`);
      if (updates.payDate   && !pr.payDate)                       changes.push("تم إدخال تاريخ الدفع ← مكتمل");
      if (updates.actualDel && !pr.actualDel)                     changes.push("تم التسليم الفعلي");
      if (updates.agreedDel && !pr.agreedDel)                     changes.push("تم تحديد تاريخ التسليم");
      if (updates.finSt     && updates.finSt !== pr.finSt)        changes.push(`المالية: ${updates.finSt}`);
    }
    addChangelog({
      who:   user?.name || "مجهول",
      role,
      color: ROLE_CHANGELOG_COLORS[role] || "bg-slate-500",
      msg:   `حدّث الطلب ${id}${changes.length > 0 ? " — " + changes.join("، ") : ""}`,
      time:  nowTimestamp(),
    });
    setEditingPR(null);
  };

  switch (activeTab) {
    case "dashboard":
      return <Dashboard />;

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

      // Management is always read-only
      const canEdit = role !== "Management" && hasPerm(pageKey, "edit");
      const canCreate = (role === "Programs" || role === "Admin") && activeTab === "requests";

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2 flex-wrap gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-800">{TAB_LABELS[activeTab] || activeTab}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{displayPRs.length} طلب</p>
            </div>
            <div className="flex items-center gap-2">
              {/* View toggle */}
              <div className="flex items-center bg-slate-100 rounded-lg p-1 gap-1">
                <button
                  onClick={() => setViewMode("table")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === "table" ? "bg-white shadow-sm text-slate-800" : "text-slate-500 hover:text-slate-700"}`}
                  title="عرض جدول"
                >
                  <Table2 className="h-3.5 w-3.5" />
                  جدول
                </button>
                <button
                  onClick={() => setViewMode("kanban")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === "kanban" ? "bg-white shadow-sm text-slate-800" : "text-slate-500 hover:text-slate-700"}`}
                  title="عرض Kanban"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  لوحة
                </button>
              </div>

              {canCreate && (
                <Button onClick={() => setIsPRFormOpen(true)} className="bg-blue-600 hover:bg-blue-700 gap-2">
                  <Plus className="h-4 w-4" />
                  طلب جديد
                </Button>
              )}
            </div>
          </div>

          {viewMode === "table" ? (
            <PRsTable
              prs={displayPRs}
              userRole={role}
              onEdit={canEdit ? pr => setEditingPR(pr) : undefined}
              onView={pr => setViewingPR(pr)}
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
              onClose={() => setViewingPR(null)}
            />
          )}
        </div>
      );
    }

    default:
      return <div className="text-slate-400 text-center py-20">الصفحة غير موجودة</div>;
  }
}
