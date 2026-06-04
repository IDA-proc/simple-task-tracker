import { useMemo } from "react";
import { useStore } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { DONORS, loadStageRules } from "@/data/initialData";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Package, DollarSign, AlertTriangle, Clock, CheckCircle } from "lucide-react";

const COLORS = ["#3b82f6","#f97316","#10b981","#a855f7","#f43f5e","#eab308","#06b6d4","#8b5cf6"];

function StatCard({ label, value, sub, color, icon: Icon }: {
  label: string; value: string | number; sub?: string;
  color: string; icon: React.ElementType;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <div className={`p-2 rounded-lg ${color}`}>
            <Icon className="h-4 w-4 text-white" />
          </div>
        </div>
        <p className="text-2xl font-bold text-slate-800">{value}</p>
        {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export function AnalyticsView() {
  const { state } = useStore();
  const t = useT();
  const { prs, budgetLines, suppliers } = state;
  const stageRules = loadStageRules();
  const isEn = document.documentElement.lang === "en";

  const activePRs = useMemo(() => prs.filter(p =>
    p.issuanceStatus !== "draft" && p.issuanceStatus !== "pending_signatures"
  ), [prs]);

  // ── KPI Stats ──────────────────────────────────────────────────────────────
  const totalPRs      = activePRs.length;
  const completedPRs  = activePRs.filter(p => p.stage === 6).length;
  const overduePRs    = activePRs.filter(p =>
    p.stage < 6 && p.reqDelivery && new Date(p.reqDelivery) < new Date()
  ).length;
  const totalCommitted = activePRs.filter(p => p.stage < 6)
    .reduce((s, p) => s + (p.costUSD || p.estCost), 0);
  const totalSpent = activePRs.filter(p => p.stage === 6)
    .reduce((s, p) => s + (p.costUSD || 0), 0);

  // ── By Stage ───────────────────────────────────────────────────────────────
  const byStage = stageRules.map(r => ({
    name: isEn ? `S${r.stage}` : `م${r.stage}`,
    fullName: r.label,
    count: activePRs.filter(p => p.stage === r.stage).length,
    color: r.color,
  }));

  // ── By Donor ───────────────────────────────────────────────────────────────
  const byDonor = DONORS.map(d => {
    const lines = budgetLines.filter(b => b.donor === d.name);
    const total = lines.reduce((s, l) => s + l.total, 0);
    const baseSpent = lines.reduce((s, l) => s + l.spent, 0);
    const prSpent = activePRs.filter(p => p.donor === d.name && p.stage === 6).reduce((s, p) => s + (p.costUSD || 0), 0);
    const committed = activePRs.filter(p => p.donor === d.name && p.stage < 6).reduce((s, p) => s + (p.costUSD || p.estCost), 0);
    return {
      name: d.name,
      [t("الميزانية", "Budget")]:    Math.round(total / 1000),
      [t("مصروف", "Spent")]:         Math.round((baseSpent + prSpent) / 1000),
      [t("التزامات", "Committed")]:  Math.round(committed / 1000),
    };
  }).filter(d => (d[t("الميزانية","Budget")] as number) > 0);

  // ── Monthly trend ──────────────────────────────────────────────────────────
  const monthly = useMemo(() => {
    const map: Record<string, { label: string; count: number; cost: number }> = {};
    activePRs.forEach(p => {
      const d    = new Date(p.date || p.submittedAt || "");
      if (isNaN(d.getTime())) return;
      const key  = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
      const label = d.toLocaleDateString(isEn ? "en-GB" : "ar-SY", { month:"short", year:"2-digit" });
      if (!map[key]) map[key] = { label, count: 0, cost: 0 };
      map[key].count++;
      map[key].cost += (p.costUSD || p.estCost);
    });
    return Object.entries(map).sort(([a],[b]) => a.localeCompare(b)).slice(-12).map(([,v]) => ({
      name:  v.label,
      [t("عدد الطلبات","PR Count")]:   v.count,
      [t("التكلفة (ألف $)","Cost ($k)")]: Math.round(v.cost/1000),
    }));
  }, [activePRs, isEn]);

  // ── Top suppliers ──────────────────────────────────────────────────────────
  const topSuppliers = useMemo(() => {
    const map: Record<string, { count: number; value: number }> = {};
    activePRs.filter(p => p.supplier).forEach(p => {
      if (!map[p.supplier!]) map[p.supplier!] = { count: 0, value: 0 };
      map[p.supplier!].count++;
      map[p.supplier!].value += (p.costUSD || p.estCost);
    });
    return Object.entries(map)
      .sort((a,b) => b[1].value - a[1].value)
      .slice(0,8)
      .map(([name, v]) => ({
        name,
        [t("عدد الطلبات","Orders")]: v.count,
        [t("القيمة ($k)","Value ($k)")]: Math.round(v.value/1000),
      }));
  }, [activePRs]);

  // ── By Area ────────────────────────────────────────────────────────────────
  const byArea = useMemo(() => {
    const map: Record<string, number> = {};
    activePRs.forEach(p => {
      const key = p.area || (isEn ? "Unknown" : "غير محدد");
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).sort((a,b) => b[1]-a[1]).map(([name,value]) => ({ name, value }));
  }, [activePRs, isEn]);

  // ── Stage pie label ────────────────────────────────────────────────────────
  const stagePie = byStage.filter(s => s.count > 0);

  const stageColorMap: Record<string, string> = {
    "bg-slate-400":"#94a3b8","bg-blue-500":"#3b82f6","bg-indigo-500":"#6366f1",
    "bg-violet-500":"#8b5cf6","bg-purple-500":"#a855f7","bg-pink-500":"#ec4899",
    "bg-rose-500":"#f43f5e","bg-orange-500":"#f97316","bg-amber-500":"#f59e0b",
    "bg-yellow-500":"#eab308","bg-teal-500":"#14b8a6","bg-emerald-500":"#10b981",
    "bg-cyan-500":"#06b6d4","bg-red-500":"#ef4444","bg-green-500":"#22c55e",
  };

  // ── Procurement KPIs (#2) ───────────────────────────────────────────────────
  const avgCBATime = useMemo(() => {
    const times: number[] = [];
    activePRs.forEach(p => {
      if (p.prReceived && p.cbaOK) {
        const d = Math.round((new Date(p.cbaOK).getTime() - new Date(p.prReceived).getTime()) / 86400000);
        if (d >= 0) times.push(d);
      }
    });
    return times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  }, [activePRs]);

  const avgCompletionDays = useMemo(() => {
    const times: number[] = [];
    activePRs.filter(p => p.stage === 6 && p.payDate).forEach(p => {
      const start = new Date(p.date || "");
      const end = new Date(p.payDate!);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end > start) {
        times.push(Math.round((end.getTime() - start.getTime()) / 86400000));
      }
    });
    return times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  }, [activePRs]);

  const methodDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    activePRs.forEach(p => {
      const key = p.procurementMethod || (isEn ? "Not Set" : "غير محدد");
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
  }, [activePRs, isEn]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-blue-500" />
          {t("لوحة التحليلات", "Analytics Dashboard")}
        </h2>
        <p className="text-xs text-slate-400 mt-1">{t("نظرة شاملة على الأداء والإنفاق", "Comprehensive performance and spending overview")}</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard label={t("إجمالي الطلبات","Total PRs")} value={totalPRs} color="bg-blue-500" icon={Package} />
        <StatCard label={t("مكتملة","Completed")} value={completedPRs} sub={`${totalPRs>0?Math.round(completedPRs/totalPRs*100):0}%`} color="bg-emerald-500" icon={CheckCircle} />
        <StatCard label={t("متأخرة","Overdue")} value={overduePRs} color="bg-red-500" icon={AlertTriangle} />
        <StatCard label={t("إجمالي مصروف ($k)","Total Spent ($k)")} value={`$${Math.round(totalSpent/1000)}k`} color="bg-purple-500" icon={DollarSign} />
        <StatCard label={t("التزامات ($k)","Committed ($k)")} value={`$${Math.round(totalCommitted/1000)}k`} color="bg-orange-500" icon={Clock} />
      </div>

      {/* Procurement KPIs row (#2) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <StatCard
          label={t("متوسط وقت CBA (أيام)","Avg CBA Turnaround (days)")}
          value={avgCBATime != null ? `${avgCBATime}d` : "—"}
          sub={`${activePRs.filter(p => p.cbaOK).length} ${t("طلب لديه CBA","PRs with CBA")}`}
          color="bg-indigo-500" icon={Clock}
        />
        <StatCard
          label={t("متوسط دورة الإتمام (أيام)","Avg Cycle Time (days)")}
          value={avgCompletionDays != null ? `${avgCompletionDays}d` : "—"}
          sub={`${completedPRs} ${t("مكتمل","completed")}`}
          color="bg-teal-500" icon={CheckCircle}
        />
        <StatCard
          label={t("أساليب شراء مستخدمة","Procurement Methods Used")}
          value={methodDistribution.filter(m => m.name !== (isEn ? "Not Set" : "غير محدد")).length}
          sub={`${activePRs.filter(p => p.procurementMethod).length} ${t("طلب بعتبة محددة","PRs with method")}`}
          color="bg-cyan-500" icon={Package}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* PRs by Stage */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-bold text-slate-700">{t("توزيع الطلبات حسب المرحلة","PRs by Stage")}</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-4">
            {totalPRs === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm">{t("لا يوجد بيانات","No data")}</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={byStage} margin={{top:4,right:8,left:-16,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{fontSize:11}} />
                  <YAxis tick={{fontSize:11}} />
                  <Tooltip
                    formatter={(v,n) => [v, n]}
                    labelFormatter={(_,payload) => payload?.[0]?.payload?.fullName || ""}
                    contentStyle={{fontSize:12,borderRadius:8,border:"1px solid #e2e8f0"}}
                  />
                  <Bar dataKey="count" name={t("عدد","Count")} radius={[4,4,0,0]}>
                    {byStage.map((entry,idx) => (
                      <Cell key={idx} fill={stageColorMap[entry.color] || COLORS[idx % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Stage Pie */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-bold text-slate-700">{t("نسب المراحل","Stage Distribution")}</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-4 flex flex-col items-center">
            {stagePie.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm">{t("لا يوجد بيانات","No data")}</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={stagePie} dataKey="count" nameKey="fullName" cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={3}>
                      {stagePie.map((entry,idx) => (
                        <Cell key={idx} fill={stageColorMap[entry.color] || COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{fontSize:12,borderRadius:8}} formatter={(v) => [v, t("طلبات","PRs")]} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap gap-2 justify-center mt-1">
                  {stagePie.map((s,idx) => (
                    <div key={idx} className="flex items-center gap-1 text-xs text-slate-600">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{backgroundColor: stageColorMap[s.color] || COLORS[idx%COLORS.length]}} />
                      {s.fullName} ({s.count})
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Donor budget bar chart */}
        <Card className="shadow-sm lg:col-span-2">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-bold text-slate-700">{t("الميزانية والإنفاق حسب المانح ($ألف)","Budget & Spending by Donor ($k)")}</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-4">
            {byDonor.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm">{t("لا يوجد بيانات","No data")}</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={byDonor} margin={{top:4,right:8,left:-8,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{fontSize:11}} />
                  <YAxis tick={{fontSize:11}} />
                  <Tooltip contentStyle={{fontSize:12,borderRadius:8}} formatter={(v) => [`$${v}k`]} />
                  <Legend wrapperStyle={{fontSize:12}} />
                  <Bar dataKey={t("الميزانية","Budget")}   fill="#94a3b8" radius={[4,4,0,0]} />
                  <Bar dataKey={t("مصروف","Spent")}        fill="#ef4444" radius={[4,4,0,0]} />
                  <Bar dataKey={t("التزامات","Committed")} fill="#f59e0b" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Monthly trend */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-bold text-slate-700">{t("اتجاه الطلبات الشهري","Monthly PR Trend")}</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-4">
            {monthly.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm">{t("لا يوجد بيانات","No data")}</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={monthly} margin={{top:4,right:8,left:-16,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{fontSize:10}} />
                  <YAxis yAxisId="left" tick={{fontSize:11}} />
                  <YAxis yAxisId="right" orientation="right" tick={{fontSize:11}} />
                  <Tooltip contentStyle={{fontSize:12,borderRadius:8}} />
                  <Legend wrapperStyle={{fontSize:12}} />
                  <Line yAxisId="left"  type="monotone" dataKey={t("عدد الطلبات","PR Count")} stroke="#3b82f6" strokeWidth={2} dot={{r:3}} />
                  <Line yAxisId="right" type="monotone" dataKey={t("التكلفة (ألف $)","Cost ($k)")} stroke="#f97316" strokeWidth={2} dot={{r:3}} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Top suppliers */}
        <Card className="shadow-sm">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-sm font-bold text-slate-700">{t("أكثر الموردين استخداماً","Top Suppliers by Value")}</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-4">
            {topSuppliers.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm">{t("لا يوجد بيانات","No data")}</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={topSuppliers} layout="vertical" margin={{top:4,right:8,left:8,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tick={{fontSize:10}} />
                  <YAxis type="category" dataKey="name" tick={{fontSize:10}} width={80} />
                  <Tooltip contentStyle={{fontSize:12,borderRadius:8}} />
                  <Bar dataKey={t("القيمة ($k)","Value ($k)")} fill="#8b5cf6" radius={[0,4,4,0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* By area */}
      <Card className="shadow-sm">
        <CardHeader className="pb-2 pt-4 px-5">
          <CardTitle className="text-sm font-bold text-slate-700">{t("توزيع الطلبات حسب المنطقة","PR Distribution by Area")}</CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          {byArea.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-4">{t("لا يوجد بيانات","No data")}</p>
          ) : (
            <div className="space-y-2">
              {byArea.map((a,idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <span className="text-sm text-slate-700 w-36 shrink-0 truncate">{a.name}</span>
                  <div className="flex-1 h-5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.round((a.value/Math.max(...byArea.map(x=>x.value)))*100)}%`,
                        backgroundColor: COLORS[idx % COLORS.length],
                      }}
                    />
                  </div>
                  <Badge variant="outline" className="text-xs font-mono shrink-0 w-10 justify-center">{a.value}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active suppliers count */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-slate-800">{suppliers.filter(s=>s.active).length}</p>
            <p className="text-xs text-slate-500 mt-1">{t("موردون نشطون","Active Suppliers")}</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-slate-800">{activePRs.filter(p => p.stage >= 2 && p.stage <= 3).length}</p>
            <p className="text-xs text-slate-500 mt-1">{t("في مرحلة المشتريات","In Procurement")}</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-slate-800">{activePRs.filter(p => p.stage === 4 || p.stage === 5).length}</p>
            <p className="text-xs text-slate-500 mt-1">{t("في التسليم","In Delivery")}</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-red-600">${Math.round(budgetLines.reduce((s,l)=>s+l.total,0)/1000)}k</p>
            <p className="text-xs text-slate-500 mt-1">{t("إجمالي الميزانية","Total Budget")}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
