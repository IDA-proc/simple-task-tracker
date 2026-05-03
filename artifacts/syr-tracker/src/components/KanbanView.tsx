import { PR } from "@/data/initialData";
import { useLang, useT } from "@/i18n/LanguageContext";
import { loadStageRules } from "@/data/initialData";
import { AlertTriangle, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

interface KanbanViewProps {
  prs: PR[];
  onView: (pr: PR) => void;
  onEdit?: (pr: PR) => void;
  userRole: string;
}

function isOverdue(pr: PR, maxStage: number): boolean {
  if (pr.stage === maxStage || pr.actualDel) return false;
  if (!pr.reqDelivery) return false;
  return new Date(pr.reqDelivery) < new Date();
}

function canEdit(role: string, pr: PR): boolean {
  if (role === "Management") return false;
  if (role === "Admin") return true;
  if (role === "Programs" && pr.stage === 1) return true;
  if (role === "Procurement") return true;
  if (role === "Logistics" && pr.stage >= 2) return true;
  if (role === "Finance" && pr.stage >= 4) return true;
  return false;
}

export function KanbanView({ prs, onView, onEdit, userRole }: KanbanViewProps) {
  const stageRules = loadStageRules();
  const maxStage = stageRules[stageRules.length - 1]?.stage ?? 6;
  const t = useT();
  const { isEn } = useLang();

  void isEn;
  return (
    <div className="flex gap-4 overflow-x-auto pb-4 min-h-[500px]">
      {stageRules.map(rule => {
        const stagePRs = prs.filter(p => p.stage === rule.stage);
        const totalCost = stagePRs.reduce((s, p) => s + (p.costUSD || p.estCost), 0);
        return (
          <div key={rule.stage} className="flex-shrink-0 w-72 flex flex-col gap-2">
            {/* Column header */}
            <div className={`rounded-lg px-3 py-2.5 ${rule.color} text-white shadow-sm`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-sm leading-tight block">{rule.label}</span>
                  <span className="text-[10px] opacity-60 font-normal leading-tight">Stage {rule.stage}</span>
                </div>
                <span className="text-xs bg-white/20 rounded-full px-2 py-0.5 font-mono font-bold shrink-0">{stagePRs.length}</span>
              </div>
              {stagePRs.length > 0 && (
                <p className="text-xs opacity-75 mt-0.5 font-mono">${totalCost.toLocaleString()}</p>
              )}
            </div>

            {/* Cards */}
            <div className="space-y-2 flex-1">
              {stagePRs.length === 0 && (
                <div className="border-2 border-dashed border-slate-200 rounded-lg h-20 flex items-center justify-center text-slate-300 text-xs">
                  {t("لا يوجد طلبات", "No PRs")}
                </div>
              )}
              {stagePRs.map(pr => {
                const late = isOverdue(pr, maxStage);
                const editable = canEdit(userRole, pr);
                return (
                  <div
                    key={pr.id}
                    className={`bg-white border rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow cursor-pointer ${late ? "border-red-200 bg-red-50/30" : "border-slate-200"}`}
                    onClick={() => onView(pr)}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="font-mono text-xs font-bold text-slate-600 leading-none mt-0.5">{pr.id}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {late && <AlertTriangle className="h-3 w-3 text-red-500" />}
                        {editable && onEdit ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 text-blue-400 hover:text-blue-600"
                            onClick={e => { e.stopPropagation(); onEdit(pr); }}
                            title={t("تعديل", "Edit")}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </Button>
                        ) : (
                          <Eye className="h-3 w-3 text-slate-300" />
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 leading-snug mb-2 line-clamp-2">{pr.desc}</p>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{pr.area}</span>
                      <span className="font-mono font-semibold text-slate-600">${(pr.costUSD || pr.estCost).toLocaleString()}</span>
                    </div>
                    {pr.donor && (
                      <div className="mt-1.5 text-xs text-slate-400 truncate">
                        <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-medium">{pr.donor}</span>
                      </div>
                    )}
                    {(pr.personProcurement || pr.personPrograms) && (
                      <div className="mt-1.5 text-xs text-slate-400 truncate">
                        👤 {pr.personProcurement || pr.personPrograms}
                      </div>
                    )}
                    {late && (
                      <div className="mt-1.5 text-xs text-red-500 font-medium">
                        ⏰ {t("تجاوز", "Past")} {pr.reqDelivery}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
