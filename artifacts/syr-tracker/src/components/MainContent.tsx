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
import { PR } from "@/data/initialData";
import { Plus } from "lucide-react";

const ROLE_CHANGELOG_COLORS: Record<string, string> = {
  Admin:       "bg-slate-700",
  Programs:    "bg-blue-600",
  Procurement: "bg-orange-500",
  Logistics:   "bg-emerald-600",
  Finance:     "bg-purple-600",
};

function generatePRId(existingPRs: PR[]): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year  = String(now.getFullYear()).slice(-2);
  const next  = String(existingPRs.length + 1).padStart(3, "0");
  return `SYR-${month}${year}-${next}`;
}

function nowTimestamp(): string {
  return new Date().toISOString();
}

export function MainContent({ activeTab }: { activeTab: string }) {
  const { state, addPR, updatePR, addChangelog } = useStore();
  const { user } = useAuth();

  const [isPRFormOpen, setIsPRFormOpen] = useState(false);
  const [editingPR, setEditingPR] = useState<PR | null>(null);

  const displayPRs = useMemo(() => {
    let list = state.prs;
    if (activeTab === "جدول التسليم")   list = list.filter(pr => pr.stage >= 2);
    if (activeTab === "الملفات المالية") list = list.filter(pr => pr.stage >= 4);
    return list;
  }, [state.prs, activeTab]);

  const handleCreatePR = (prData: Partial<PR>) => {
    const id = generatePRId(state.prs);
    const newPR: PR = { ...prData, id, stage: 1 } as PR;
    addPR(newPR);
    addChangelog({
      who:   user?.name || "مجهول",
      role:  user?.role || "",
      color: ROLE_CHANGELOG_COLORS[user?.role || ""] || "bg-slate-500",
      msg:   `أنشأ طلباً جديداً ${id} — ${prData.donor} / ${prData.code} — $${(prData.estCost || 0).toLocaleString()}`,
      time:  nowTimestamp(),
    });
    setIsPRFormOpen(false);
  };

  const handleUpdatePR = (id: string, updates: Partial<PR>) => {
    updatePR(id, updates);

    const changes: string[] = [];
    const pr = state.prs.find(p => p.id === id);
    if (pr) {
      if (updates.procSt   && updates.procSt !== pr.procSt)   changes.push(`الحالة: ${updates.procSt}`);
      if (updates.supplier && updates.supplier !== pr.supplier) changes.push(`المورد: ${updates.supplier}`);
      if (updates.payDate  && !pr.payDate)                      changes.push("تم إدخال تاريخ الدفع ← مكتمل");
      if (updates.actualDel && !pr.actualDel)                   changes.push("تم التسليم الفعلي");
      if (updates.agreedDel && !pr.agreedDel)                   changes.push("تم تحديد تاريخ التسليم");
    }

    addChangelog({
      who:   user?.name || "مجهول",
      role:  user?.role || "",
      color: ROLE_CHANGELOG_COLORS[user?.role || ""] || "bg-slate-500",
      msg:   `حدّث الطلب ${id}${changes.length > 0 ? " — " + changes.join("، ") : ""}`,
      time:  nowTimestamp(),
    });
    setEditingPR(null);
  };

  const isPRTab = [
    "Dashboard", "البرامج", "المشتريات", "اللوجستيك", "المالية",
    "طلباتي", "الطلبات الواردة", "جدول التسليم", "الملفات المالية",
  ].includes(activeTab);

  switch (activeTab) {
    case "Dashboard":
      return <Dashboard />;

    case "الموردون":
      return <SuppliersTable />;

    case "المواقع":
      return <LocationsTable />;

    case "الميزانية":
      return <BudgetView />;

    case "سجل التغييرات":
      return <ChangelogView />;

    default:
      if (!isPRTab) return <div className="text-slate-400 text-center py-20">جاري التطوير…</div>;

      const canCreate =
        (user?.role === "Programs" || user?.role === "Admin") &&
        ["البرامج", "طلباتي"].includes(activeTab);

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-xl font-bold text-slate-800">{activeTab}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{displayPRs.length} طلب</p>
            </div>
            {canCreate && (
              <Button
                onClick={() => setIsPRFormOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 gap-2"
                data-testid="btn-new-pr"
              >
                <Plus className="h-4 w-4" />
                طلب جديد
              </Button>
            )}
          </div>

          <PRsTable
            prs={displayPRs}
            userRole={user?.role || ""}
            onEdit={pr => setEditingPR(pr)}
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
              userRole={user?.role || ""}
              onClose={() => setEditingPR(null)}
              onSubmit={updates => handleUpdatePR(editingPR.id, updates)}
              suppliers={state.suppliers}
            />
          )}
        </div>
      );
  }
}
