import { useStore } from "@/data/store";
import { DONORS } from "@/data/initialData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, TrendingUp } from "lucide-react";

function pct(part: number, total: number): number {
  if (total === 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

function healthColor(usedPct: number): { badge: string; dot: string } {
  if (usedPct >= 100) return { badge: "bg-red-100 text-red-800",    dot: "bg-red-500" };
  if (usedPct >= 85)  return { badge: "bg-orange-100 text-orange-800", dot: "bg-orange-500" };
  if (usedPct >= 60)  return { badge: "bg-amber-100 text-amber-800",  dot: "bg-amber-500" };
  return               { badge: "bg-emerald-100 text-emerald-800",    dot: "bg-emerald-500" };
}

export function BudgetView() {
  const { state } = useStore();
  const { budgetLines, prs } = state;

  const donorTotals = DONORS.map(donor => {
    const lines = budgetLines.filter(b => b.donor === donor.name);
    const total = lines.reduce((s, l) => s + l.total, 0);
    const baseSpent = lines.reduce((s, l) => s + l.spent, 0);
    const prSpent = prs.filter(pr => pr.donor === donor.name && pr.stage === 6).reduce((s, pr) => s + (pr.costUSD || 0), 0);
    const committed = prs.filter(pr => pr.donor === donor.name && pr.stage < 6).reduce((s, pr) => s + (pr.costUSD || pr.estCost), 0);
    const totalSpent = baseSpent + prSpent;
    const available = total - totalSpent - committed;
    const usedPct = pct(totalSpent + committed, total);
    return { ...donor, total, totalSpent, committed, available, usedPct };
  }).filter(d => budgetLines.some(b => b.donor === d.name));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {donorTotals.map(d => {
          const { badge } = healthColor(d.usedPct);
          return (
            <Card key={d.name} className="shadow-sm">
              <CardContent className="p-4">
                <p className="font-mono font-bold text-slate-800 text-sm mb-1">{d.name}</p>
                <p className="text-2xl font-bold text-slate-700 font-mono">${d.total.toLocaleString()}</p>
                <div className={`mt-2 text-xs font-bold px-2 py-0.5 rounded-full inline-block ${badge}`}>
                  {d.usedPct}% مستخدم
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {DONORS.map(donorInfo => {
        const donorLines = budgetLines.filter(b => b.donor === donorInfo.name);
        if (donorLines.length === 0) return null;

        const donorTotal  = donorLines.reduce((s, l) => s + l.total, 0);
        const baseSpent   = donorLines.reduce((s, l) => s + l.spent, 0);
        const prSpent     = prs.filter(pr => pr.donor === donorInfo.name && pr.stage === 6).reduce((s, pr) => s + (pr.costUSD || 0), 0);
        const committed   = prs.filter(pr => pr.donor === donorInfo.name && pr.stage < 6).reduce((s, pr) => s + (pr.costUSD || pr.estCost), 0);
        const totalSpent  = baseSpent + prSpent;
        const available   = donorTotal - totalSpent - committed;
        const usedPct     = pct(totalSpent + committed, donorTotal);
        const { badge, dot } = healthColor(usedPct);

        return (
          <Card key={donorInfo.name} className="shadow-sm border-slate-200 overflow-hidden">
            <CardHeader className="bg-slate-50 border-b border-slate-100 py-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <CardTitle className="text-lg font-bold text-slate-800 font-mono">{donorInfo.name}</CardTitle>
                  {(donorInfo.start || donorInfo.end) && (
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" />
                      {donorInfo.start || "—"} → {donorInfo.end || "—"}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 text-sm font-mono">
                  <div className="text-right space-y-0.5">
                    <p className="text-slate-400 text-xs">الإجمالي</p>
                    <p className="font-bold text-slate-800">${donorTotal.toLocaleString()}</p>
                  </div>
                  <div className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${badge}`}>
                    <span className={`w-2 h-2 rounded-full ${dot}`} />
                    {usedPct}% مستخدم
                  </div>
                </div>
              </div>
              <div className="mt-3 h-2.5 bg-slate-200 rounded-full flex overflow-hidden">
                <div className="bg-red-500  transition-all duration-700 rounded-r-full" style={{ width: `${pct(totalSpent, donorTotal)}%` }} />
                <div className="bg-amber-400 transition-all duration-700" style={{ width: `${pct(committed, donorTotal)}%` }} />
                <div className="bg-emerald-400 flex-1 rounded-l-full" />
              </div>
              <div className="flex justify-between text-xs text-slate-500 font-mono mt-1.5">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> مصروف: ${totalSpent.toLocaleString()}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> التزامات: ${committed.toLocaleString()}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> متاح: ${available.toLocaleString()}</span>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="divide-y divide-slate-50">
                {donorLines.map(line => {
                  const dSpent    = prs.filter(pr => pr.donor === line.donor && pr.code === line.code && pr.stage === 6).reduce((s, pr) => s + (pr.costUSD || 0), 0);
                  const comm      = prs.filter(pr => pr.donor === line.donor && pr.code === line.code && pr.stage < 6).reduce((s, pr) => s + (pr.costUSD || pr.estCost), 0);
                  const lSpent    = line.spent + dSpent;
                  const lAvail    = line.total - lSpent - comm;
                  const lUsedPct  = pct(lSpent + comm, line.total);
                  const lh        = healthColor(lUsedPct);

                  return (
                    <div key={line.code} className="px-5 py-4 hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-mono font-bold text-slate-700 text-sm bg-slate-100 px-2 py-0.5 rounded">{line.code}</span>
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${lh.badge}`}>
                              {lUsedPct}%
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 leading-snug">{line.desc}</p>
                        </div>
                        <div className="text-left font-mono text-xs space-y-1 shrink-0 text-right">
                          <div className="text-slate-400">الإجمالي: <strong className="text-slate-700">${line.total.toLocaleString()}</strong></div>
                          {lSpent > 0 && <div className="text-red-600">مصروف: ${lSpent.toLocaleString()}</div>}
                          {comm > 0   && <div className="text-amber-600">التزامات: ${comm.toLocaleString()}</div>}
                          <div className={`font-bold ${lAvail < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                            متاح: ${lAvail.toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full flex overflow-hidden shadow-inner">
                        <div className="bg-red-500  transition-all duration-500" style={{ width: `${pct(lSpent, line.total)}%` }} />
                        <div className="bg-amber-400 transition-all duration-500" style={{ width: `${pct(comm, line.total)}%` }} />
                        <div className="bg-emerald-400 flex-1" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
