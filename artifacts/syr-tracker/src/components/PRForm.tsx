import { useState, useMemo } from "react";
import { useLang, useT } from "@/i18n/LanguageContext";
import { PR, BudgetLine, Location, DONORS, loadProcThresholds, suggestThreshold } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, CheckCircle2, AlertTriangle, CalendarDays, DollarSign, Sparkles } from "lucide-react";
import { useStore } from "@/data/store";

interface PRFormProps {
  onClose: () => void;
  onSubmit: (pr: Partial<PR>) => void;
  budgetLines: BudgetLine[];
  locations: Location[];
  donors: string[];
}

export function PRForm({ onClose, onSubmit, budgetLines, locations, donors }: PRFormProps) {
  const t = useT();
  const { isEn } = useLang();
  const { state } = useStore();
  const [donor, setDonor] = useState("");
  const [code, setCode] = useState("");
  const [area, setArea] = useState("");
  const [center, setCenter] = useState("");
  const [requestor, setRequestor] = useState("");
  const [estCost, setEstCost] = useState("");
  const [reqDelivery, setReqDelivery] = useState("");
  const [desc, setDesc] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [procurementMethod, setProcurementMethod] = useState("");

  const thresholds = useMemo(() => loadProcThresholds(), []);

  const filteredCodes = budgetLines.filter(b => b.donor === donor);
  const selectedLine = filteredCodes.find(b => b.code === code);
  const donorInfo = DONORS.find(d => d.name === donor);

  const areas = Array.from(new Set(locations.filter(l => l.active).map(l => l.area)));
  const filteredCenters = locations.filter(l => l.active && l.area === area);

  const { dynamicSpent, committed, available } = useMemo(() => {
    if (!selectedLine) return { dynamicSpent: 0, committed: 0, available: 0 };
    const dSpent = state.prs
      .filter(pr => pr.donor === selectedLine.donor && pr.code === selectedLine.code && pr.stage === 6)
      .reduce((s, pr) => s + (pr.costUSD || 0), 0);
    const comm = state.prs
      .filter(pr => pr.donor === selectedLine.donor && pr.code === selectedLine.code && pr.stage < 6)
      .reduce((s, pr) => s + (pr.costUSD || pr.estCost), 0);
    return {
      dynamicSpent: dSpent,
      committed: comm,
      available: selectedLine.total - selectedLine.spent - dSpent - comm,
    };
  }, [selectedLine, state.prs]);

  const costNum = Number(estCost) || 0;
  const isOverBudget = costNum > 0 && costNum > available;
  const isNearBudget = costNum > 0 && costNum > available * 0.8 && !isOverBudget;
  const isOkBudget   = costNum > 0 && !isOverBudget && !isNearBudget;

  // Auto-suggest threshold when amount changes (only if user hasn't manually chosen one)
  const suggestedThreshold = useMemo(() =>
    costNum > 0 ? suggestThreshold(costNum, thresholds) : null,
  [costNum, thresholds]);

  const [overBudgetConfirmed, setOverBudgetConfirmed] = useState(false);

  // Preview the ID that will be generated from the effective date
  const previewId = useMemo(() => {
    const d = new Date(effectiveDate);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yy = String(d.getFullYear()).slice(-2);
    const nn = String(state.prs.length + 1).padStart(3, "0");
    return `SYR-${mm}${yy}-${nn}`;
  }, [effectiveDate, state.prs.length]);

  const isBackdated = effectiveDate < new Date().toISOString().split("T")[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!donor || !code || !area || !center) return;
    if (isOverBudget && !overBudgetConfirmed) {
      setOverBudgetConfirmed(true);
      return;
    }
    const effDate = new Date(effectiveDate);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const resolvedMethod = procurementMethod || suggestedThreshold?.name || "";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (onSubmit as (d: any) => void)({
      date: effDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      donor, code, area, center, requestor,
      estCost: costNum,
      reqDelivery,
      desc,
      procurementMethod: resolvedMethod,
      _effectiveDate: effectiveDate,
    });
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[680px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-blue-800">{t("إنشاء طلب شراء جديد", "Create New Purchase Request")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5 pt-2">

          {/* ── Effective date + ID preview ── */}
          <div className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center gap-4 ${isBackdated ? "bg-amber-50 border-amber-200" : "bg-blue-50 border-blue-200"}`}>
            <div className="space-y-1 flex-1">
              <Label className={`text-xs font-bold uppercase tracking-wide ${isBackdated ? "text-amber-700" : "text-blue-700"}`}>
                {t("تاريخ الطلب الفعلي", "Effective Request Date")}
              </Label>
              <input
                type="date"
                value={effectiveDate}
                onChange={e => setEffectiveDate(e.target.value)}
                max={new Date().toISOString().split("T")[0]}
                className="border border-slate-300 rounded-md px-3 py-1.5 text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-300 w-full font-mono"
              />
              {isBackdated && (
                <p className="text-xs text-amber-600 font-medium">
                  ⚠️ {t(`تاريخ بأثر رجعي — الرقم سيعكس شهر ${new Date(effectiveDate).toLocaleDateString("ar-SY", { month: "long", year: "numeric" })}`, `Backdated — ID will reflect ${new Date(effectiveDate).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}`)}
                </p>
              )}
              {!isBackdated && (
                <p className="text-xs text-blue-500">{t("التاريخ الذي يتحكم في الشهر ضمن الرقم التسلسلي", "Controls the month in the sequential PR number")}</p>
              )}
            </div>
            <div className="text-center shrink-0">
              <p className="text-xs text-slate-400 mb-1">{t("الرقم المتوقع", "Expected ID")}</p>
              <span className={`font-mono font-bold text-lg px-3 py-1.5 rounded-lg border-2 ${isBackdated ? "bg-amber-100 border-amber-300 text-amber-800" : "bg-blue-100 border-blue-300 text-blue-800"}`}>
                {previewId}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("المانح", "Donor")}</Label>
              <Select value={donor} onValueChange={v => { setDonor(v); setCode(""); }}>
                <SelectTrigger data-testid="select-donor"><SelectValue placeholder={t("اختر المانح", "Select donor")} /></SelectTrigger>
                <SelectContent>
                  {donors.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("بند الميزانية", "Budget Line")}</Label>
              <Select value={code} onValueChange={setCode} disabled={!donor}>
                <SelectTrigger data-testid="select-budget-code"><SelectValue placeholder={donor ? t("اختر البند", "Select code") : t("— اختر المانح أولاً —", "— Select donor first —")} /></SelectTrigger>
                <SelectContent>
                  {filteredCodes.map(c => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="font-mono font-bold">{c.code}</span>
                      <span className="text-slate-500 text-xs mr-2">— {c.desc.substring(0, 40)}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedLine && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 pt-3 pb-2 border-b border-slate-100">
                <p className="text-sm font-medium text-slate-800 leading-relaxed">{selectedLine.desc}</p>
              </div>
              <div className="grid grid-cols-2 gap-0 divide-x divide-x-reverse divide-slate-100">
                {donorInfo && (
                  <div className="px-4 py-3 flex items-start gap-2">
                    <CalendarDays className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide mb-0.5">{t("مدة المشروع", "Project Period")}</p>
                      <p className="text-xs font-mono text-slate-700">
                        {donorInfo.start || "—"} → {donorInfo.end || "—"}
                      </p>
                    </div>
                  </div>
                )}
                <div className="px-4 py-3 flex items-start gap-2">
                  <DollarSign className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide mb-0.5">{t("الميزانية", "Budget")}</p>
                    <div className="text-xs font-mono space-y-0.5">
                      <div className="text-slate-600">{t("إجمالي:", "Total:")} <strong>${selectedLine.total.toLocaleString()}</strong></div>
                      <div className="text-red-600">{t("مصروف:", "Spent:")} ${(selectedLine.spent + dynamicSpent).toLocaleString()}</div>
                      <div className="text-amber-600">{t("التزامات:", "Committed:")} ${committed.toLocaleString()}</div>
                      <div className="text-emerald-700 font-bold">{t("متاح:", "Available:")} ${available.toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="h-2 bg-slate-100 flex overflow-hidden">
                <div className="bg-red-400" style={{ width: `${Math.min(100, ((selectedLine.spent + dynamicSpent) / selectedLine.total) * 100)}%` }} />
                <div className="bg-amber-400" style={{ width: `${Math.min(100, (committed / selectedLine.total) * 100)}%` }} />
                <div className="bg-emerald-400 flex-1" />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("المنطقة", "Region")}</Label>
              <Select value={area} onValueChange={v => { setArea(v); setCenter(""); }}>
                <SelectTrigger data-testid="select-area"><SelectValue placeholder={t("اختر المنطقة", "Select region")} /></SelectTrigger>
                <SelectContent>
                  {areas.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("موقع التسليم", "Delivery Location")}</Label>
              <Select value={center} onValueChange={setCenter} disabled={!area}>
                <SelectTrigger data-testid="select-center"><SelectValue placeholder={area ? t("اختر الموقع", "Select location") : t("— اختر المنطقة أولاً —", "— Select region first —")} /></SelectTrigger>
                <SelectContent>
                  {filteredCenters.map(c => (
                    <SelectItem key={c.name} value={c.name}>
                      {c.name}
                      <span className="text-xs text-slate-400 mr-1">({c.type})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("مقدم الطلب", "Requestor")}</Label>
              <Input required value={requestor} onChange={e => setRequestor(e.target.value)} placeholder={t("الاسم الكامل", "Full name")} data-testid="input-requestor" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("تاريخ التسليم المطلوب", "Requested Delivery Date")}</Label>
              <Input type="date" required value={reqDelivery} onChange={e => setReqDelivery(e.target.value)} className="font-mono" data-testid="input-req-delivery" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("التكلفة التقديرية (USD)", "Estimated Cost (USD)")}</Label>
            <Input
              type="number" required min="1"
              value={estCost} onChange={e => setEstCost(e.target.value)}
              className="font-mono text-lg"
              placeholder="0"
              data-testid="input-est-cost"
            />
            {code && costNum > 0 && (
              <div className={`flex items-center gap-2 text-sm p-3 rounded-lg border ${
                isOverBudget  ? "bg-red-50 border-red-200 text-red-700"
                : isNearBudget ? "bg-amber-50 border-amber-200 text-amber-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-700"
              }`}>
                {isOverBudget
                  ? <AlertCircle className="h-4 w-4 shrink-0" />
                  : isNearBudget
                  ? <AlertTriangle className="h-4 w-4 shrink-0" />
                  : <CheckCircle2 className="h-4 w-4 shrink-0" />
                }
                <span className="font-medium">
                  {isOverBudget
                    ? t(`تجاوز الميزانية! المتاح: $${available.toLocaleString()}`, `Over budget! Available: $${available.toLocaleString()}`)
                    : isNearBudget
                    ? t(`تنبيه: يستهلك ${Math.round((costNum / available) * 100)}% من الرصيد — سيتبقى $${(available - costNum).toLocaleString()}`, `Warning: uses ${Math.round((costNum / available) * 100)}% of balance — $${(available - costNum).toLocaleString()} remaining`)
                    : t(`ميزانية كافية — سيتبقى $${(available - costNum).toLocaleString()}`, `Sufficient budget — $${(available - costNum).toLocaleString()} remaining`)
                  }
                </span>
              </div>
            )}
          </div>

          {/* ── Procurement threshold suggestion ── */}
          <div className="space-y-2">
            <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("عتبة الشراء", "Procurement Method")}</Label>
            <div className="flex items-center gap-3">
              <Select value={procurementMethod} onValueChange={v => setProcurementMethod(v === "_clear" ? "" : v)}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder={
                    suggestedThreshold
                      ? t(`مقترح: ${suggestedThreshold.name}`, `Suggested: ${suggestedThreshold.name}`)
                      : t("اختر عتبة الشراء (اختياري)", "Select method (optional)")
                  } />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_clear">{t("— بدون تحديد —", "— None —")}</SelectItem>
                  {thresholds.map(th => (
                    <SelectItem key={th.id} value={th.name}>
                      <span className="font-semibold">{th.name}</span>
                      {!th.isEmergency && (
                        <span className="text-xs text-slate-500 mr-2">
                          ${th.minAmount.toLocaleString()}{th.maxAmount != null ? ` — $${th.maxAmount.toLocaleString()}` : "+"}
                        </span>
                      )}
                      {th.isEmergency && <span className="text-xs text-rose-500 mr-2">{t("طوارئ — أي مبلغ", "Emergency — any amount")}</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {suggestedThreshold && !procurementMethod && (
                <div className="flex items-center gap-1.5 text-xs bg-blue-50 border border-blue-200 text-blue-700 rounded-lg px-3 py-2 shrink-0">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t("مقترح تلقائياً:", "Auto-suggested:")} <strong>{suggestedThreshold.name}</strong></span>
                </div>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {t("تُحدَّد تلقائياً حسب التكلفة التقديرية — يمكنك تغييرها", "Auto-set based on estimated cost — you can override it")}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("الوصف التفصيلي", "Detailed Description")}</Label>
            <Textarea required value={desc} onChange={e => setDesc(e.target.value)} rows={3} placeholder={t("وصف تفصيلي للطلب…", "Detailed description of the request…")} data-testid="textarea-desc" />
          </div>

          {overBudgetConfirmed && isOverBudget && (
            <div className="bg-red-50 border border-red-300 rounded-lg p-3 text-sm text-red-800 font-medium">
              ⚠️ {t('التكلفة تتجاوز الميزانية المتاحة. اضغط "إنشاء الطلب" مرة أخرى للتأكيد، أو عدّل التكلفة.', 'Cost exceeds available budget. Click "Create PR" again to confirm, or adjust the cost.')}
            </div>
          )}

          <DialogFooter className="gap-2 sm:justify-start pt-2 border-t border-slate-100">
            <Button
              type="submit"
              disabled={!donor || !code || !area || !center || !requestor || !desc}
              className={overBudgetConfirmed && isOverBudget ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"}
              data-testid="btn-submit-pr"
            >
              {overBudgetConfirmed && isOverBudget
                ? t("تأكيد الإنشاء رغم تجاوز الميزانية", "Confirm create (over budget)")
                : t("إنشاء الطلب", "Create PR")}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} data-testid="btn-cancel-pr">{t("إلغاء", "Cancel")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
