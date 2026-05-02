import { useStore } from "@/data/store";
import { DONORS } from "@/data/initialData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function BudgetView() {
  const { state } = useStore();
  const { budgetLines, prs } = state;

  return (
    <div className="space-y-8">
      {DONORS.map(donorInfo => {
        const donorLines = budgetLines.filter(b => b.donor === donorInfo.name);
        if (donorLines.length === 0) return null;

        const donorTotal = donorLines.reduce((sum, l) => sum + l.total, 0);
        
        return (
          <Card key={donorInfo.name} className="shadow-sm border-slate-200">
            <CardHeader className="bg-slate-50 border-b border-slate-100 flex flex-row items-center justify-between pb-4">
              <div>
                <CardTitle className="text-xl text-slate-800">{donorInfo.name}</CardTitle>
                <p className="text-sm text-slate-500 mt-1">
                  {donorInfo.start && donorInfo.end ? `المدة: ${donorInfo.start} إلى ${donorInfo.end}` : 'مستمر'}
                </p>
              </div>
              <div className="text-left font-mono bg-white px-4 py-2 rounded-md border border-slate-200 shadow-sm">
                إجمالي المنحة: <span className="font-bold text-slate-800">${donorTotal.toLocaleString()}</span>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {donorLines.map(line => {
                  const dynamicSpent = prs.filter(pr => pr.donor === line.donor && pr.code === line.code && pr.stage === 6).reduce((sum, pr) => sum + (pr.costUSD || 0), 0);
                  const committed = prs.filter(pr => pr.donor === line.donor && pr.code === line.code && pr.stage < 6).reduce((sum, pr) => sum + (pr.costUSD || pr.estCost), 0);
                  
                  const totalSpent = line.spent + dynamicSpent;
                  const available = line.total - totalSpent - committed;

                  const pSpent = (totalSpent / line.total) * 100;
                  const pCommitted = (committed / line.total) * 100;

                  return (
                    <div key={line.code} className="p-6 hover:bg-slate-50 transition-colors">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex-1 pr-8">
                          <h4 className="font-bold text-slate-800 font-mono text-lg mb-1">{line.code}</h4>
                          <p className="text-slate-600 text-sm leading-relaxed">{line.desc}</p>
                        </div>
                        <div className="text-left space-y-1 font-mono text-sm">
                          <div className="text-slate-500">الميزانية: <span className="font-medium text-slate-800">${line.total.toLocaleString()}</span></div>
                          <div className="text-red-600">مصروف: ${totalSpent.toLocaleString()}</div>
                          <div className="text-amber-600">التزامات: ${committed.toLocaleString()}</div>
                          <div className="text-emerald-600 font-bold">متاح: ${available.toLocaleString()}</div>
                        </div>
                      </div>
                      
                      <div className="h-4 w-full bg-slate-100 rounded-full flex overflow-hidden shadow-inner">
                        <div className="h-full bg-red-500 transition-all duration-500" style={{ width: `${pSpent}%` }} title={`مصروف: $${totalSpent}`} />
                        <div className="h-full bg-amber-400 transition-all duration-500" style={{ width: `${pCommitted}%` }} title={`التزامات: $${committed}`} />
                        <div className="h-full bg-emerald-500" style={{ width: `${100 - pSpent - pCommitted}%` }} title={`متاح: $${available}`} />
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