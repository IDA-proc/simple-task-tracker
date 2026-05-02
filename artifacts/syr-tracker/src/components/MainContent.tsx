import { useState, useMemo } from "react";
import { useStore, useAuth } from "@/data/store";
import { Button } from "@/components/ui/button";
import { PRsTable } from "./PRsTable";
import { PRForm } from "./PRForm";
import { EditPRModal } from "./EditPRModal";
import Dashboard from "./Dashboard";
import { BudgetView } from "./BudgetView";
import { ChangelogView } from "./ChangelogView";
import { SuppliersTable } from "./SuppliersTable";
import { LocationsTable } from "./LocationsTable";
import { UsersAdmin } from "./UsersAdmin";
import { StageSettings } from "./StageSettings";
import { PR } from "@/data/initialData";
import { Plus, Lock } from "lucide-react";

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

// Map tab key → stage filter for PR lists
const PR_STAGE_FILTER: Record<string, (stage: number) => boolean> = {
  requests:    () => true,
  procurement: s => s >= 2 && s <= 4,
  logistics:   s => s >= 3 && s <= 5,
  finance:     s => s >= 4,
};

// Labels for the PR page header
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
  const [editingPR, setEditingPR] = useState<PR | null>(null);

  const role = user?.role || "";

  // ── PR list filtered by tab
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
      if (updates.procSt    && updates.procSt !== pr.procSt)       changes.push(`الحالة: ${updates.procSt}`);
      if (updates.supplier  && updates.supplier !== pr.supplier)   changes.push(`المورد: ${updates.supplier}`);
      if (updates.payDate   && !pr.payDate)                        changes.push("تم إدخال تاريخ الدفع ← مكتمل");
      if (updates.actualDel && !pr.actualDel)                      changes.push("تم التسليم الفعلي");
      if (updates.agreedDel && !pr.agreedDel)                      changes.push("تم تحديد تاريخ التسليم");
      if (updates.finSt     && updates.finSt !== pr.finSt)         changes.push(`المالية: ${updates.finSt}`);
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

  // ── Routing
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

      const canEdit = hasPerm(pageKey, "edit");
      const canCreate = (role === "Programs" || role === "Admin") && activeTab === "requests";

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-xl font-bold text-slate-800">{TAB_LABELS[activeTab] || activeTab}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{displayPRs.length} طلب</p>
            </div>
            {canCreate && (
              <Button
                onClick={() => setIsPRFormOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 gap-2"
              >
                <Plus className="h-4 w-4" />
                طلب جديد
              </Button>
            )}
          </div>

          <PRsTable
            prs={displayPRs}
            userRole={role}
            onEdit={canEdit ? pr => setEditingPR(pr) : undefined}
          />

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
        </div>
      );
    }

    default:
      return <div className="text-slate-400 text-center py-20">الصفحة غير موجودة</div>;
  }
}
