import { useState, useMemo } from "react";
import { PR, loadStageRules } from "@/data/initialData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Edit, Eye, Search, X, AlertTriangle, UserCircle } from "lucide-react";

interface PRsTableProps {
  prs: PR[];
  userRole: string;
  onEdit?: (pr: PR) => void;
}

const STAGE_COLORS: Record<number, string> = {
  1: "bg-slate-100 text-slate-700 border-slate-300",
  2: "bg-blue-100 text-blue-800 border-blue-200",
  3: "bg-indigo-100 text-indigo-800 border-indigo-200",
  4: "bg-orange-100 text-orange-800 border-orange-200",
  5: "bg-purple-100 text-purple-800 border-purple-200",
  6: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

const DEPT_COLORS: Record<string, string> = {
  programs:    "bg-blue-50 text-blue-700 border-blue-200",
  procurement: "bg-orange-50 text-orange-700 border-orange-200",
  logistics:   "bg-emerald-50 text-emerald-700 border-emerald-200",
  finance:     "bg-purple-50 text-purple-700 border-purple-200",
};

const DEPT_LABELS: Record<string, string> = {
  programs: "بر", procurement: "مش", logistics: "لو", finance: "ما",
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

function PersonBadge({ name, dept }: { name: string; dept: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded border font-medium ${DEPT_COLORS[dept]}`}>
      <span className="font-bold opacity-60">{DEPT_LABELS[dept]}</span>
      <span>{name}</span>
    </span>
  );
}

export function PRsTable({ prs, userRole, onEdit }: PRsTableProps) {
  const [search, setSearch] = useState("");
  const [filterDonor, setFilterDonor] = useState("الكل");
  const [filterStage, setFilterStage] = useState("الكل");

  const stageRules = loadStageRules();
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
        (pr.supplier || "").toLowerCase().includes(q) ||
        (pr.personPrograms || "").toLowerCase().includes(q) ||
        (pr.personProcurement || "").toLowerCase().includes(q) ||
        (pr.personLogistics || "").toLowerCase().includes(q) ||
        (pr.personFinance || "").toLowerCase().includes(q)
      );
    }
    if (filterDonor !== "الكل") list = list.filter(pr => pr.donor === filterDonor);
    if (filterStage !== "الكل") list = list.filter(pr => pr.stage === Number(filterStage));
    return list;
  }, [prs, search, filterDonor, filterStage]);

  const overdueCount = prs.filter(isOverdue).length;

  const stageLabel = (stage: number) =>
    stageRules.find(r => r.stage === stage)?.label ?? `مرحلة ${stage}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <Input
            placeholder="بحث بالرقم، الوصف، المورد، الموظف..."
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
          {stageRules.map(r => <option key={r.stage} value={r.stage}>المرحلة {r.stage} — {r.label}</option>)}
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
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">
                <span className="flex items-center gap-1"><UserCircle className="h-3.5 w-3.5" />المسؤولون</span>
              </TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs uppercase tracking-wide">الحالة</TableHead>
              <TableHead className="text-center font-bold text-slate-600 text-xs uppercase tracking-wide w-16">تعديل</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(pr => {
              const late = isOverdue(pr);
              const stageColor = STAGE_COLORS[pr.stage] ?? "bg-slate-100 text-slate-700 border-slate-300";
              const hasPersons = pr.personPrograms || pr.personProcurement || pr.personLogistics || pr.personFinance;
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
                  <TableCell className="max-w-[180px]">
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
                    <Badge variant="outline" className={`${stageColor} border text-xs whitespace-nowrap font-semibold`}>
                      {pr.stage} · {stageLabel(pr.stage)}
                    </Badge>
                  </TableCell>

                  {/* Responsible persons */}
                  <TableCell className="min-w-[140px]">
                    {hasPersons ? (
                      <div className="flex flex-col gap-1">
                        {pr.personPrograms    && <PersonBadge name={pr.personPrograms}    dept="programs" />}
                        {pr.personProcurement && <PersonBadge name={pr.personProcurement} dept="procurement" />}
                        {pr.personLogistics   && <PersonBadge name={pr.personLogistics}   dept="logistics" />}
                        {pr.personFinance     && <PersonBadge name={pr.personFinance}     dept="finance" />}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </TableCell>

                  <TableCell className="max-w-[140px]">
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
                <TableCell colSpan={9} className="h-32 text-center text-slate-400 text-sm">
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
