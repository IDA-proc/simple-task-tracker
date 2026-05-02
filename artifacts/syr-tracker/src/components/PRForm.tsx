import { useState, useMemo } from "react";
import { PR, BudgetLine, Location } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useStore } from "@/data/store";

interface PRFormProps {
  onClose: () => void;
  onSubmit: (pr: Partial<PR>) => void;
  budgetLines: BudgetLine[];
  locations: Location[];
  donors: string[];
}

export function PRForm({ onClose, onSubmit, budgetLines, locations, donors }: PRFormProps) {
  const { state } = useStore();
  const [donor, setDonor] = useState("");
  const [code, setCode] = useState("");
  const [area, setArea] = useState("");
  const [center, setCenter] = useState("");
  const [requestor, setRequestor] = useState("");
  const [estCost, setEstCost] = useState("");
  const [reqDelivery, setReqDelivery] = useState("");
  const [desc, setDesc] = useState("");

  const filteredCodes = budgetLines.filter(b => b.donor === donor);
  const selectedLine = filteredCodes.find(b => b.code === code);
  
  const areas = Array.from(new Set(locations.map(l => l.area)));
  const filteredCenters = locations.filter(l => l.area === area);

  // Compute exact available budget
  const availableBudget = useMemo(() => {
    if (!selectedLine) return 0;
    const dynamicSpent = state.prs.filter(pr => pr.donor === selectedLine.donor && pr.code === selectedLine.code && pr.stage === 6).reduce((sum, pr) => sum + (pr.costUSD || 0), 0);
    const committed = state.prs.filter(pr => pr.donor === selectedLine.donor && pr.code === selectedLine.code && pr.stage < 6).reduce((sum, pr) => sum + (pr.costUSD || pr.estCost), 0);
    return selectedLine.total - selectedLine.spent - dynamicSpent - committed;
  }, [selectedLine, state.prs]);

  const costNum = Number(estCost) || 0;
  const isOverBudget = costNum > availableBudget;
  const isNearBudget = costNum > availableBudget * 0.8 && !isOverBudget;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      donor,
      code,
      area,
      center,
      requestor,
      estCost: costNum,
      reqDelivery,
      desc
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">إنشاء طلب شراء جديد (PR)</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>المانح</Label>
              <Select value={donor} onValueChange={(val) => { setDonor(val); setCode(""); }}>
                <SelectTrigger dir="rtl"><SelectValue placeholder="اختر المانح" /></SelectTrigger>
                <SelectContent dir="rtl">
                  {donors.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>بند الميزانية (Code)</Label>
              <Select value={code} onValueChange={setCode} disabled={!donor}>
                <SelectTrigger dir="rtl"><SelectValue placeholder="اختر البند" /></SelectTrigger>
                <SelectContent dir="rtl">
                  {filteredCodes.map(c => <SelectItem key={c.code} value={c.code} className="font-mono">{c.code}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedLine && (
            <div className="bg-slate-50 p-4 rounded-md border border-slate-200 text-sm">
              <p className="font-medium text-slate-800 mb-2">{selectedLine.desc}</p>
              <div className="flex justify-between text-slate-600 font-mono">
                <span>الإجمالي: ${selectedLine.total}</span>
                <span>المتاح: ${availableBudget}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>المنطقة</Label>
              <Select value={area} onValueChange={(val) => { setArea(val); setCenter(""); }}>
                <SelectTrigger dir="rtl"><SelectValue placeholder="اختر المنطقة" /></SelectTrigger>
                <SelectContent dir="rtl">
                  {areas.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>المركز / الموقع</Label>
              <Select value={center} onValueChange={setCenter} disabled={!area}>
                <SelectTrigger dir="rtl"><SelectValue placeholder="اختر المركز" /></SelectTrigger>
                <SelectContent dir="rtl">
                  {filteredCenters.map(c => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>مقدم الطلب (Requestor)</Label>
              <Input required value={requestor} onChange={e => setRequestor(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>تاريخ التسليم المطلوب</Label>
              <Input type="date" required value={reqDelivery} onChange={e => setReqDelivery(e.target.value)} className="font-mono text-right" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>التكلفة التقديرية (USD)</Label>
            <Input type="number" required min="1" value={estCost} onChange={e => setEstCost(e.target.value)} className="font-mono" />
            {code && costNum > 0 && (
              <div className={`flex items-center gap-2 text-sm mt-1 p-2 rounded ${isOverBudget ? 'bg-red-50 text-red-700' : isNearBudget ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                {isOverBudget ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                {isOverBudget ? 'تجاوز الميزانية المتاحة!' : isNearBudget ? 'تنبيه: اقتراب من استنفاد الميزانية' : 'الميزانية تغطي التكلفة'}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label>الوصف</Label>
            <Textarea required value={desc} onChange={e => setDesc(e.target.value)} rows={3} />
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button type="submit" disabled={!donor || !code || !area || !center || isOverBudget}>إنشاء الطلب</Button>
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}