import { useStore } from "@/data/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PR } from "@/data/initialData";
import { FileText, AlertCircle, DollarSign, Wallet, AlertTriangle } from "lucide-react";

export default function Dashboard() {
  const { state } = useStore();
  const { prs, budgetLines } = state;

  const totalPRs = prs.length;
  const activePRs = prs.filter(pr => pr.stage < 6).length;
  const totalCommitted = prs.filter(pr => pr.stage < 6).reduce((sum, pr) => sum + (pr.costUSD || pr.estCost), 0);
  
  const totalBudget = budgetLines.reduce((sum, line) => sum + line.total, 0);
  
  // Calculate dynamic spent from stage 6 PRs
  const dynamicSpent = prs.filter(pr => pr.stage === 6 && pr.costUSD).reduce((sum, pr) => sum + (pr.costUSD || 0), 0);
  const totalSpent = budgetLines.reduce((sum, line) => sum + line.spent, 0) + dynamicSpent;
  
  const availableBudget = totalBudget - totalSpent - totalCommitted;

  const stageCounts = [1, 2, 3, 4, 5, 6].map(stage => ({
    stage,
    count: prs.filter(pr => pr.stage === stage).length
  }));

  const stageNames = [
    "الاستلام", 
    "عروض الأسعار", 
    "أمر الشراء", 
    "قيد التسليم", 
    "الملف المالي", 
    "مكتمل"
  ];

  const stageColors = [
    "bg-slate-300", 
    "bg-blue-300", 
    "bg-indigo-300", 
    "bg-orange-300", 
    "bg-purple-300", 
    "bg-emerald-400"
  ];

  const today = new Date().toISOString().split('T')[0]; // naive date compare
  const parseDate = (d: string) => {
    if (!d) return new Date(0);
    return new Date(d);
  };
  const now = new Date();
  
  const overduePRs = prs.filter(pr => {
    if (pr.stage === 6 || pr.actualDel) return false;
    if (!pr.reqDelivery) return false;
    return parseDate(pr.reqDelivery) < now;
  });

  // Calculate budget summary by donor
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
    
    return {
      donor,
      total: donorTotal,
      spent: totalDonorSpent,
      committed: prCommitted,
      available
    };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-800 mb-6">لوحة القيادة</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-blue-500 shadow-sm">
          <CardContent className="p-6 flex items-center justify-between">
            <div className="bg-blue-100 p-3 rounded-full">
              <FileText className="h-6 w-6 text-blue-600" />
            </div>
            <div className="text-left">
              <p className="text-sm font-medium text-slate-500">إجمالي الطلبات</p>
              <h3 className="text-3xl font-bold text-slate-800 font-mono">{totalPRs}</h3>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-l-4 border-l-orange-500 shadow-sm">
          <CardContent className="p-6 flex items-center justify-between">
            <div className="bg-orange-100 p-3 rounded-full">
              <AlertCircle className="h-6 w-6 text-orange-600" />
            </div>
            <div className="text-left">
              <p className="text-sm font-medium text-slate-500">طلبات نشطة</p>
              <h3 className="text-3xl font-bold text-slate-800 font-mono">{activePRs}</h3>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-l-4 border-l-purple-500 shadow-sm">
          <CardContent className="p-6 flex items-center justify-between">
            <div className="bg-purple-100 p-3 rounded-full">
              <DollarSign className="h-6 w-6 text-purple-600" />
            </div>
            <div className="text-left">
              <p className="text-sm font-medium text-slate-500">إجمالي الالتزامات</p>
              <h3 className="text-3xl font-bold text-slate-800 font-mono">${totalCommitted.toLocaleString()}</h3>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-l-4 border-l-emerald-500 shadow-sm">
          <CardContent className="p-6 flex items-center justify-between">
            <div className="bg-emerald-100 p-3 rounded-full">
              <Wallet className="h-6 w-6 text-emerald-600" />
            </div>
            <div className="text-left">
              <p className="text-sm font-medium text-slate-500">الميزانية المتاحة</p>
              <h3 className="text-3xl font-bold text-slate-800 font-mono">${availableBudget.toLocaleString()}</h3>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
        <Card className="col-span-1 lg:col-span-2 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">مسار الطلبات (Pipeline)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {stageCounts.map((s, i) => (
                <div key={s.stage} className="flex items-center gap-4">
                  <div className="w-24 text-sm text-slate-600 font-medium whitespace-nowrap text-right">
                    {stageNames[i]}
                  </div>
                  <div className="flex-1 bg-slate-100 rounded-full h-4 overflow-hidden relative">
                    <div 
                      className={`h-full ${stageColors[i]} transition-all duration-500 rounded-full`}
                      style={{ width: `${Math.max(5, (s.count / Math.max(1, totalPRs)) * 100)}%` }}
                    />
                  </div>
                  <div className="w-8 text-left font-mono font-bold text-slate-700">
                    {s.count}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-1 shadow-sm border-orange-200 bg-orange-50/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-orange-800">
              <AlertTriangle className="h-5 w-5" />
              طلبات متأخرة التسليم
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overduePRs.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">لا يوجد طلبات متأخرة</p>
            ) : (
              <div className="space-y-3">
                {overduePRs.map(pr => (
                  <div key={pr.id} className="bg-white p-3 rounded border border-orange-100 shadow-sm flex flex-col gap-1">
                    <div className="flex justify-between items-center">
                      <span className="font-mono text-sm font-bold text-slate-700">{pr.id}</span>
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded font-medium">متأخر</span>
                    </div>
                    <p className="text-sm text-slate-600 truncate">{pr.desc}</p>
                    <div className="text-xs text-slate-500 flex justify-between mt-1">
                      <span>تاريخ التسليم المطلوب:</span>
                      <span className="font-mono text-red-600">{pr.reqDelivery}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">ملخص الميزانية حسب المانح</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {donorBudgets.map(db => (
              <div key={db.donor} className="space-y-2">
                <div className="flex justify-between text-sm font-medium">
                  <span className="text-slate-800">{db.donor}</span>
                  <span className="font-mono">${db.total.toLocaleString()}</span>
                </div>
                <div className="h-3 w-full bg-slate-100 rounded-full flex overflow-hidden">
                  <div className="h-full bg-red-500" style={{ width: `${(db.spent / db.total) * 100}%` }} title={`مصروف: $${db.spent}`} />
                  <div className="h-full bg-amber-400" style={{ width: `${(db.committed / db.total) * 100}%` }} title={`التزامات: $${db.committed}`} />
                  <div className="h-full bg-emerald-500" style={{ width: `${(db.available / db.total) * 100}%` }} title={`متاح: $${db.available}`} />
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500"></div> مصروف: ${db.spent.toLocaleString()}</div>
                  <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-amber-400"></div> التزامات: ${db.committed.toLocaleString()}</div>
                  <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> متاح: ${db.available.toLocaleString()}</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}