import { useMemo, useState, useRef, useEffect } from "react";
import { useLang, useT } from "@/i18n/LanguageContext";
import { formatDate } from "@/utils/formatDate";
import { useStore, useAuth } from "@/data/store";
import { loadStageRules, isCashBlocked, DONORS } from "@/data/initialData";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  FileText, Wallet, AlertTriangle, TrendingUp, CheckCircle2,
  Clock, Search, X, Banknote, Maximize2, Minimize2,
} from "lucide-react";

function parseDate(d: string): Date | null {
  if (!d) return null;
  const p = new Date(d);
  return isNaN(p.getTime()) ? null : p;
}
function daysBetween(a: Date, b: Date) {
  return Math.floor((b.getTime() - a.getTime()) / 86400000);
}
function pct(part: number, total: number) {
  return total === 0 ? 0 : Math.min(100, Math.round((part / total) * 100));
}

const STAGE_COLORS: Record<string, string> = {
  blue:    "bg-blue-100 text-blue-800 border-blue-200",
  orange:  "bg-orange-100 text-orange-800 border-orange-200",
  amber:   "bg-amber-100 text-amber-800 border-amber-200",
  emerald: "bg-emerald-100 text-emerald-800 border-emerald-200",
  purple:  "bg-purple-100 text-purple-800 border-purple-200",
  slate:   "bg-slate-100 text-slate-700 border-slate-200",
  red:     "bg-red-100 text-red-800 border-red-200",
  green:   "bg-green-100 text-green-800 border-green-200",
};

export function SummaryView() {
  const t = useT();
  const { isEn } = useLang();
  const { state } = useStore();
  const { user } = useAuth();
  const { prs, budgetLines } = state;
  const stageRules = loadStageRules();
  const maxStage   = stageRules[stageRules.length - 1]?.stage ?? 6;
  const now        = new Date();
  const role       = user?.role || "";

  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // ── Aggregate KPIs ─────────────────────────────────────────────────────────
  const activePRs    = useMemo(() => prs.filter(p => p.stage < maxStage), [prs, maxStage]);
  const completedPRs = useMemo(() => prs.filter(p => p.stage === maxStage), [prs, maxStage]);

  const totalBudget = budgetLines.reduce((s, l) => s + l.total, 0);
  const baseSpent   = budgetLines.reduce((s, l) => s + l.spent, 0);
  const prPaid      = completedPRs.reduce((s, p) => s + (p.costUSD || 0), 0);
  const totalSpent  = baseSpent + prPaid;
  const committed   = activePRs.reduce((s, p) => s + (p.costUSD || p.estCost), 0);
  const available   = totalBudget - totalSpent - committed;
  const usedPct     = pct(totalSpent + committed, totalBudget);

  const overduePRs    = prs.filter(p => {
    if (p.stage === maxStage || p.actualDel) return false;
    const d = parseDate(p.reqDelivery);
    return d && d < now;
  });
  const cashBlocked   = prs.filter(p => isCashBlocked(p));

  // Budget overrun map
  const budgetOverrun = useMemo(() => {
    const comm: Record<string, number> = {};
    for (const pr of prs) {
      const k = `${pr.donor}||${pr.code}`;
      comm[k] = (comm[k] ?? 0) + pr.estCost;
    }
    const map: Record<string, boolean> = {};
    for (const line of budgetLines) {
      const k = `${line.donor}||${line.code}`;
      if ((comm[k] ?? 0) > line.total - line.spent) map[k] = true;
    }
    return map;
  }, [prs, budgetLines]);

  const overrunCount = prs.filter(p => budgetOverrun[`${p.donor}||${p.code}`]).length;

  // Donor bar data
  const donorData = DONORS.map(d => {
    const lines = budgetLines.filter(b => b.donor === d.name);
    if (!lines.length) return null;
    const dTotal = lines.reduce((s, l) => s + l.total, 0);
    const dBase  = lines.reduce((s, l) => s + l.spent, 0);
    const dPaid  = prs.filter(p => p.donor === d.name && p.stage === maxStage).reduce((s, p) => s + (p.costUSD || 0), 0);
    const dComm  = prs.filter(p => p.donor === d.name && p.stage < maxStage) .reduce((s, p) => s + (p.costUSD || p.estCost), 0);
    const dSpent = dBase + dPaid;
    const dAvail = dTotal - dSpent - dComm;
    return { name: d.name, total: dTotal, spent: dSpent, committed: dComm, available: dAvail, usedPct: pct(dSpent + dComm, dTotal) };
  }).filter((d): d is { name: string; total: number; spent: number; committed: number; available: number; usedPct: number; } => d !== null);

  // Filtered PR list
  const filteredPRs = useMemo(() => {
    if (!search.trim()) return prs;
    const q = search.toLowerCase();
    return prs.filter(p =>
      p.id.toLowerCase().includes(q) ||
      p.donor.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q) ||
      p.desc.toLowerCase().includes(q) ||
      p.area.toLowerCase().includes(q) ||
      (p.supplier || "").toLowerCase().includes(q) ||
      (p.requestor || "").toLowerCase().includes(q)
    );
  }, [prs, search]);

  const stageLabel = (stage: number) => stageRules.find(r => r.stage === stage)?.label ?? `${stage}`;
  const stageBadge = (stage: number) => {
    const rule = stageRules.find(r => r.stage === stage);
    return STAGE_COLORS[rule?.color ?? "slate"] ?? STAGE_COLORS.slate;
  };

  const isOverdue = (pr: typeof prs[0]) => {
    if (pr.stage === maxStage || pr.actualDel) return false;
    const d = parseDate(pr.reqDelivery);
    return !!(d && d < now);
  };

  const healthBar = (u: number) =>
    u >= 100 ? "bg-red-500" : u >= 85 ? "bg-orange-400" : u >= 60 ? "bg-amber-400" : "bg-emerald-500";

  // KPI cards definition
  const kpis = [
    {
      key: "total",
      label: "إجمالي الطلبات",
      labelEn: "Total PRs",
      value: prs.length,
      sub: `${activePRs.length} نشط · ${completedPRs.length} مكتمل`,
      subEn: `${activePRs.length} active · ${completedPRs.length} done`,
      icon: FileText,
      color: "text-blue-600",
      bg: "bg-blue-50",
      border: "border-r-blue-500",
    },
    {
      key: "budget",
      label: "الميزانية المتاحة",
      labelEn: "Available Budget",
      value: `$${available.toLocaleString()}`,
      sub: `${usedPct}% مستخدم من $${totalBudget.toLocaleString()}`,
      subEn: `${usedPct}% used of $${totalBudget.toLocaleString()}`,
      icon: Wallet,
      color: available < 0 ? "text-red-600" : "text-emerald-600",
      bg: available < 0 ? "bg-red-50" : "bg-emerald-50",
      border: available < 0 ? "border-r-red-500" : "border-r-emerald-500",
    },
    {
      key: "committed",
      label: "الالتزامات النشطة",
      labelEn: "Active Commitments",
      value: `$${committed.toLocaleString()}`,
      sub: `مصروف: $${totalSpent.toLocaleString()}`,
      subEn: `Spent: $${totalSpent.toLocaleString()}`,
      icon: TrendingUp,
      color: "text-purple-600",
      bg: "bg-purple-50",
      border: "border-r-purple-500",
    },
    {
      key: "overdue",
      label: "متأخرات التسليم",
      labelEn: "Overdue Deliveries",
      value: overduePRs.length,
      sub: overduePRs.length > 0 ? `أقدم: ${
        Math.max(...overduePRs.map(p => {
          const d = parseDate(p.reqDelivery);
          return d ? daysBetween(d, now) : 0;
        }))
      } يوم` : "لا يوجد",
      subEn: overduePRs.length > 0 ? `Oldest: ${
        Math.max(...overduePRs.map(p => {
          const d = parseDate(p.reqDelivery);
          return d ? daysBetween(d, now) : 0;
        }))
      } days` : "None",
      icon: Clock,
      color: overduePRs.length > 0 ? "text-red-600" : "text-slate-400",
      bg: overduePRs.length > 0 ? "bg-red-50" : "bg-slate-50",
      border: overduePRs.length > 0 ? "border-r-red-500" : "border-r-slate-300",
    },
    {
      key: "completed",
      label: "طلبات مكتملة",
      labelEn: "Completed PRs",
      value: completedPRs.length,
      sub: `قيمة: $${prPaid.toLocaleString()}`,
      subEn: `Value: $${prPaid.toLocaleString()}`,
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      border: "border-r-emerald-500",
    },
    {
      key: "overrun",
      label: "تجاوزات الميزانية",
      labelEn: "Budget Overruns",
      value: Object.values(budgetOverrun).filter(Boolean).length,
      sub: `${overrunCount} طلب على بنود متجاوِزة`,
      subEn: `${overrunCount} PRs on overrun lines`,
      icon: AlertTriangle,
      color: Object.values(budgetOverrun).some(Boolean) ? "text-red-600" : "text-slate-400",
      bg: Object.values(budgetOverrun).some(Boolean) ? "bg-red-50" : "bg-slate-50",
      border: Object.values(budgetOverrun).some(Boolean) ? "border-r-red-500" : "border-r-slate-300",
    },
  ];

  return (
    <div ref={containerRef} className={`space-y-6${isFullscreen ? " bg-white p-6 overflow-y-auto h-full" : ""}`}>
      {/* ── Page header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">{t("ملخص شامل", "Comprehensive Summary")}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {new Date().toLocaleDateString(isEn ? "en-GB" : "ar-SY", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            {" · "}{t("عرض للقراءة فقط — جميع الأدوار", "Read-only view — all roles")}
          </p>
        </div>
        <button
          onClick={() => {
            if (!document.fullscreenElement) containerRef.current?.requestFullscreen?.();
            else document.exitFullscreen?.();
          }}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors"
          title={t("ملء الشاشة", "Toggle fullscreen")}
        >
          {isFullscreen
            ? <><Minimize2 className="h-3.5 w-3.5" />{t("خروج", "Exit")}</>
            : <><Maximize2 className="h-3.5 w-3.5" />{t("ملء الشاشة", "Fullscreen")}</>
          }
        </button>
      </div>

      {/* ── Cash blocked urgent banner ── */}
      {cashBlocked.length > 0 && (role === "Admin" || role === "Management" || role === "Finance") && (
        <div className="bg-red-100 border-2 border-red-500 rounded-xl p-4 flex gap-3 items-start">
          <Banknote className="h-5 w-5 text-red-600 shrink-0 mt-0.5 animate-pulse" />
          <div className="flex-1">
            <p className="font-bold text-red-800 text-sm">{cashBlocked.length} {t("طلب متوقف — يحتاج توفر كاش قبل التنفيذ", "PRs blocked — need cash before execution")}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              {cashBlocked.map(p => (
                <span key={p.id} className="text-xs bg-white border border-red-200 rounded-full px-2.5 py-1 font-mono text-red-700 font-bold">
                  {p.id} — ${(p.costUSD || p.estCost).toLocaleString()}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map(({ key, label, labelEn, value, sub, subEn, icon: Icon, color, bg, border }) => (
          <Card key={key} className={`border-r-4 ${border} shadow-sm`}>
            <CardContent className="p-4">
              <div className={`${bg} w-8 h-8 rounded-lg flex items-center justify-center mb-2`}>
                <Icon className={`h-4 w-4 ${color}`} />
              </div>
              <div className="mb-1">
                <p className="text-xs text-slate-500 leading-tight">{isEn ? labelEn : label}</p>
              </div>
              <p className={`text-xl font-bold font-mono ${color}`}>{value}</p>
              <div className="mt-0.5 leading-tight">
                <p className="text-xs text-slate-400">{isEn ? subEn : sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Donor budget bars ── */}
      {donorData.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">{t("توزيع الميزانية حسب المانح", "Budget Distribution by Donor")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {donorData.map(d => (
              <div key={d.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-700 font-mono">{d.name}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    d.usedPct >= 100 ? "bg-red-100 text-red-700" :
                    d.usedPct >= 85  ? "bg-orange-100 text-orange-700" :
                    d.usedPct >= 60  ? "bg-amber-100 text-amber-700" :
                    "bg-emerald-100 text-emerald-700"
                  }`}>{d.usedPct}%</span>
                </div>
                <div className="h-3 w-full bg-slate-100 rounded-full flex overflow-hidden">
                  <div className="bg-red-500  transition-all duration-700" style={{ width: `${pct(d.spent, d.total)}%` }} />
                  <div className="bg-amber-400 transition-all duration-700" style={{ width: `${pct(d.committed, d.total)}%` }} />
                  <div className={`flex-1 ${healthBar(d.usedPct)}/20`} style={{ background: "#f0fdf4" }} />
                </div>
                <div className="flex justify-between text-xs text-slate-400 font-mono">
                  <span>{t("متاح:", "Avail:")} <span className={`font-bold ${d.available < 0 ? "text-red-600" : "text-emerald-700"}`}>${d.available.toLocaleString()}</span></span>
                  <span>${d.total.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-5 mt-3 text-xs text-slate-500 border-t border-slate-100 pt-3">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" />{t("مصروف", "Spent")}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />{t("التزامات", "Committed")}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-200 inline-block" />{t("متاح", "Available")}</span>
          </div>
        </div>
      )}

      {/* ── PR full table ── */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        {/* Table header bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 bg-slate-50">
          <h3 className="font-bold text-slate-700 text-sm">{t("جميع طلبات الشراء", "All Purchase Requests")}</h3>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={t("بحث...", "Search...")}
                className="h-8 pr-8 text-sm w-52"
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute left-2 top-1/2 -translate-y-1/2">
                  <X className="h-3.5 w-3.5 text-slate-400" />
                </button>
              )}
            </div>
            <span className="text-xs text-slate-400 font-mono whitespace-nowrap">{filteredPRs.length} {t("طلب", "PRs")}</span>
          </div>
        </div>

        {/* Scrollable table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[1800px]">
            <thead>
              <tr className="bg-slate-800 text-white text-xs">
                {[
                  ["رقم الطلب", "PR No."],
                  ["التاريخ", "Date"],
                  ["المانح", "Donor"],
                  ["الكود", "Code"],
                  ["المنطقة", "Area"],
                  ["الموقع", "Location"],
                  ["الوصف", "Description"],
                  ["التكلفة التقديرية", "Est. Cost"],
                  ["التكلفة الفعلية", "Act. Cost"],
                  ["تاريخ التسليم المطلوب", "Req. Delivery"],
                  ["تاريخ التسليم الفعلي", "Act. Delivery"],
                  ["مقدم الطلب", "Requestor"],
                  ["المورد", "Supplier"],
                  ["البرامج", "Programs"],
                  ["المشتريات", "Procurement"],
                  ["اللوجستيك", "Logistics"],
                  ["المالية", "Finance"],
                  ["المرحلة", "Stage"],
                  ["حالة المشتريات", "Proc. Status"],
                  ["الحالة المالية", "Fin. Status"],
                  ["ملاحظات", "Notes"],
                ].map(([ar, en]) => (
                  <th key={ar} className="px-3 py-2.5 text-right font-semibold whitespace-nowrap border-l border-slate-700 last:border-l-0">
                    <div>{isEn ? en : ar}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredPRs.length === 0 ? (
                <tr>
                  <td colSpan={21} className="text-center py-16 text-slate-400 text-sm">
                    {t("لا توجد طلبات تطابق البحث", "No PRs match your search")}
                  </td>
                </tr>
              ) : (
                filteredPRs.map((pr, i) => {
                  const late    = isOverdue(pr);
                  const overrun = budgetOverrun[`${pr.donor}||${pr.code}`];
                  const done    = pr.stage === maxStage;
                  const rowBg   = overrun && !done
                    ? (i % 2 === 0 ? "bg-red-50/60" : "bg-red-50/40")
                    : late
                    ? (i % 2 === 0 ? "bg-orange-50/60" : "bg-orange-50/40")
                    : i % 2 === 0
                    ? "bg-white"
                    : "bg-slate-50/50";

                  return (
                    <tr key={pr.id} className={`${rowBg} border-b border-slate-100 hover:brightness-95 transition-all`}>
                      {/* رقم الطلب */}
                      <td className="px-3 py-2 font-mono font-bold text-slate-700 whitespace-nowrap border-l border-slate-100">
                        <div className="flex items-center gap-1">
                          {overrun && !done && <span title={t("تجاوز الميزانية", "Budget Overrun")}><TrendingUp className="h-3 w-3 text-red-500 shrink-0" /></span>}
                          {late && <span title={t("متأخر", "Overdue")}><Clock className="h-3 w-3 text-orange-500 shrink-0" /></span>}
                          {done && <span title={t("مكتمل", "Complete")}><CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" /></span>}
                          <span className="text-xs">{pr.id}</span>
                        </div>
                      </td>
                      {/* التاريخ */}
                      <td className="px-3 py-2 font-mono text-xs text-slate-500 whitespace-nowrap border-l border-slate-100">{formatDate(pr.date)}</td>
                      {/* المانح */}
                      <td className="px-3 py-2 font-bold text-xs text-slate-700 whitespace-nowrap border-l border-slate-100">{pr.donor}</td>
                      {/* الكود */}
                      <td className="px-3 py-2 font-mono text-xs border-l border-slate-100">
                        <span className={`px-1.5 py-0.5 rounded text-xs font-mono font-bold ${overrun && !done ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}>
                          {pr.code}
                        </span>
                      </td>
                      {/* المنطقة */}
                      <td className="px-3 py-2 text-xs text-slate-600 whitespace-nowrap border-l border-slate-100">{pr.area}</td>
                      {/* الموقع */}
                      <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap border-l border-slate-100">{pr.center}</td>
                      {/* الوصف */}
                      <td className="px-3 py-2 text-xs text-slate-700 max-w-[220px] border-l border-slate-100">
                        <p className="truncate" title={pr.desc}>{pr.desc}</p>
                      </td>
                      {/* التكلفة التقديرية */}
                      <td className="px-3 py-2 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap border-l border-slate-100">
                        ${pr.estCost.toLocaleString()}
                      </td>
                      {/* التكلفة الفعلية */}
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap border-l border-slate-100">
                        {pr.costUSD
                          ? <span className="font-bold text-emerald-700">${pr.costUSD.toLocaleString()}</span>
                          : <span className="text-slate-300">—</span>}
                      </td>
                      {/* تاريخ التسليم المطلوب */}
                      <td className={`px-3 py-2 font-mono text-xs whitespace-nowrap border-l border-slate-100 ${late ? "text-orange-600 font-bold" : "text-slate-500"}`}>
                        {formatDate(pr.reqDelivery)}
                      </td>
                      {/* تاريخ التسليم الفعلي */}
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap border-l border-slate-100">
                        {pr.actualDel
                          ? <span className="text-emerald-600 font-bold">{formatDate(pr.actualDel)}</span>
                          : <span className="text-slate-300">—</span>}
                      </td>
                      {/* مقدم الطلب */}
                      <td className="px-3 py-2 text-xs text-slate-600 whitespace-nowrap border-l border-slate-100">{pr.requestor || "—"}</td>
                      {/* المورد */}
                      <td className="px-3 py-2 text-xs text-slate-600 whitespace-nowrap border-l border-slate-100">
                        {pr.supplier || <span className="text-slate-300">—</span>}
                      </td>
                      {/* الأشخاص المسؤولون */}
                      <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap border-l border-slate-100">{pr.personPrograms || "—"}</td>
                      <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap border-l border-slate-100">{pr.personProcurement || "—"}</td>
                      <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap border-l border-slate-100">{pr.personLogistics || "—"}</td>
                      <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap border-l border-slate-100">{pr.personFinance || "—"}</td>
                      {/* المرحلة */}
                      <td className="px-3 py-2 whitespace-nowrap border-l border-slate-100">
                        <Badge variant="outline" className={`text-xs px-2 py-0.5 border ${stageBadge(pr.stage)}`}>
                          {stageLabel(pr.stage)}
                        </Badge>
                      </td>
                      {/* حالة المشتريات */}
                      <td className="px-3 py-2 text-xs text-slate-600 whitespace-nowrap border-l border-slate-100">
                        {pr.procSt || <span className="text-slate-300">—</span>}
                      </td>
                      {/* الحالة المالية */}
                      <td className="px-3 py-2 text-xs text-slate-600 whitespace-nowrap border-l border-slate-100">
                        {pr.finSt || <span className="text-slate-300">—</span>}
                      </td>
                      {/* ملاحظات */}
                      <td className="px-3 py-2 text-xs text-slate-400 max-w-[160px]">
                        <p className="truncate" title={pr.cbaPO || ""}>
                          {pr.cbaPO || <span className="text-slate-200">—</span>}
                        </p>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table footer */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-100 bg-slate-50 text-xs text-slate-500">
          <div className="flex gap-5">
            <span className="flex items-center gap-1.5"><TrendingUp className="h-3 w-3 text-red-500" />{t("تجاوز الميزانية", "Budget Overrun")}</span>
            <span className="flex items-center gap-1.5"><Clock className="h-3 w-3 text-orange-500" />{t("متأخر عن موعد التسليم", "Overdue")}</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-emerald-500" />{t("مكتمل", "Complete")}</span>
          </div>
          <span className="font-mono font-bold text-slate-600">{filteredPRs.length} {t("من", "of")} {prs.length} {t("طلب", "PRs")}</span>
        </div>
      </div>
    </div>
  );
}
