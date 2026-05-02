import { useState, useMemo } from "react";
import { PR } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Edit, Eye, Search, X, AlertTriangle } from "lucide-react";

interface PRsTableProps {
  prs: PR[];
  userRole: string;
  onEdit?: (pr: PR) => void;
}

const STAGE_LABELS = ["إنشاء", "استلام", "إعداد PO", "قيد التسليم", "تم التسليم", "مكتمل"];
const STAGE_COLORS: Record<number, string> = {
  1: "bg-slate-100 text-slate-700 border-slate-300",
  2: "bg-blue-100 text-blue-800 border-blue-200",
  3: "bg-indigo-100 text-indigo-800 border-indigo-200",
  4: "bg-orange-100 text-orange-800 border-orange-200",
  5: "bg-purple-100 text-purple-800 border-purple-200",
  6: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

function canEdit(userRole: string, pr: PR): boolean {
  if (userRole === "Admin") return true;
  if (userRole === "Programs" && pr.stage === 1) return true;
  if (userRole === "Procurement") return true;
  if (userRole === "Logistics" && pr.stage >= 2) return true;
  if (userRole === "Finance" && pr.stage >= 4) return true;
  return false;
}

function isOverdue(pr: PR): boolean {
  if (pr.stage === 6 || pr.actualDel) return false;
  if (!pr.reqDelivery) return false;
  return new Date(pr.reqDelivery) < new Date();
}

export function PRsTable({ prs, userRole, onEdit }: PRsTableProps) {
  const [search, setSearch] = useState("");
  const [filterDonor, setFilterDonor] = useState("الكل");
  const [filterStage, setFilterStage] = useState("الكل");

  const donors = useMemo(() => ["الكل", ...Array.from(new Set(prs.map(p => p.donor)))], [prs]);

  const filtered = useMemo(() => {
    let list = prs;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(pr =>
        pr.id.toLowerCase().includes(q) ||
        pr.desc.toLowerCase().includes(q) ||
        pr.requestor.toLowerCase().includes(q) ||
        pr.center.toLowerCase().includes(q) ||
        (pr.supplier || "").toLowerCase().includes(q)
      );
    }
    if (filterDonor !== "الكل") list = list.filter(pr => pr.donor === filterDonor);
    if (filterStage !== "الكل") list = list.filter(pr => pr.stage === Number(filterStage));
    return list;
  }, [prs, search, filterDonor, filterStage]);

  const overdueCount = prs.filter(isOverdue).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <Input
            placeholder="بحث بالرقم، الوصف، المورد..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pr-9 text-right"
            data-testid="input-search-prs"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <select
          value={filterDonor}
          onChange={e => setFilterDonor(e.target.value)}
          className="border border-slate-200 rounded-md px-3 py-2 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200 shrink-0"
          data-testid="select-filter-donor"
        >
          {donors.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select
          value={filterStage}
          onChange={e => setFilterStage(e.target.value)}
          className="border border-slate-200 rounded-md px-3 py-2 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200 shrink-0"
          data-testid="select-filter-stage"
        >
          <option value="الكل">كل المراحل</option>
          {[1,2,3,4,5,6].map(s => <option key={s} value={s}>المرحلة {s} — {STAGE_LABELS[s-1]}</option>)}
        </select>
        <div className="flex items-center gap-2 shrink-0 text-sm text-slate-500">
          <span className="font-mono font-bold text-slate-700">{filtered.length}</span> طلب
          {overdueCount > 0 && (
            <span className="flex items-center gap-1 text-red-600 font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              {overdueCount} متأخر
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">الرقم</TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">التاريخ</TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">المانح / البند</TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">الوصف</TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">التكلفة</TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">المرحلة</TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">الحالة</TableHead>
              <TableHead className="text-center font-bold text-slate-600 text-xs uppercase tracking-wide w-16">تعديل</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(pr => {
              const late = isOverdue(pr);
              return (
                <TableRow
                  key={pr.id}
                  className={`transition-colors ${late ? "bg-red-50/40 hover:bg-red-50" : "hover:bg-slate-50/60"}`}
                  data-testid={`row-pr-${pr.id}`}
                >
                  <TableCell className="font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {late && <AlertTriangle className="h-3 w-3 text-red-500 shrink-0" />}
                      {pr.id}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-500 whitespace-nowrap">{pr.date}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-semibold text-slate-800">{pr.donor}</span>
                      <span className="text-xs text-slate-400 font-mono">{pr.code}</span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[200px]">
                    <p className="text-sm text-slate-700 truncate" title={pr.desc}>{pr.desc}</p>
                    {pr.center && <p className="text-xs text-slate-400 mt-0.5">{pr.area} — {pr.center}</p>}
                  </TableCell>
                  <TableCell className="font-mono text-sm font-semibold text-slate-800 whitespace-nowrap">
                    ${(pr.costUSD || pr.estCost).toLocaleString()}
                    {pr.costUSD && pr.costUSD !== pr.estCost && (
                      <span className="block text-xs text-slate-400 font-normal">تقدير: ${pr.estCost.toLocaleString()}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`${STAGE_COLORS[pr.stage]} border text-xs whitespace-nowrap font-semibold`}>
                      {pr.stage} · {STAGE_LABELS[pr.stage - 1]}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-[160px]">
                    {pr.procSt && (
                      <p className="text-xs text-slate-600 truncate font-medium" title={pr.procSt}>{pr.procSt}</p>
                    )}
                    {pr.finSt && (
                      <p className="text-xs text-slate-400 mt-0.5 truncate" title={pr.finSt}>{pr.finSt}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {onEdit && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEdit(pr)}
                        className={canEdit(userRole, pr) ? "text-blue-500 hover:text-blue-700 hover:bg-blue-50" : "text-slate-300 hover:text-slate-500 hover:bg-slate-50"}
                        data-testid={`btn-edit-pr-${pr.id}`}
                        title={canEdit(userRole, pr) ? "تعديل" : "عرض"}
                      >
                        {canEdit(userRole, pr) ? <Edit className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-slate-400 text-sm">
                  {search || filterDonor !== "الكل" || filterStage !== "الكل"
                    ? "لا توجد نتائج مطابقة للبحث"
                    : "لا يوجد طلبات متاحة"}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
