import { useLang, useT } from "@/i18n/LanguageContext";
import { useStore, useAuth } from "@/data/store";
import { isCashBlocked, loadStageRules } from "@/data/initialData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, AlertCircle, DollarSign, Wallet, AlertTriangle, Clock, Banknote, MapPin, TrendingUp, Pen } from "lucide-react";
import { formatDate } from "@/utils/formatDate";

function daysBetween(a: Date, b: Date) {
  return Math.floor((b.getTime() - a.getTime()) / 86400000);
}
function parseLooseDate(d: string): Date | null {
  if (!d) return null;
  const p = new Date(d);
  return isNaN(p.getTime()) ? null : p;
}

export default function Dashboard() {
  const t = useT();
  const { isEn } = useLang();
  const { state } = useStore();
  const { user } = useAuth();
  const { prs, budgetLines } = state;
  const role = user?.role || "";
  const now = new Date();

  const stageRules = loadStageRules();
  const maxStage   = stageRules[stageRules.length - 1]?.stage ?? 6;

  const activePRs    = prs.filter(p => p.stage < maxStage);
  const completedPRs = prs.filter(p => p.stage === maxStage);
  const totalBudget  = budgetLines.reduce((s, l) => s + l.total, 0);
  const baseSpent    = budgetLines.reduce((s, l) => s + l.spent, 0);
  const prPaid       = completedPRs.reduce((s, p) => s + (p.costUSD || 0), 0);
  const totalSpent   = baseSpent + prPaid;
  const committed    = activePRs.reduce((s, p) => s + (p.costUSD || p.estCost), 0);
  const available    = totalBudget - totalSpent - committed;

  const overduePRs = prs
    .filter(p => { if (p.stage === maxStage || p.actualDel) return false; const d = parseLooseDate(p.reqDelivery); return d && d < now; })
    .map(p => { const d = parseLooseDate(p.reqDelivery)!; return { ...p, daysLate: daysBetween(d, now) }; })
    .sort((a, b) => b.daysLate - a.daysLate);

  const cashBlockedPRs = prs.filter(p => isCashBlocked(p));

  const stageCounts = stageRules.map(r => ({ stage: r.stage, label: r.label, color: r.color, count: prs.filter(p => p.stage === r.stage).length }));
  const maxCount = Math.max(...stageCounts.map(s => s.count), 1);

  const donorBudgets = Array.from(new Set(budgetLines.map(b => b.donor))).map(donor => {
    const lines = budgetLines.filter(b => b.donor === donor);
    const dTotal = lines.reduce((s,l)=>s+l.total,0);
    const dBase  = lines.reduce((s,l)=>s+l.spent,0);
    const dPaid  = prs.filter(p=>p.donor===donor&&p.stage===maxStage).reduce((s,p)=>s+(p.costUSD||0),0);
    const dComm  = prs.filter(p=>p.donor===donor&&p.stage<maxStage).reduce((s,p)=>s+(p.costUSD||p.estCost),0);
    const dSpent = dBase + dPaid;
    const pct    = Math.round(((dSpent+dComm)/dTotal)*100);
    return { donor, total:dTotal, spent:dSpent, committed:dComm, available:dTotal-dSpent-dComm, pct };
  });

  // ── Area analytics ─────────────────────────────────────────────────────
  const areaStats = Array.from(new Set(prs.map(p => p.area).filter(Boolean))).map(area => {
    const areaPRs  = prs.filter(p => p.area === area);
    const active   = areaPRs.filter(p => p.stage < maxStage).length;
    const done     = areaPRs.filter(p => p.stage === maxStage).length;
    const cost     = areaPRs.reduce((s, p) => s + (p.costUSD || p.estCost), 0);
    const overdue  = areaPRs.filter(p => {
      if (p.stage === maxStage || p.actualDel) return false;
      const d = parseLooseDate(p.reqDelivery);
      return d && d < now;
    }).length;
    return { area, total: areaPRs.length, active, done, cost, overdue };
  }).sort((a, b) => b.cost - a.cost);
  const maxAreaCost = Math.max(...areaStats.map(a => a.cost), 1);

  // ── Signature pending analytics ──────────────────────────────────────
  const sigPendingPRs = prs.filter(p => p.issuanceStatus === 'pending_signatures');
  const allUnsignedSlots = sigPendingPRs.flatMap(p =>
    (p.signatures ?? []).filter(s => !s.signedAt).map(s => ({ ...s, prId: p.id, prDesc: p.desc }))
  );
  const sigByRole = Array.from(
    allUnsignedSlots.reduce((map, s) => {
      const roleKey = s.role || "غير محدد";
      map.set(roleKey, (map.get(roleKey) ?? 0) + 1);
      return map;
    }, new Map<string, number>())
  ).sort((a, b) => b[1] - a[1]);

  const ROLE_AR_DASH: Record<string, string> = {
    Management: "الإدارة", Programs: "البرامج", Procurement: "المشتريات",
    Logistics: "اللوجستيك", Finance: "المالية", Admin: "مدير",
  };
  const ROLE_COLORS_DASH: Record<string, string> = {
    Management: "bg-rose-500", Programs: "bg-blue-500", Procurement: "bg-orange-500",
    Logistics: "bg-emerald-500", Finance: "bg-purple-500", Admin: "bg-slate-500",
  };

  // ── Smart insights ────────────────────────────────────────────────────
  const insights: { text: string; level: "info"|"warn"|"danger" }[] = [];
  if (cashBlockedPRs.length > 0)
    insights.push({ text: isEn ? `${cashBlockedPRs.length} PRs blocked — need cash before execution` : `${cashBlockedPRs.length} طلب متوقف بسبب عدم توفر الكاش — يحتاج تدخل فوري`, level:"danger" });
  if (overduePRs.length > 0)
    insights.push({ text: isEn ? `${overduePRs.length} PRs past requested delivery date` : `${overduePRs.length} طلب تجاوز موعد التسليم المطلوب`, level:"warn" });
  const oomDonors = donorBudgets.filter(d => d.pct >= 90);
  if (oomDonors.length > 0)
    insights.push({ text: isEn ? `Warning: ${oomDonors.map(d=>d.donor).join(", ")} exceeded 90% of budget` : `تنبيه: ${oomDonors.map(d=>d.donor).join("، ")} استنفدت أكثر من 90% من ميزانيتها`, level:"warn" });
  const pendingPayment = prs.filter(p => p.stage === 5).length;
  if (pendingPayment > 0)
    insights.push({ text: isEn ? `${pendingPayment} PRs awaiting payment — delivery complete` : `${pendingPayment} طلب منتظر الدفع — مرحلة التسليم مكتملة`, level:"info" });
  if (available < committed * 0.5)
    insights.push({ text: isEn ? "Available budget is less than 50% of current commitments" : "الميزانية المتاحة أقل من 50% من الالتزامات الحالية", level:"warn" });
  if (insights.length === 0)
    insights.push({ text: isEn ? "Everything is on track — no warnings at this time" : "كل شيء يسير بشكل طبيعي — لا توجد تحذيرات حالياً", level:"info" });

  const insightColors = { info:"bg-blue-50 border-blue-200 text-blue-800", warn:"bg-amber-50 border-amber-200 text-amber-800", danger:"bg-red-50 border-red-200 text-red-800" };
  const insightIcons  = { info:"🔵", warn:"⚠️", danger:"🔴" };

  const renderRolePrimary = () => {
    if (role === "Programs") {
      const myActive  = prs.filter(p=>p.stage<maxStage);
      const myDone    = prs.filter(p=>p.stage===maxStage);
      return (
        <div className="space-y-3">
          <h3 className="font-bold text-slate-700 text-base border-r-4 border-blue-500 pr-3">{t("معلومات قسم البرامج", "Programs Section Overview")}</h3>
          <div className="grid grid-cols-3 gap-3">
            <Card className="border-r-4 border-blue-500 bg-blue-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("طلباتي النشطة", "Active PRs")}</p>
                <p className="text-3xl font-bold text-blue-700 font-mono">{myActive.length}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-emerald-500 bg-emerald-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("مكتمل", "Complete")}</p>
                <p className="text-3xl font-bold text-emerald-700 font-mono">{myDone.length}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-red-500 bg-red-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("متأخر", "Overdue")}</p>
                <p className="text-3xl font-bold text-red-600 font-mono">{overduePRs.length}</p>
              </CardContent>
            </Card>
          </div>
          <div className="bg-white rounded-lg border border-blue-100 p-3">
            <p className="text-xs font-semibold text-slate-500 mb-2">{t("الميزانية المتاحة", "Available Budget")}</p>
            <p className="text-2xl font-bold text-emerald-700 font-mono">${available.toLocaleString()}</p>
            <p className="text-xs text-slate-400 mt-1">{t("من إجمالي", "of total")} ${totalBudget.toLocaleString()}</p>
          </div>
        </div>
      );
    }

    if (role === "Procurement") {
      const pendingPO  = prs.filter(p => p.stage===1||p.stage===2);
      const inProgress = prs.filter(p => p.stage===3||p.stage===4);
      const waitingDel = prs.filter(p => p.stage===4);
      return (
        <div className="space-y-3">
          <h3 className="font-bold text-slate-700 text-base border-r-4 border-orange-500 pr-3">{t("معلومات قسم المشتريات", "Procurement Overview")}</h3>
          <div className="grid grid-cols-3 gap-3">
            <Card className="border-r-4 border-orange-500 bg-orange-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("بانتظار المعالجة", "Pending Processing")}</p>
                <p className="text-3xl font-bold text-orange-700 font-mono">{pendingPO.length}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-indigo-500 bg-indigo-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("قيد التنفيذ", "In Progress")}</p>
                <p className="text-3xl font-bold text-indigo-700 font-mono">{inProgress.length}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-amber-500 bg-amber-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("بانتظار التسليم", "Awaiting Delivery")}</p>
                <p className="text-3xl font-bold text-amber-700 font-mono">{waitingDel.length}</p>
              </CardContent>
            </Card>
          </div>
          {overduePRs.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-xs font-bold text-red-700">{overduePRs.length} {t("طلب متأخر عن الموعد المطلوب", "PRs past requested delivery date")}</p>
              {overduePRs.slice(0,2).map(p => <p key={p.id} className="text-xs text-red-600 mt-1 font-mono">{p.id} — {t("تأخر", "late")} {p.daysLate} {t("يوم", "days")}</p>)}
            </div>
          )}
        </div>
      );
    }

    if (role === "Logistics") {
      const awaitingDel = prs.filter(p => p.stage===4);
      const delivered   = prs.filter(p => p.actualDel);
      return (
        <div className="space-y-3">
          <h3 className="font-bold text-slate-700 text-base border-r-4 border-emerald-500 pr-3">{t("معلومات قسم اللوجستيك", "Logistics Overview")}</h3>
          <div className="grid grid-cols-3 gap-3">
            <Card className="border-r-4 border-emerald-500 bg-emerald-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("بانتظار التسليم", "Awaiting Delivery")}</p>
                <p className="text-3xl font-bold text-emerald-700 font-mono">{awaitingDel.length}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-blue-500 bg-blue-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("تم التسليم", "Delivered")}</p>
                <p className="text-3xl font-bold text-blue-700 font-mono">{delivered.length}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-red-500 bg-red-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("متأخر", "Overdue")}</p>
                <p className="text-3xl font-bold text-red-600 font-mono">{overduePRs.length}</p>
              </CardContent>
            </Card>
          </div>
        </div>
      );
    }

    if (role === "Finance") {
      const pendingPay  = prs.filter(p => p.stage===5);
      const cashBlocked = cashBlockedPRs;
      return (
        <div className="space-y-3">
          <h3 className="font-bold text-slate-700 text-base border-r-4 border-purple-500 pr-3">{t("معلومات قسم المالية", "Finance Overview")}</h3>
          <div className="grid grid-cols-3 gap-3">
            <Card className="border-r-4 border-purple-500 bg-purple-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("بانتظار الدفع", "Awaiting Payment")}</p>
                <p className="text-3xl font-bold text-purple-700 font-mono">{pendingPay.length}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-red-500 bg-red-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("محتاج كاش", "Cash Needed")}</p>
                <p className="text-3xl font-bold text-red-600 font-mono">{cashBlocked.length}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-emerald-500 bg-emerald-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("مدفوع إجمالاً", "Total Paid")}</p>
                <p className="text-3xl font-bold text-emerald-700 font-mono">${prPaid.toLocaleString()}</p>
              </CardContent>
            </Card>
          </div>
          {cashBlocked.length > 0 && (
            <div className="bg-red-50 border border-red-300 rounded-lg p-3 space-y-1">
              <p className="text-xs font-bold text-red-700 flex items-center gap-1"><Banknote className="h-3 w-3" /> {t("طلبات تنتظر توفر الكاش:", "PRs awaiting cash availability:")}</p>
              {cashBlocked.map(p => (
                <div key={p.id} className="flex justify-between text-xs text-red-600 font-mono">
                  <span>{p.id}</span>
                  <span>${(p.costUSD||p.estCost).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (role === "Management") {
      const totalVal = prs.reduce((s,p)=>s+(p.costUSD||p.estCost),0);
      return (
        <div className="space-y-3">
          <h3 className="font-bold text-slate-700 text-base border-r-4 border-rose-500 pr-3">{t("ملخص الإدارة — نظرة شاملة", "Management Summary — Overview")}</h3>
          <div className="grid grid-cols-2 gap-3">
            <Card className="border-r-4 border-slate-500 bg-slate-50">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("إجمالي الطلبات", "Total PRs")}</p>
                <p className="text-3xl font-bold text-slate-700 font-mono">{prs.length}</p>
                <p className="text-xs text-slate-400">{activePRs.length} {t("نشط", "active")} · {completedPRs.length} {t("مكتمل", "complete")}</p>
              </CardContent>
            </Card>
            <Card className="border-r-4 border-emerald-500 bg-emerald-50/40">
              <CardContent className="p-4 text-right">
                <p className="text-xs text-slate-500">{t("إجمالي قيمة الطلبات", "Total PR Value")}</p>
                <p className="text-2xl font-bold text-emerald-700 font-mono">${totalVal.toLocaleString()}</p>
              </CardContent>
            </Card>
          </div>
          {cashBlockedPRs.length > 0 && (
            <div className="bg-red-100 border-2 border-red-400 rounded-lg p-4 animate-pulse">
              <p className="font-bold text-red-800 flex items-center gap-2 text-sm">
                <AlertTriangle className="h-4 w-4" />
                {t("تنبيه عاجل:", "Urgent Alert:")} {cashBlockedPRs.length} {t("طلب متوقف بسبب عدم توفر الكاش", "PRs blocked — cash not available")}
              </p>
              {cashBlockedPRs.map(p => (
                <div key={p.id} className="mt-2 flex justify-between text-xs text-red-700 font-mono">
                  <span>{p.id} — {p.desc?.substring(0,40)}</span>
                  <span className="font-bold">${(p.costUSD||p.estCost).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    // Admin
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label:t("إجمالي الطلبات","Total PRs"),    val:prs.length,                           sub:`${activePRs.length} ${t("نشط","active")}`,            icon:FileText,    color:"text-blue-600",   bg:"bg-blue-50",   border:"border-blue-500" },
          { label:t("الالتزامات","Commitments"),         val:`$${committed.toLocaleString()}`,      sub:"USD",                                  icon:DollarSign, color:"text-purple-600", bg:"bg-purple-50", border:"border-purple-500" },
          { label:t("الميزانية المتاحة","Available Budget"), val:`$${available.toLocaleString()}`,      sub:`${t("من","of")} $${totalBudget.toLocaleString()}`, icon:Wallet,     color:"text-emerald-600",bg:"bg-emerald-50",border:"border-emerald-500" },
          { label:t("متأخرات","Overdue"),            val:overduePRs.length,                     sub:t("طلب متأخر","PRs late"),                           icon:AlertCircle,color:"text-red-600",    bg:"bg-red-50",    border:"border-red-500" },
        ].map(({ label, val, sub, icon: Icon, color, bg, border }) => (
          <Card key={label} className={`border-r-4 ${border}`}>
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div className="text-right flex-1">
                <p className="text-xs text-slate-500 mb-1">{label}</p>
                <p className="text-2xl font-bold text-slate-800 font-mono">{val}</p>
                <p className="text-xs text-slate-400 mt-1">{sub}</p>
              </div>
              <div className={`${bg} p-2.5 rounded-lg shrink-0`}><Icon className={`h-5 w-5 ${color}`} /></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800">{t("لوحة التحكم", "Dashboard")}</h2>
        <span className="text-xs text-slate-400 bg-slate-100 px-3 py-1 rounded-full">
          {new Date().toLocaleDateString(isEn ? "en-GB" : "ar-SY", { weekday:"long", year:"numeric", month:"long", day:"numeric" })}
        </span>
      </div>

      {/* Cash Alert */}
      {(role === "Admin" || role === "Management") && cashBlockedPRs.length > 0 && (
        <div className="bg-red-100 border-2 border-red-500 rounded-xl p-4 flex gap-3 items-start shadow-sm">
          <Banknote className="h-6 w-6 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold text-red-800 text-sm">{cashBlockedPRs.length} {t("طلب متوقف — محتاج توفر كاش قبل التنفيذ", "PRs blocked — need cash before execution")}</p>
            <div className="mt-2 space-y-1">
              {cashBlockedPRs.map(p => (
                <div key={p.id} className="flex justify-between text-xs text-red-700 bg-white/60 rounded px-2 py-1 font-mono">
                  <span className="font-bold">{p.id}</span>
                  <span className="text-slate-600 max-w-xs truncate">{p.finSt}</span>
                  <span className="font-bold">${(p.costUSD||p.estCost).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-red-600 font-medium mt-2 flex items-center gap-1">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            {t("هذه الطلبات معلقة بسبب عدم توفر الكاش — يحتاج تدخل عاجل من الإدارة المالية", "These PRs are on hold — urgent finance team action required")}
          </p>
        </div>
      )}

      {/* ── Signature Bottleneck Widget ─────────────────────────────────── */}
      {sigPendingPRs.length > 0 && (
        <Card className="shadow-sm border-indigo-200 bg-indigo-50/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-indigo-800">
              <Pen className="h-4 w-4" />
              {t("طلبات إصدار بانتظار التوقيع", "PRs awaiting signatures")}
              <span className="mr-auto bg-indigo-600 text-white text-xs px-2 py-0.5 rounded-full">{sigPendingPRs.length}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Breakdown by role */}
            {sigByRole.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500">{t("التوقيعات المعلّقة حسب الدور", "Pending signatures by role")}</p>
                <div className="flex flex-wrap gap-2">
                  {sigByRole.map(([roleKey, count]) => (
                    <span
                      key={roleKey}
                      className={`inline-flex items-center gap-1.5 text-xs text-white px-3 py-1 rounded-full font-medium ${ROLE_COLORS_DASH[roleKey] ?? "bg-slate-500"}`}
                    >
                      {ROLE_AR_DASH[roleKey] ?? roleKey}
                      <span className="bg-white/30 rounded-full w-5 h-5 flex items-center justify-center font-bold text-xs">{count}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* PR list */}
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {sigPendingPRs.map(pr => {
                const unsigned = (pr.signatures ?? []).filter(s => !s.signedAt).sort((a, b) => a.order - b.order);
                const signed   = (pr.signatures ?? []).filter(s => s.signedAt).length;
                const total    = (pr.signatures ?? []).length;
                return (
                  <div key={pr.id} className="bg-white rounded-lg border border-indigo-100 px-3 py-2.5 shadow-sm">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex-1 min-w-0">
                        <span className="font-mono text-xs font-bold text-slate-600">{pr.id}</span>
                        <p className="text-xs text-slate-600 truncate mt-0.5" title={pr.desc}>{pr.desc}</p>
                      </div>
                      <span className="shrink-0 text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-medium whitespace-nowrap">
                        {signed}/{total} {t("وقّع", "signed")}
                      </span>
                    </div>
                    {/* unsigned signatories row */}
                    <div className="flex flex-wrap gap-1">
                      {unsigned.map(s => (
                        <span
                          key={s.userId}
                          className={`text-[10px] text-white px-2 py-0.5 rounded-full flex items-center gap-1 ${ROLE_COLORS_DASH[s.role] ?? "bg-slate-400"}`}
                        >
                          <Clock className="h-2.5 w-2.5 shrink-0" />
                          {s.name}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Smart Insights */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t("تحليل ذكي", "Smart Insights")}</h3>
        <div className="space-y-2">
          {insights.map((ins, i) => (
            <div key={i} className={`rounded-lg border px-4 py-2.5 text-sm flex items-center gap-2 ${insightColors[ins.level]}`}>
              <span className="text-base">{insightIcons[ins.level]}</span>
              <span>{ins.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Role-primary section */}
      {renderRolePrimary()}

      {/* Pipeline + overdue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-1 lg:col-span-2 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-600 uppercase tracking-wide">{t("مسار الطلبات — Pipeline", "PR Pipeline")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {stageCounts.map(s => (
              <div key={s.stage} className="flex items-center gap-3">
                <div className="w-40 text-sm text-slate-600 font-medium text-right shrink-0 truncate">{s.label}</div>
                <div className="flex-1 bg-slate-100 rounded-full h-5 overflow-hidden relative">
                  <div className={`h-full ${s.color} rounded-full transition-all duration-700`} style={{ width:`${s.count===0?0:Math.max(4,(s.count/maxCount)*100)}%` }} />
                </div>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${s.count>0?s.color:"bg-slate-300"}`}>{s.count}</div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="col-span-1 shadow-sm border-red-200 bg-red-50/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-red-800">
              <AlertTriangle className="h-4 w-4" />
              {t("متأخرات التسليم", "Overdue Deliveries")}
              {overduePRs.length > 0 && <span className="mr-auto bg-red-600 text-white text-xs px-2 py-0.5 rounded-full">{overduePRs.length}</span>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overduePRs.length === 0 ? (
              <div className="text-center text-slate-400 py-6 flex flex-col items-center gap-2">
                <Clock className="h-8 w-8 text-slate-300" />
                <p className="text-sm">{t("لا يوجد طلبات متأخرة", "No overdue PRs")}</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {overduePRs.map(pr => (
                  <div key={pr.id} className="bg-white p-3 rounded-lg border border-red-100 shadow-sm">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-bold text-slate-600">{pr.id}</span>
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold">+{pr.daysLate} {t("يوم", "days")}</span>
                    </div>
                    <p className="text-sm text-slate-700 truncate mb-1" title={pr.desc}>{pr.desc}</p>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>{pr.area}</span>
                      <span className="font-mono text-red-500">{formatDate(pr.reqDelivery)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Area / Region Analytics ──────────────────────────────────────── */}
      {areaStats.length > 0 && (role === "Admin" || role === "Management" || role === "Logistics" || role === "Programs") && (
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-600 uppercase tracking-wide flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-500" />
              {t("تحليل الطلبات حسب المنطقة", "PRs by Region")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {areaStats.map(a => (
                <div key={a.area} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-800">{a.area}</span>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium">{a.active} {t("نشط", "active")}</span>
                        <span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-medium">{a.done} {t("مكتمل", "done")}</span>
                        {a.overdue > 0 && <span className="bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5"><AlertTriangle className="h-3 w-3" />{a.overdue} {t("متأخر", "late")}</span>}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-600">${a.cost.toLocaleString()}</span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-l from-emerald-500 to-teal-400 rounded-full transition-all duration-700"
                      style={{ width: `${Math.max(2, (a.cost / maxAreaCost) * 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-400">{a.total} {t("طلب إجمالاً", "PRs total")}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Budget summary */}
      {(role === "Admin" || role === "Management" || role === "Finance" || role === "Programs") && (
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-600 uppercase tracking-wide flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-500" />
              {t("ملخص الميزانية حسب المانح", "Budget Summary by Donor")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-5">
              {donorBudgets.map(db => (
                <div key={db.donor} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-800">{db.donor}</span>
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className="text-slate-500">{t("الإجمالي:", "Total:")} <strong>${db.total.toLocaleString()}</strong></span>
                      <span className={`font-bold px-2 py-0.5 rounded ${db.pct>=90?"bg-red-100 text-red-700":db.pct>=70?"bg-amber-100 text-amber-700":"bg-emerald-100 text-emerald-700"}`}>{db.pct}%</span>
                    </div>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded-full flex overflow-hidden">
                    <div className="h-full bg-red-500 rounded-r-full" style={{ width:`${Math.min(100,(db.spent/db.total)*100)}%` }} />
                    <div className="h-full bg-amber-400" style={{ width:`${Math.min(100-(db.spent/db.total)*100,(db.committed/db.total)*100)}%` }} />
                    <div className="h-full bg-emerald-400 rounded-l-full flex-1" />
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 font-mono">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block"/>{t("مصروف:", "Spent:")} ${db.spent.toLocaleString()}</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block"/>{t("التزامات:", "Committed:")} ${db.committed.toLocaleString()}</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"/>{t("متاح:", "Available:")} ${db.available.toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
