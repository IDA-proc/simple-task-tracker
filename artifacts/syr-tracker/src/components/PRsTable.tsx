import { useState, useMemo, useEffect } from "react";
import { useLang, useT } from "@/i18n/LanguageContext";
import { PR, loadStageRules, loadDeptStaff, loadProcThresholds } from "@/data/initialData";
import { exportPRsData } from "@/utils/excelIO";
import { formatDate } from "@/utils/formatDate";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Edit, Eye, Search, X, AlertTriangle, UserCircle,
  ChevronUp, ChevronDown, ChevronsUpDown, Filter, Download, SlidersHorizontal,
  TrendingUp, Calendar, ShieldCheck,
} from "lucide-react";

export interface BudgetOverrunInfo {
  committed: number;   // sum of estCost for all PRs on this budget line
  available: number;   // total - spent
  overBy: number;      // committed - available  (> 0 means overrun)
}

interface PRsTableProps {
  prs: PR[];
  userRole: string;
  onEdit?: (pr: PR) => void;
  onView?: (pr: PR) => void;
  /** Map of "donor||code" → overrun info. Only keys that are actually overrun are present. */
  budgetOverrun?: Record<string, BudgetOverrunInfo>;
}

type SortCol = "id" | "date" | "estCost" | "stage" | "reqDelivery";
type SortDir = "asc" | "desc";

const DEPT_COLORS: Record<string, string> = {
  programs:    "bg-blue-50 text-blue-700 border-blue-200",
  procurement: "bg-orange-50 text-orange-700 border-orange-200",
  logistics:   "bg-emerald-50 text-emerald-700 border-emerald-200",
  finance:     "bg-purple-50 text-purple-700 border-purple-200",
};
const DEPT_LABELS: Record<string, string> = {
  programs: "Prog", procurement: "Proc", logistics: "Log", finance: "Fin",
};

function canEdit(userRole: string, pr: PR): boolean {
  if (userRole === "Management") return false;
  if (userRole === "Admin") return true;
  if (userRole === "Programs" && pr.stage === 1) return true;
  if (userRole === "Procurement") return true;
  if (userRole === "Logistics" && pr.stage >= 2) return true;
  if (userRole === "Finance" && pr.stage >= 4) return true;
  return false;
}

function isOverdue(pr: PR, maxStage: number): boolean {
  if (pr.stage === maxStage || pr.actualDel) return false;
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

function SortIcon({ col, sortCol, sortDir }: { col: SortCol; sortCol: SortCol | null; sortDir: SortDir }) {
  if (sortCol !== col) return <ChevronsUpDown className="h-3 w-3 opacity-30 inline-block mr-1" />;
  return sortDir === "asc"
    ? <ChevronUp className="h-3 w-3 text-blue-600 inline-block mr-1" />
    : <ChevronDown className="h-3 w-3 text-blue-600 inline-block mr-1" />;
}

const FILTER_KEY = "syr_prs_filters_v2";
function loadF(): Record<string, unknown> {
  try { return JSON.parse(localStorage.getItem(FILTER_KEY) || "{}") || {}; } catch { return {}; }
}

export function PRsTable({ prs, userRole, onEdit, onView, budgetOverrun = {} }: PRsTableProps) {
  const t = useT();
  const { isEn } = useLang();
  const [search,        setSearch]        = useState<string> (() => String(loadF().search        ?? ""));
  const [filterDonor,   setFilterDonor]   = useState<string> (() => String(loadF().filterDonor   ?? "الكل"));
  const [filterStage,   setFilterStage]   = useState<string> (() => String(loadF().filterStage   ?? "الكل"));
  const [filterArea,    setFilterArea]    = useState<string> (() => String(loadF().filterArea    ?? "الكل"));
  const [filterPerson,  setFilterPerson]  = useState<string> (() => String(loadF().filterPerson  ?? "الكل"));
  const [filterMethod,  setFilterMethod]  = useState<string> (() => String(loadF().filterMethod  ?? "الكل"));
  const [filterOverdue, setFilterOverdue] = useState<boolean>(() => Boolean(loadF().filterOverdue ?? false));
  const [filterOverrun, setFilterOverrun] = useState<boolean>(() => Boolean(loadF().filterOverrun ?? false));
  const [filterDateFrom,setFilterDateFrom]= useState<string> (() => String(loadF().filterDateFrom ?? ""));
  const [filterDateTo,  setFilterDateTo]  = useState<string> (() => String(loadF().filterDateTo   ?? ""));
  const [showFilters,   setShowFilters]   = useState(false);
  const [sortCol, setSortCol] = useState<SortCol | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  useEffect(() => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify({
        search, filterDonor, filterStage, filterArea, filterPerson,
        filterMethod, filterOverdue, filterOverrun, filterDateFrom, filterDateTo,
      }));
    } catch {}
  }, [search, filterDonor, filterStage, filterArea, filterPerson, filterMethod, filterOverdue, filterOverrun, filterDateFrom, filterDateTo]);

  const stageRules = loadStageRules();
  const maxStage = stageRules[stageRules.length - 1]?.stage ?? 6;

  const donors  = useMemo(() => ["الكل", ...Array.from(new Set(prs.map(p => p.donor)))], [prs]);
  const areas   = useMemo(() => ["الكل", ...Array.from(new Set(prs.map(p => p.area).filter(Boolean)))], [prs]);
  const methods = useMemo(() => {
    const fromPRs = Array.from(new Set(prs.map(p => p.procurementMethod).filter(Boolean))) as string[];
    const fromSettings = loadProcThresholds().map(t => t.name);
    const all = Array.from(new Set([...fromSettings, ...fromPRs]));
    return ["الكل", ...all];
  }, [prs]);
  const persons = useMemo(() => {
    const all = new Set<string>();
    prs.forEach(p => {
      if (p.personPrograms)    all.add(p.personPrograms);
      if (p.personProcurement) all.add(p.personProcurement);
      if (p.personLogistics)   all.add(p.personLogistics);
      if (p.personFinance)     all.add(p.personFinance);
    });
    return ["الكل", ...Array.from(all)];
  }, [prs]);

  const handleSort = (col: SortCol) => {
    if (sortCol === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortCol(col); setSortDir("asc"); }
  };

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
    if (filterDonor  !== "الكل") list = list.filter(pr => pr.donor === filterDonor);
    if (filterStage  !== "الكل") list = list.filter(pr => pr.stage === Number(filterStage));
    if (filterArea   !== "الكل") list = list.filter(pr => pr.area  === filterArea);
    if (filterMethod !== "الكل") list = list.filter(pr => pr.procurementMethod === filterMethod);
    if (filterPerson !== "الكل") list = list.filter(pr =>
      pr.personPrograms === filterPerson ||
      pr.personProcurement === filterPerson ||
      pr.personLogistics === filterPerson ||
      pr.personFinance === filterPerson
    );
    if (filterOverdue) list = list.filter(pr => isOverdue(pr, maxStage));
    if (filterOverrun) list = list.filter(pr => (`${pr.donor}||${pr.code}`) in budgetOverrun);
    if (filterDateFrom) {
      const from = new Date(filterDateFrom);
      list = list.filter(pr => { const d = new Date(pr.date); return !isNaN(d.getTime()) && d >= from; });
    }
    if (filterDateTo) {
      const to = new Date(filterDateTo);
      to.setHours(23, 59, 59, 999);
      list = list.filter(pr => { const d = new Date(pr.date); return !isNaN(d.getTime()) && d <= to; });
    }

    if (sortCol) {
      list = [...list].sort((a, b) => {
        let av: string | number = "";
        let bv: string | number = "";
        if (sortCol === "id")          { av = a.id;          bv = b.id; }
        if (sortCol === "date")        { av = a.date;        bv = b.date; }
        if (sortCol === "estCost")     { av = a.costUSD ?? a.estCost; bv = b.costUSD ?? b.estCost; }
        if (sortCol === "stage")       { av = a.stage;       bv = b.stage; }
        if (sortCol === "reqDelivery") { av = a.reqDelivery || ""; bv = b.reqDelivery || ""; }
        if (typeof av === "number" && typeof bv === "number") return sortDir === "asc" ? av - bv : bv - av;
        return sortDir === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      });
    }
    return list;
  }, [prs, search, filterDonor, filterStage, filterArea, filterPerson, filterMethod, filterOverdue, filterOverrun, filterDateFrom, filterDateTo, sortCol, sortDir, maxStage]);

  const overdueCount  = prs.filter(pr => isOverdue(pr, maxStage)).length;
  const overrunCount  = prs.filter(pr => (`${pr.donor}||${pr.code}`) in budgetOverrun).length;
  const activeFilters = [filterDonor, filterStage, filterArea, filterPerson, filterMethod].filter(f => f !== "الكل").length
    + (filterOverdue ? 1 : 0) + (filterOverrun ? 1 : 0)
    + (filterDateFrom || filterDateTo ? 1 : 0);

  // Unique overrun budget lines visible to this list
  const overrunLines = useMemo(() => {
    const seen = new Set<string>();
    const lines: Array<{ key: string; donor: string; code: string } & BudgetOverrunInfo> = [];
    for (const pr of prs) {
      const key = `${pr.donor}||${pr.code}`;
      if (!seen.has(key) && key in budgetOverrun) {
        seen.add(key);
        lines.push({ key, donor: pr.donor, code: pr.code, ...budgetOverrun[key] });
      }
    }
    return lines;
  }, [prs, budgetOverrun]);

  const stageLabel = (stage: number) => stageRules.find(r => r.stage === stage)?.label ?? `${t("مرحلة", "Stage")} ${stage}`;
  const stageColor = (stage: number) => {
    const rule = stageRules.find(r => r.stage === stage);
    if (!rule) return "bg-slate-100 text-slate-700 border-slate-300";
    const map: Record<string, string> = {
      "bg-slate-400": "bg-slate-100 text-slate-700 border-slate-300",
      "bg-blue-500": "bg-blue-100 text-blue-800 border-blue-200",
      "bg-indigo-500": "bg-indigo-100 text-indigo-800 border-indigo-200",
      "bg-violet-500": "bg-violet-100 text-violet-800 border-violet-200",
      "bg-orange-500": "bg-orange-100 text-orange-800 border-orange-200",
      "bg-purple-500": "bg-purple-100 text-purple-800 border-purple-200",
      "bg-emerald-500": "bg-emerald-100 text-emerald-800 border-emerald-200",
      "bg-teal-500": "bg-teal-100 text-teal-800 border-teal-200",
      "bg-pink-500": "bg-pink-100 text-pink-800 border-pink-200",
      "bg-red-500": "bg-red-100 text-red-800 border-red-200",
    };
    return map[rule.color] ?? "bg-slate-100 text-slate-700 border-slate-300";
  };

  return (
    <div className="space-y-3">

      {/* ── Budget overrun banner ── */}
      {overrunLines.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
            <TrendingUp className="h-4 w-4 shrink-0" />
            {t("تجاوز الميزانية —", "Budget Overrun —")} {overrunLines.length} {t(overrunLines.length === 1 ? "بند" : "بنود", overrunLines.length === 1 ? "line" : "lines")}
          </div>
          <div className="grid gap-1.5">
            {overrunLines.map(l => (
              <div key={l.key} className="flex items-center gap-3 text-xs bg-white/70 border border-red-100 rounded-lg px-3 py-2">
                <span className="font-bold text-slate-700">{l.donor}</span>
                <span className="font-mono text-slate-500">{l.code}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">{t("ملتزم:", "Committed:")} <span className="font-mono font-semibold text-red-700">${l.committed.toLocaleString()}</span></span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">{t("متاح:", "Avail:")} <span className="font-mono font-semibold text-slate-700">${l.available.toLocaleString()}</span></span>
                <span className="mr-auto bg-red-100 text-red-700 font-bold font-mono px-2 py-0.5 rounded-full text-xs">
                  +${l.overBy.toLocaleString()} {t("زيادة", "over")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Search + action row ── */}
      <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <Input
            placeholder={t("بحث بالرقم، الوصف، المورد، الموظف...", "Search by ID, description, supplier, staff...")}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={isEn ? "pl-9" : "pr-9 text-right"}
            data-testid="input-search-prs"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowFilters(v => !v)}
          className={`gap-1.5 shrink-0 ${activeFilters > 0 ? "border-blue-400 text-blue-700 bg-blue-50" : ""}`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {t("فلاتر", "Filters")}
          {activeFilters > 0 && (
            <span className="bg-blue-600 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">{activeFilters}</span>
          )}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const stageLabels: Record<number, string> = {};
            stageRules.forEach(r => { stageLabels[r.stage] = r.label; });
            exportPRsData(filtered, { budgetOverrun, stageLabels });
          }}
          className="gap-1.5 shrink-0 text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          title={t("تصدير النتائج الحالية إلى Excel مع تنسيق كامل", "Export current results to Excel")}
        >
          <Download className="h-3.5 w-3.5" />
          {t("تصدير Excel", "Export Excel")}
        </Button>

        <div className="flex items-center gap-2 shrink-0 text-sm text-slate-500 flex-wrap">
          <span className="font-mono font-bold text-slate-700">{filtered.length}</span> {t("طلب", "PRs")}
          {overdueCount > 0 && (
            <span className="flex items-center gap-1 text-red-600 font-medium">
              <AlertTriangle className="h-3.5 w-3.5" />
              {overdueCount} {t("متأخر", "overdue")}
            </span>
          )}
          {overrunCount > 0 && (
            <span className="flex items-center gap-1 text-red-700 font-medium">
              <TrendingUp className="h-3.5 w-3.5" />
              {overrunCount} {t("تجاوز ميزانية", "over budget")}
            </span>
          )}
        </div>
      </div>

      {/* ── Expanded filter panel ── */}
      {showFilters && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5" /> {t("فلاتر متقدمة", "Advanced Filters")}
            </p>
            {activeFilters > 0 && (
              <button
                onClick={() => {
                  setFilterDonor("الكل"); setFilterStage("الكل"); setFilterArea("الكل");
                  setFilterPerson("الكل"); setFilterMethod("الكل");
                  setFilterOverdue(false); setFilterOverrun(false);
                  setFilterDateFrom(""); setFilterDateTo("");
                }}
                className="text-xs text-red-500 hover:text-red-700 font-medium"
              >
                {t("مسح الكل", "Clear All")}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">المانح <span className="font-normal opacity-60">Donor</span></label>
              <select value={filterDonor} onChange={e => setFilterDonor(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
                data-testid="select-filter-donor"
              >
                {donors.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">المرحلة <span className="font-normal opacity-60">Stage</span></label>
              <select value={filterStage} onChange={e => setFilterStage(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
                data-testid="select-filter-stage"
              >
                <option value="الكل">كل المراحل</option>
                {stageRules.map(r => <option key={r.stage} value={r.stage}>م{r.stage} — {r.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">المنطقة <span className="font-normal opacity-60">Area</span></label>
              <select value={filterArea} onChange={e => setFilterArea(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                {areas.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">الموظف المسؤول <span className="font-normal opacity-60">Staff</span></label>
              <select value={filterPerson} onChange={e => setFilterPerson(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                {persons.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">عتبة الشراء <span className="font-normal opacity-60">Proc. Method</span></label>
              <select value={filterMethod} onChange={e => setFilterMethod(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-200"
              >
                {methods.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          {/* Date range row */}
          <div className="flex flex-wrap items-end gap-3 border-t border-slate-200 pt-3">
            <div className="flex flex-col gap-1.5 shrink-0 self-center">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Calendar className="h-3.5 w-3.5" />
                نطاق التاريخ
              </div>
              <div className="flex gap-1">
                {([
                  { label: "هذا الشهر", fn: () => { const n = new Date(); const y = n.getFullYear(); const m = String(n.getMonth()+1).padStart(2,"0"); setFilterDateFrom(`${y}-${m}-01`); setFilterDateTo(`${y}-${m}-${String(new Date(y,n.getMonth()+1,0).getDate()).padStart(2,"0")}`); } },
                  { label: "الشهر الماضي", fn: () => { const n = new Date(); const d = new Date(n.getFullYear(), n.getMonth()-1, 1); const y = d.getFullYear(); const m = String(d.getMonth()+1).padStart(2,"0"); setFilterDateFrom(`${y}-${m}-01`); setFilterDateTo(`${y}-${m}-${String(new Date(y,d.getMonth()+1,0).getDate()).padStart(2,"0")}`); } },
                  { label: "هذا الربع", fn: () => { const n = new Date(); const q = Math.floor(n.getMonth()/3); const y = n.getFullYear(); const ms = q*3; const me = ms+2; const lastDay = new Date(y,me+1,0).getDate(); setFilterDateFrom(`${y}-${String(ms+1).padStart(2,"0")}-01`); setFilterDateTo(`${y}-${String(me+1).padStart(2,"0")}-${String(lastDay).padStart(2,"0")}`); } },
                ] as {label:string; fn:()=>void}[]).map(({label,fn}) => (
                  <button key={label} onClick={fn}
                    className="text-xs px-2 py-0.5 rounded-full border border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">من</label>
              <input
                type="date"
                value={filterDateFrom}
                onChange={e => setFilterDateFrom(e.target.value)}
                max={filterDateTo || undefined}
                className="border border-slate-200 rounded-md px-2 py-1.5 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">إلى</label>
              <input
                type="date"
                value={filterDateTo}
                onChange={e => setFilterDateTo(e.target.value)}
                min={filterDateFrom || undefined}
                className="border border-slate-200 rounded-md px-2 py-1.5 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
            {(filterDateFrom || filterDateTo) && (
              <button
                onClick={() => { setFilterDateFrom(""); setFilterDateTo(""); }}
                className="self-end pb-1.5 text-xs text-slate-400 hover:text-red-500 flex items-center gap-1"
              >
                <X className="h-3 w-3" /> مسح التاريخ
              </button>
            )}
            {filterDateFrom && filterDateTo && (
              <span className="self-end pb-2 text-xs text-blue-600 font-medium">
                {filtered.length} طلب في هذه الفترة
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 cursor-pointer w-fit">
              <input
                type="checkbox"
                checked={filterOverdue}
                onChange={e => setFilterOverdue(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-red-600"
              />
              <span className="text-sm text-slate-600 font-medium">{t("المتأخرات فقط", "Overdue only")}</span>
              {overdueCount > 0 && <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full font-bold">{overdueCount}</span>}
            </label>
            {Object.keys(budgetOverrun).length > 0 && (
              <label className="flex items-center gap-2 cursor-pointer w-fit">
                <input
                  type="checkbox"
                  checked={filterOverrun}
                  onChange={e => setFilterOverrun(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-red-700"
                />
                <span className="text-sm text-slate-600 font-medium">{t("تجاوز الميزانية فقط", "Over budget only")}</span>
                {overrunCount > 0 && <span className="text-xs bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full font-bold">{overrunCount}</span>}
              </label>
            )}
          </div>
        </div>
      )}

      {/* ── Table ── */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead
                className="text-right font-bold text-slate-600 text-xs cursor-pointer hover:bg-slate-100 select-none"
                onClick={() => handleSort("id")}
              >
                <div>الرقم <SortIcon col="id" sortCol={sortCol} sortDir={sortDir} /><span className="block text-[9px] font-normal opacity-50 tracking-normal normal-case">PR No.</span></div>
              </TableHead>
              <TableHead
                className="text-right font-bold text-slate-600 text-xs cursor-pointer hover:bg-slate-100 select-none"
                onClick={() => handleSort("date")}
              >
                <div>التاريخ <SortIcon col="date" sortCol={sortCol} sortDir={sortDir} /><span className="block text-[9px] font-normal opacity-50 tracking-normal normal-case">Date</span></div>
              </TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs">
                <div>المانح / البند<span className="block text-[9px] font-normal opacity-50 tracking-normal">Donor / Code</span></div>
              </TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs">
                <div>الوصف<span className="block text-[9px] font-normal opacity-50 tracking-normal">Description</span></div>
              </TableHead>
              <TableHead
                className="text-right font-bold text-slate-600 text-xs cursor-pointer hover:bg-slate-100 select-none"
                onClick={() => handleSort("estCost")}
              >
                <div>التكلفة <SortIcon col="estCost" sortCol={sortCol} sortDir={sortDir} /><span className="block text-[9px] font-normal opacity-50 tracking-normal normal-case">Cost (USD)</span></div>
              </TableHead>
              <TableHead
                className="text-right font-bold text-slate-600 text-xs cursor-pointer hover:bg-slate-100 select-none"
                onClick={() => handleSort("stage")}
              >
                <div>المرحلة <SortIcon col="stage" sortCol={sortCol} sortDir={sortDir} /><span className="block text-[9px] font-normal opacity-50 tracking-normal normal-case">Stage</span></div>
              </TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs">
                <div><span className="flex items-center gap-1"><UserCircle className="h-3.5 w-3.5" />المسؤولون</span><span className="block text-[9px] font-normal opacity-50 tracking-normal">Team</span></div>
              </TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs">
                <div>عتبة الشراء<span className="block text-[9px] font-normal opacity-50 tracking-normal">Proc. Method</span></div>
              </TableHead>
              <TableHead className="text-right font-bold text-slate-600 text-xs">
                <div>الحالة<span className="block text-[9px] font-normal opacity-50 tracking-normal">Status</span></div>
              </TableHead>
              <TableHead className="text-center font-bold text-slate-600 text-xs w-36">
                <div>إجراء<span className="block text-[9px] font-normal opacity-50 tracking-normal">Action</span></div>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(pr => {
              const late = isOverdue(pr, maxStage);
              const editable = canEdit(userRole, pr);
              const hasPersons = pr.personPrograms || pr.personProcurement || pr.personLogistics || pr.personFinance;
              const overrun = budgetOverrun[`${pr.donor}||${pr.code}`];
              return (
                <TableRow
                  key={pr.id}
                  className={`transition-colors cursor-pointer ${
                    overrun ? "bg-red-50/30 hover:bg-red-50" :
                    late    ? "bg-orange-50/30 hover:bg-orange-50" :
                              "hover:bg-blue-50/40"
                  }`}
                  data-testid={`row-pr-${pr.id}`}
                  onClick={() => onView && onView(pr)}
                >
                  <TableCell className="font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {overrun && (
                        <span title={`تجاوز الميزانية: ملتزم $${overrun.committed.toLocaleString()} من متاح $${overrun.available.toLocaleString()}`}>
                          <TrendingUp className="h-3 w-3 text-red-500 shrink-0" />
                        </span>
                      )}
                      {late && <span title={t("متأخر عن موعد التسليم", "Overdue delivery")}><AlertTriangle className="h-3 w-3 text-orange-500 shrink-0" /></span>}
                      {pr.id}
                    </div>
                    {/* Signature path indicator */}
                    {pr.signatures && pr.signatures.length > 0 && pr.issuanceStatus === 'submitted' && (
                      <div className="flex items-center gap-0.5 mt-0.5" title={`موقَّع من ${pr.signatures.length} موقِّع`}>
                        <ShieldCheck className="h-3 w-3 text-emerald-500 shrink-0" />
                        <span className="text-[10px] text-emerald-600 font-normal font-sans">{t("موقَّع", "Signed")}</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-500 whitespace-nowrap">{formatDate(pr.date)}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-semibold text-slate-800">{pr.donor}</span>
                      <span className="text-xs text-slate-400 font-mono">{pr.code}</span>
                      {overrun && (
                        <span className="text-xs text-red-600 font-semibold">
                          ملتزم ${overrun.committed.toLocaleString()} / متاح ${overrun.available.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[180px]">
                    <p className="text-sm text-slate-700 truncate" title={pr.desc}>{pr.desc}</p>
                    {pr.center && <p className="text-xs text-slate-400 mt-0.5">{pr.area} — {pr.center}</p>}
                  </TableCell>
                  <TableCell className="font-mono text-sm font-semibold whitespace-nowrap">
                    <span className={overrun ? "text-red-700" : "text-slate-800"}>
                      ${(pr.costUSD || pr.estCost).toLocaleString()}
                    </span>
                    {pr.costUSD && pr.costUSD !== pr.estCost && (
                      <span className="block text-xs text-slate-400 font-normal">تقدير: ${pr.estCost.toLocaleString()}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`${stageColor(pr.stage)} border text-xs whitespace-nowrap font-semibold`}>
                      {pr.stage} · {stageLabel(pr.stage)}
                    </Badge>
                  </TableCell>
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
                  <TableCell>
                    {pr.procurementMethod
                      ? <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 whitespace-nowrap">{pr.procurementMethod}</span>
                      : <span className="text-xs text-slate-300">—</span>
                    }
                  </TableCell>
                  <TableCell className="max-w-[140px]">
                    {pr.procSt && <p className="text-xs text-slate-600 truncate font-medium" title={pr.procSt}>{pr.procSt}</p>}
                    {pr.finSt  && <p className="text-xs text-slate-400 mt-0.5 truncate" title={pr.finSt}>{pr.finSt}</p>}
                  </TableCell>
                  <TableCell className="text-center" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      {onView && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={e => { e.stopPropagation(); onView(pr); }}
                          className="h-7 px-2 text-xs gap-1 text-slate-600 border-slate-300 hover:bg-slate-100 hover:text-slate-800"
                          data-testid={`btn-view-pr-${pr.id}`}
                        >
                          <Eye className="h-3 w-3" />
                          {t("تفاصيل", "Details")}
                        </Button>
                      )}
                      {onEdit && editable && (
                        <Button
                          size="sm"
                          onClick={e => { e.stopPropagation(); onEdit(pr); }}
                          className="h-7 px-2 text-xs gap-1 bg-blue-600 hover:bg-blue-700 text-white"
                          data-testid={`btn-edit-pr-${pr.id}`}
                        >
                          <Edit className="h-3 w-3" />
                          {t("تعديل", "Edit")}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="h-32 text-center text-slate-400 text-sm">
                  {search || activeFilters > 0
                    ? t("لا توجد نتائج مطابقة للبحث أو الفلاتر المحددة", "No results match your search or filters")
                    : t("لا يوجد طلبات متاحة", "No PRs available")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
