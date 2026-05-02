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
import { PR, Supplier, Location } from "@/data/initialData";

export function MainContent({ activeTab }: { activeTab: string }) {
  const { state, addPR, updatePR, addSupplier, updateSupplier, addLocation, updateLocation, addChangelog } = useStore();
  const { user } = useAuth();
  
  const [isPRFormOpen, setIsPRFormOpen] = useState(false);
  const [editingPR, setEditingPR] = useState<PR | null>(null);

  const handleCreatePR = (prData: Partial<PR>) => {
    const id = `SYR-${new Date().getMonth()+1}${new Date().getFullYear().toString().slice(-2)}-${String(state.prs.length + 1).padStart(3, '0')}`;
    const newPR: PR = {
      ...prData,
      id,
      stage: 1,
    } as PR;
    
    addPR(newPR);
    addChangelog({
      who: user?.name || "Unknown",
      role: user?.role || "",
      color: "bg-blue-600",
      msg: `تم إنشاء طلب جديد ${id}`,
      time: "الآن"
    });
    setIsPRFormOpen(false);
  };

  const handleUpdatePR = (id: string, updates: Partial<PR>) => {
    updatePR(id, updates);
    addChangelog({
      who: user?.name || "Unknown",
      role: user?.role || "",
      color: "bg-orange-500",
      msg: `تم تحديث الطلب ${id}`,
      time: "الآن"
    });
    setEditingPR(null);
  };

  switch (activeTab) {
    case "Dashboard":
      return <Dashboard />;
    case "البرامج":
    case "المشتريات":
    case "اللوجستيك":
    case "المالية":
    case "طلباتي":
    case "الطلبات الواردة":
    case "جدول التسليم":
    case "الملفات المالية": {
      // Filter PRs based on role/tab if needed
      let displayPRs = state.prs;
      if (activeTab === "جدول التسليم") {
        displayPRs = state.prs.filter(pr => pr.stage >= 2);
      } else if (activeTab === "الملفات المالية") {
        displayPRs = state.prs.filter(pr => pr.stage >= 4);
      }

      return (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-slate-800">{activeTab}</h2>
            {(user?.role === "Programs" || user?.role === "Admin") && ["البرامج", "طلباتي"].includes(activeTab) && (
              <Button onClick={() => setIsPRFormOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                إضافة طلب جديد
              </Button>
            )}
          </div>
          
          <PRsTable 
            prs={displayPRs} 
            userRole={user?.role || ""} 
            onEdit={(pr) => setEditingPR(pr)} 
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
              onSubmit={(updates) => handleUpdatePR(editingPR.id, updates)}
              suppliers={state.suppliers}
            />
          )}
        </div>
      );
    }
    case "الموردون":
      return <SuppliersTable />;
    case "المواقع":
      return <LocationsTable />;
    case "الميزانية":
      return <BudgetView />;
    case "سجل التغييرات":
      return <ChangelogView />;
    default:
      return <div>جاري التطوير...</div>;
  }
}
