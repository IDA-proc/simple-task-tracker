import { useStore } from "@/data/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, AlertCircle, DollarSign, Wallet, AlertTriangle, Clock } from "lucide-react";

function daysBetween(a: Date, b: Date) {
  return Math.floor((b.getTime() - a.getTime()) / 86400000);
}

function parseLooseDate(d: string): Date | null {
  if (!d) return null;
  const parsed = new Date(d);
  return isNaN(parsed.getTime()) ? null : parsed;
}

const STAGE_NAMES = ["إنشاء الطلب", "استلام المشتريات", "إعداد أمر الشراء", "متفق على التسليم", "تم التسليم", "مكتمل ومدفوع"];
const STAGE_COLORS = ["bg-slate-400", "bg-blue-500", "bg-indigo-500", "bg-orange-500", "bg-purple-500", "bg-emerald-500"];
const STAGE_LIGHT = ["bg-slate-100", "bg-blue-50", "bg-indigo-50", "bg-orange-50", "bg-purple-50", "bg-emerald-50"];

export default function Dashboard() {
  const { state } = useStore();
  const { prs, budgetLines } = state;

  const totalPRs = prs.length;
  const activePRs = prs.filter(pr => pr.stage < 6).length;
  const totalCommitted = prs
    .filter(pr => pr.stage < 6)
    .reduce((sum, pr) => sum + (pr.costUSD || pr.estCost), 0);

  const totalBudget = budgetLines.reduce((sum, l) => sum + l.total, 0);
  const baseSpentAll = budgetLines.reduce((sum, l) => sum + l.spent, 0);
  const newlyPaid = prs.filter(pr => pr.stage === 6).reduce((sum, pr) => sum + (pr.costUSD || 0), 0);
  const totalSpent = baseSpentAll + newlyPaid;
  const availableBudget = totalBudget - totalSpent - totalCommitted;

  const stageCounts = [1, 2, 3, 4, 5, 6].map(s => ({
    stage: s,
    count: prs.filter(pr => pr.stage === s).length,
  }));
  const maxCount = Math.max(...stageCounts.map(s => s.count), 1);

  const now = new Date();
  const overduePRs = prs
    .filter(pr => {
      if (pr.stage === 6 || pr.actualDel) return false;
      const d = parseLooseDate(pr.reqDelivery);
      return d && d < now;
    })
    .map(pr => {
      const d = parseLooseDate(pr.reqDelivery)!;
      return { ...pr, daysLate: daysBetween(d, now) };
    })
    .sort((a, b) => b.daysLate - a.daysLate);

  const donorsList = Array.from(new Set(budgetLines.map(b => b.donor)));
  const donorBudgets = donorsList.map(donor => {
    const lines = budgetLines.filter(b => b.donor === donor);
    const donorTotal = lines.reduce((sum, l) => sum + l.total, 0);
    const baseSpent = lines.reduce((sum, l) => sum + l.spent, 0);
    const donorPRs = prs.filter(pr => pr.donor === donor);
    const prSpent = donorPRs.filter(pr => pr.stage === 6).reduce((sum, pr) => sum + (pr.costUSD || 0), 0);
    const prCommitted = donorPRs.filter(pr => pr.stage < 6).reduce((sum, pr) => sum + (pr.costUSD || pr.estCost), 0);
    const totalDonorSpent = baseSpent + prSpent;
    const available = donorTotal - totalDonorSpent - prCommitted;
    const pctUsed = Math.round(((totalDonorSpent + prCommitted) / donorTotal) * 100);
    return { donor, total: donorTotal, spent: totalDonorSpent, committed: prCommitted, available, pctUsed };
  });

  const stats = [
    { label: "إجمالي الطلبات", value: totalPRs, sub: `${activePRs} نشط`, icon: FileText, color: "text-blue-600", bg: "bg-blue-50", border: "border-r-4 border-blue-500" },
    { label: "طلبات نشطة", value: activePRs, sub: `${totalPRs - activePRs} مكتمل`, icon: AlertCircle, color: "text-orange-600", bg: "bg-orange-50", border: "border-r-4 border-orange-500" },
    { label: "إجمالي الالتزامات", value: `$${totalCommitted.toLocaleString()}`, sub: "USD", icon: DollarSign, color: "text-purple-600", bg: "bg-purple-50", border: "border-r-4 border-purple-500" },
    { label: "الميزانية المتاحة", value: `$${availableBudget.toLocaleString()}`, sub: `من إجمالي $${totalBudget.toLocaleString()}`, icon: Wallet, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-r-4 border-emerald-500" },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-800">لوحة القيادة</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, sub, icon: Icon, color, bg, border }) => (
          <Card key={label} className={`shadow-sm ${border}`}>
            <CardContent className="p-5 flex items-center justify-between gap-4">
              <div className="text-right flex-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">{label}</p>
                <p className="text-3xl font-bold text-slate-800 font-mono leading-none">{value}</p>
                <p className="text-xs text-slate-400 mt-1.5">{sub}</p>
              </div>
              <div className={`${bg} p-3 rounded-xl shrink-0`}>
                <Icon className={`h-6 w-6 ${color}`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-1 lg:col-span-2 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold text-slate-700">مسار الطلبات — Pipeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {stageCounts.map((s, i) => (
              <div key={s.stage} className="flex items-center gap-3">
                <div className="w-36 text-sm text-slate-600 font-medium text-right shrink-0">{STAGE_NAMES[i]}</div>
                <div className="flex-1 bg-slate-100 rounded-full h-5 overflow-hidden relative">
                  <div
                    className={`h-full ${STAGE_COLORS[i]} rounded-full transition-all duration-700`}
                    style={{ width: `${s.count === 0 ? 0 : Math.max(4, (s.count / maxCount) * 100)}%` }}
                  />
                </div>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${s.count > 0 ? STAGE_COLORS[i] : 'bg-slate-300'}`}>
                  {s.count}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="col-span-1 shadow-sm border-red-200 bg-red-50/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold flex items-center gap-2 text-red-800">
              <AlertTriangle className="h-4 w-4" />
              متأخرات التسليم
              {overduePRs.length > 0 && (
                <span className="mr-auto bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">{overduePRs.length}</span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overduePRs.length === 0 ? (
              <div className="text-center text-slate-400 py-8 flex flex-col items-center gap-2">
                <Clock className="h-8 w-8 text-slate-300" />
                <p className="text-sm">لا يوجد طلبات متأخرة</p>
              </div>
            ) : (
              <div className="space-y-2">
                {overduePRs.map(pr => (
                  <div key={pr.id} className="bg-white p-3 rounded-lg border border-red-100 shadow-sm">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-bold text-slate-600">{pr.id}</span>
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold">
                        +{pr.daysLate} يوم
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 truncate mb-1.5" title={pr.desc}>{pr.desc}</p>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>{pr.area} — {pr.center}</span>
                      <span className="font-mono text-red-500">{pr.reqDelivery}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold text-slate-700">ملخص الميزانية حسب المانح</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-5">
            {donorBudgets.map(db => (
              <div key={db.donor} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-800">{db.donor}</span>
                  <div className="flex items-center gap-3 font-mono text-xs text-slate-500">
                    <span>الإجمالي: <strong className="text-slate-700">${db.total.toLocaleString()}</strong></span>
                    <span className={`font-bold px-2 py-0.5 rounded ${db.pctUsed >= 90 ? 'bg-red-100 text-red-700' : db.pctUsed >= 70 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      {db.pctUsed}% مستخدم
                    </span>
                  </div>
                </div>
                <div className="h-3 w-full bg-slate-100 rounded-full flex overflow-hidden shadow-inner">
                  <div className="h-full bg-red-500 transition-all duration-500 rounded-r-full" style={{ width: `${Math.min(100, (db.spent / db.total) * 100)}%` }} title={`مصروف: $${db.spent.toLocaleString()}`} />
                  <div className="h-full bg-amber-400 transition-all duration-500" style={{ width: `${Math.min(100 - (db.spent / db.total) * 100, (db.committed / db.total) * 100)}%` }} title={`التزامات: $${db.committed.toLocaleString()}`} />
                  <div className="h-full bg-emerald-500 rounded-l-full flex-1" title={`متاح: $${db.available.toLocaleString()}`} />
                </div>
                <div className="flex justify-between text-xs text-slate-500 font-mono">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> مصروف: ${db.spent.toLocaleString()}</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> التزامات: ${db.committed.toLocaleString()}</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> متاح: ${db.available.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
