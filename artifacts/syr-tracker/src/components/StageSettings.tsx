import { useState, useRef } from "react";
import { loadSettingsAudit, SettingsAuditEntry } from "@/data/initialData";
import {
  STAGE_RULES, StageRule,
  loadSupplierCategories, saveSupplierCategories, DEFAULT_SUPPLIER_CATEGORIES,
  DeptStaff, loadDeptStaff, saveDeptStaff, DEFAULT_DEPT_STAFF,
  loadProcStatuses, saveProcStatuses, DEFAULT_PROC_STATUSES,
  loadFinStatuses, saveFinStatuses, DEFAULT_FIN_STATUSES,
  ProcurementThreshold, Signatory, AppUser,
  loadProcThresholds, saveProcThresholds, DEFAULT_PROC_THRESHOLDS,
} from "@/data/initialData";
import { useStore } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { api } from "@/data/api";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Settings2, ChevronLeft, CheckCircle, Tags, Plus, Trash2, RotateCcw, GripVertical, Users, ClipboardList, Banknote, TrendingUp, Download, Upload, AlertTriangle, Database, PenLine } from "lucide-react";

const STAGE_SETTINGS_KEY = "syr_stage_rules_v1";

const COLOR_PALETTE: { value: string; hex: string; label: string; labelEn: string }[] = [
  { value: "bg-slate-400",   hex: "#94a3b8", label: "رمادي",        labelEn: "Gray" },
  { value: "bg-blue-500",    hex: "#3b82f6", label: "أزرق",         labelEn: "Blue" },
  { value: "bg-indigo-500",  hex: "#6366f1", label: "نيلي",         labelEn: "Indigo" },
  { value: "bg-violet-500",  hex: "#8b5cf6", label: "بنفسجي فاتح",  labelEn: "Violet" },
  { value: "bg-purple-500",  hex: "#a855f7", label: "بنفسجي",       labelEn: "Purple" },
  { value: "bg-pink-500",    hex: "#ec4899", label: "وردي",         labelEn: "Pink" },
  { value: "bg-rose-500",    hex: "#f43f5e", label: "أحمر وردي",    labelEn: "Rose" },
  { value: "bg-orange-500",  hex: "#f97316", label: "برتقالي",      labelEn: "Orange" },
  { value: "bg-amber-500",   hex: "#f59e0b", label: "عنبري",        labelEn: "Amber" },
  { value: "bg-yellow-500",  hex: "#eab308", label: "أصفر",         labelEn: "Yellow" },
  { value: "bg-teal-500",    hex: "#14b8a6", label: "زيتي",         labelEn: "Teal" },
  { value: "bg-emerald-500", hex: "#10b981", label: "أخضر",         labelEn: "Green" },
  { value: "bg-cyan-500",    hex: "#06b6d4", label: "سماوي",        labelEn: "Cyan" },
  { value: "bg-red-500",     hex: "#ef4444", label: "أحمر",         labelEn: "Red" },
];

function loadRules(): StageRule[] {
  try {
    const s = localStorage.getItem(STAGE_SETTINGS_KEY);
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return STAGE_RULES;
}

function saveRules(rules: StageRule[]) {
  localStorage.setItem(STAGE_SETTINGS_KEY, JSON.stringify(rules));
  fetch("/api/syr/settings/stageRules", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value: rules }),
  }).catch(() => {});
}

function renumber(rules: StageRule[]): StageRule[] {
  return rules.map((r, i) => ({ ...r, stage: i + 1 }));
}

function ColorPicker({ value, onChange, isEn }: { value: string; onChange: (v: string) => void; isEn: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5 mt-1">
      {COLOR_PALETTE.map(c => (
        <button
          key={c.value}
          type="button"
          title={isEn ? c.labelEn : c.label}
          onClick={() => onChange(c.value)}
          className={`w-6 h-6 rounded-full border-2 transition-all ${value === c.value ? "border-slate-800 scale-125 shadow-md" : "border-transparent hover:scale-110"}`}
          style={{ backgroundColor: c.hex }}
        />
      ))}
    </div>
  );
}

const EMPTY_STAGE: Omit<StageRule, "stage"> = {
  label: "",
  description: "",
  trigger: "",
  color: "bg-blue-500",
};

const ROLE_COLORS: Record<string, string> = {
  Admin:       "bg-slate-700 text-white",
  Management:  "bg-violet-100 text-violet-800 border border-violet-200",
  Programs:    "bg-blue-100 text-blue-800 border border-blue-200",
  Procurement: "bg-orange-100 text-orange-800 border border-orange-200",
  Logistics:   "bg-teal-100 text-teal-800 border border-teal-200",
  Finance:     "bg-purple-100 text-purple-800 border border-purple-200",
};

const ROLE_AR: Record<string, string> = {
  Management: "إدارة", Programs: "برامج", Procurement: "مشتريات",
  Logistics: "لوجستيك", Finance: "مالية", Admin: "مدير",
};
const ROLE_EN: Record<string, string> = {
  Management: "Management", Programs: "Programs", Procurement: "Procurement",
  Logistics: "Logistics", Finance: "Finance", Admin: "Admin",
};

interface SignatoriesSectionProps {
  thresholds: ProcurementThreshold[];
  selectedSignatory: Record<string, string>;
  setSelectedSignatory: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onAdd: (thresholdId: string, allUsers: AppUser[]) => void;
  onRemove: (thresholdId: string, userId: string) => void;
}

function SignatoriesSection({ thresholds, selectedSignatory, setSelectedSignatory, onAdd, onRemove }: SignatoriesSectionProps) {
  const { state } = useStore();
  const t = useT();
  const isEn = document.documentElement.lang === "en";
  const activeUsers = (state.users as AppUser[]).filter(u => u.active);

  if (thresholds.length === 0) return null;

  return (
    <div className="space-y-4 pt-2">
      <div>
        <h3 className="text-base font-bold text-slate-700 flex items-center gap-2">
          <PenLine className="h-4 w-4 text-slate-500" />
          {t("قوائم الموقّعين لكل عتبة", "Signatories per Threshold")}
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">{t("حدّد من يجب أن يوقّع على الطلب حسب عتبة الشراء — أضف أشخاصاً من أي قسم بأي عدد", "Define who must sign off on requests per procurement threshold — add any number from any department")}</p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {thresholds.map(thresh => {
          const sigs = thresh.signatories || [];
          const pickedId = selectedSignatory[thresh.id] || "";
          const alreadyAdded = sigs.map(s => s.userId);
          const available = activeUsers.filter(u => !alreadyAdded.includes(u.id));

          return (
            <Card key={thresh.id} className="shadow-none border border-slate-200">
              <CardContent className="pt-4 pb-4 px-4 space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold bg-${thresh.color}-100 text-${thresh.color}-700 border border-${thresh.color}-200`}>
                    {thresh.name}
                  </span>
                  {!thresh.isEmergency && (
                    <span className="text-xs text-slate-400 font-mono">
                      ${thresh.minAmount.toLocaleString()} — {thresh.maxAmount ? `$${thresh.maxAmount.toLocaleString()}` : "∞"}
                    </span>
                  )}
                  {thresh.isEmergency && <Badge className="text-xs bg-rose-50 text-rose-600 border border-rose-200">{t("طوارئ", "Emergency")}</Badge>}
                  <span className="text-xs text-slate-400 mr-auto">{sigs.length} {t("موقّع", "signatories")}</span>
                </div>

                {sigs.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {sigs.map((s, idx) => (
                      <div key={s.userId} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full px-2.5 py-1 text-xs">
                        <span className="text-slate-400 font-mono text-[10px] shrink-0">{idx + 1}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${ROLE_COLORS[s.role] || "bg-slate-100 text-slate-600"}`}>
                          {isEn ? (ROLE_EN[s.role] || s.role) : (ROLE_AR[s.role] || s.role)}
                        </span>
                        <span className="text-slate-700 font-medium">{s.name}</span>
                        <button
                          type="button"
                          onClick={() => onRemove(thresh.id, s.userId)}
                          className="text-slate-300 hover:text-red-500 transition-colors mr-0.5"
                          title={t("إزالة", "Remove")}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">{t("لا يوجد موقّعون — أضف من القائمة أدناه", "No signatories — add from the list below")}</p>
                )}

                <div className="flex gap-2 items-center">
                  <select
                    value={pickedId}
                    onChange={e => setSelectedSignatory(prev => ({ ...prev, [thresh.id]: e.target.value }))}
                    className="flex-1 border border-slate-200 rounded-md px-2.5 py-1.5 text-sm text-right bg-white focus:outline-none focus:ring-1 focus:ring-teal-300 text-slate-700"
                  >
                    <option value="">— {t("اختر موظفاً للإضافة", "Select staff to add")} —</option>
                    {available.map(u => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({isEn ? (ROLE_EN[u.role] || u.role) : (ROLE_AR[u.role] || u.role)} — {u.department})
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onAdd(thresh.id, activeUsers)}
                    disabled={!pickedId}
                    className="bg-teal-600 hover:bg-teal-700 gap-1 shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    {t("إضافة", "Add")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function StageSettings() {
  const t = useT();
  const isEn = document.documentElement.lang === "en";

  const [rules, setRules] = useState<StageRule[]>(loadRules);
  const [saved, setSaved] = useState(false);
  const [addingStage, setAddingStage] = useState(false);
  const [newStage, setNewStage] = useState<Omit<StageRule, "stage">>({ ...EMPTY_STAGE });

  const dragIdx    = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const [cats, setCats] = useState<string[]>(loadSupplierCategories);
  const [newCat, setNewCat] = useState("");
  const [catsSaved, setCatsSaved] = useState(false);

  const [procStatuses, setProcStatuses] = useState<string[]>(loadProcStatuses);
  const [newProcSt, setNewProcSt] = useState("");
  const [procStSaved, setProcStSaved] = useState(false);

  const [finStatuses, setFinStatuses] = useState<string[]>(loadFinStatuses);
  const [newFinSt, setNewFinSt] = useState("");
  const [finStSaved, setFinStSaved] = useState(false);

  const [thresholds, setThresholds] = useState<ProcurementThreshold[]>(loadProcThresholds);
  const [thresholdSaved, setThresholdSaved] = useState(false);
  const [newThreshold, setNewThreshold] = useState<Omit<ProcurementThreshold, "id">>({
    name: "", minAmount: 0, maxAmount: null, isEmergency: false, color: "blue",
  });
  const [editingThresholdId, setEditingThresholdId] = useState<string | null>(null);

  const [selectedSignatory, setSelectedSignatory] = useState<Record<string, string>>({});

  const handleSaveThresholds = (next: ProcurementThreshold[]) => {
    saveProcThresholds(next);
    setThresholds(next);
    setThresholdSaved(true);
    setTimeout(() => setThresholdSaved(false), 2000);
  };

  const handleAddThreshold = () => {
    const name = newThreshold.name.trim();
    if (!name || thresholds.some(th => th.name === name)) return;
    const id = Math.random().toString(36).slice(2, 9);
    handleSaveThresholds([...thresholds, { ...newThreshold, id, name }]);
    setNewThreshold({ name: "", minAmount: 0, maxAmount: null, isEmergency: false, color: "blue" });
  };

  const handleDeleteThreshold = (id: string) => {
    handleSaveThresholds(thresholds.filter(th => th.id !== id));
  };

  const handleUpdateThreshold = (id: string, field: keyof ProcurementThreshold, value: unknown) => {
    handleSaveThresholds(thresholds.map(th => th.id === id ? { ...th, [field]: value } : th));
    setEditingThresholdId(null);
  };

  const handleAddSignatory = (thresholdId: string, allUsers: AppUser[]) => {
    const userId = selectedSignatory[thresholdId];
    if (!userId) return;
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    const next = thresholds.map(th => {
      if (th.id !== thresholdId) return th;
      const already = (th.signatories || []).some(s => s.userId === userId);
      if (already) return th;
      const sig: Signatory = { userId: user.id, name: user.name, role: user.role, department: user.department };
      return { ...th, signatories: [...(th.signatories || []), sig] };
    });
    handleSaveThresholds(next);
    setSelectedSignatory(prev => ({ ...prev, [thresholdId]: "" }));
  };

  const handleRemoveSignatory = (thresholdId: string, userId: string) => {
    handleSaveThresholds(thresholds.map(th =>
      th.id !== thresholdId ? th : { ...th, signatories: (th.signatories || []).filter(s => s.userId !== userId) }
    ));
  };

  const handleResetThresholds = () => {
    handleSaveThresholds(DEFAULT_PROC_THRESHOLDS.map(th => ({ ...th })));
  };

  const [staff, setStaff] = useState<DeptStaff>(loadDeptStaff);
  const [staffSaved, setStaffSaved] = useState(false);
  const [newStaffName, setNewStaffName] = useState<Record<keyof DeptStaff, string>>({
    programs: "", procurement: "", logistics: "", finance: "",
  });

  const updateRule = (idx: number, field: keyof StageRule, value: string) => {
    setRules(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r));
    setSaved(false);
  };

  const handleDeleteStage = (idx: number) => {
    if (rules[idx].stage === 1) return;
    setRules(prev => renumber(prev.filter((_, i) => i !== idx)));
    setSaved(false);
  };

  const handleAddStage = () => {
    if (!newStage.label.trim()) return;
    const nextNum = rules.length + 1;
    setRules(prev => [...prev, { ...newStage, label: newStage.label.trim(), stage: nextNum }]);
    setNewStage({ ...EMPTY_STAGE });
    setAddingStage(false);
    setSaved(false);
  };

  const onDragStart = (idx: number) => { dragIdx.current = idx; };
  const onDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx.current !== null && dragIdx.current !== idx) setDragOver(idx);
  };
  const onDrop = (e: React.DragEvent, dropIdx: number) => {
    e.preventDefault();
    const src = dragIdx.current;
    if (src === null || src === dropIdx) { setDragOver(null); return; }
    setRules(prev => {
      const next = [...prev];
      const [moved] = next.splice(src, 1);
      next.splice(dropIdx, 0, moved);
      return renumber(next);
    });
    setSaved(false);
    dragIdx.current = null;
    setDragOver(null);
  };
  const onDragEnd = () => { dragIdx.current = null; setDragOver(null); };

  const handleSave = () => {
    saveRules(rules);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleReset = () => {
    setRules([...STAGE_RULES]);
    saveRules(STAGE_RULES);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleAddCat = () => {
    const trimmed = newCat.trim();
    if (!trimmed || cats.includes(trimmed)) return;
    setCats(prev => [...prev, trimmed]);
    setNewCat("");
    setCatsSaved(false);
  };
  const handleDeleteCat = (cat: string) => { setCats(prev => prev.filter(c => c !== cat)); setCatsSaved(false); };
  const handleSaveCats = () => { saveSupplierCategories(cats); setCatsSaved(true); setTimeout(() => setCatsSaved(false), 3000); };
  const handleResetCats = () => { setCats([...DEFAULT_SUPPLIER_CATEGORIES]); saveSupplierCategories(DEFAULT_SUPPLIER_CATEGORIES); setCatsSaved(true); setTimeout(() => setCatsSaved(false), 2000); };

  const handleAddProcSt = () => {
    const trimmed = newProcSt.trim();
    if (!trimmed || procStatuses.includes(trimmed)) return;
    const next = [...procStatuses, trimmed];
    setProcStatuses(next); saveProcStatuses(next); setNewProcSt("");
    setProcStSaved(true); setTimeout(() => setProcStSaved(false), 2000);
  };
  const handleDeleteProcSt = (s: string) => {
    const next = procStatuses.filter(x => x !== s);
    setProcStatuses(next); saveProcStatuses(next);
    setProcStSaved(true); setTimeout(() => setProcStSaved(false), 2000);
  };
  const handleResetProcSt = () => {
    setProcStatuses([...DEFAULT_PROC_STATUSES]); saveProcStatuses(DEFAULT_PROC_STATUSES);
    setProcStSaved(true); setTimeout(() => setProcStSaved(false), 2000);
  };

  const handleAddFinSt = () => {
    const trimmed = newFinSt.trim();
    if (!trimmed || finStatuses.includes(trimmed)) return;
    const next = [...finStatuses, trimmed];
    setFinStatuses(next); saveFinStatuses(next); setNewFinSt("");
    setFinStSaved(true); setTimeout(() => setFinStSaved(false), 2000);
  };
  const handleDeleteFinSt = (s: string) => {
    const next = finStatuses.filter(x => x !== s);
    setFinStatuses(next); saveFinStatuses(next);
    setFinStSaved(true); setTimeout(() => setFinStSaved(false), 2000);
  };
  const handleResetFinSt = () => {
    setFinStatuses([...DEFAULT_FIN_STATUSES]); saveFinStatuses(DEFAULT_FIN_STATUSES);
    setFinStSaved(true); setTimeout(() => setFinStSaved(false), 2000);
  };

  const handleAddStaffName = (dept: keyof DeptStaff) => {
    const name = newStaffName[dept].trim();
    if (!name || staff[dept].includes(name)) return;
    setStaff(prev => ({ ...prev, [dept]: [...prev[dept], name] }));
    setNewStaffName(prev => ({ ...prev, [dept]: "" }));
    setStaffSaved(false);
  };
  const handleDeleteStaffName = (dept: keyof DeptStaff, name: string) => {
    setStaff(prev => ({ ...prev, [dept]: prev[dept].filter(n => n !== name) }));
    setStaffSaved(false);
  };
  const handleSaveStaff = () => { saveDeptStaff(staff); setStaffSaved(true); setTimeout(() => setStaffSaved(false), 3000); };
  const handleResetStaff = () => { setStaff({ ...DEFAULT_DEPT_STAFF }); saveDeptStaff(DEFAULT_DEPT_STAFF); setStaffSaved(true); setTimeout(() => setStaffSaved(false), 2000); };

  const hexForColor = (cls: string) => COLOR_PALETTE.find(c => c.value === cls)?.hex ?? "#94a3b8";
  const colorLabel = (cls: string) => {
    const c = COLOR_PALETTE.find(x => x.value === cls);
    return c ? (isEn ? c.labelEn : c.label) : cls;
  };

  return (
    <div className="space-y-10">

      {/* ── Section 1: Stage Rules ── */}
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Settings2 className="h-6 w-6 text-slate-600" />
              {t("إعدادات مراحل الطلبات", "Request Stage Settings")}
            </h2>
            <p className="text-sm text-slate-500 mt-1">{t("عدّل مسميات المراحل وألوانها وشروط الانتقال — أو أضف مراحل جديدة", "Edit stage names, colors, and transition conditions — or add new stages")}</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={handleReset} className="gap-1">
              <RotateCcw className="h-3.5 w-3.5" />
              {t("إعادة الضبط", "Reset")}
            </Button>
            <Button onClick={handleSave} className="bg-slate-900 hover:bg-slate-800 gap-2">
              {saved && <CheckCircle className="h-4 w-4 text-emerald-400" />}
              {saved ? t("تم الحفظ", "Saved") : t("حفظ الإعدادات", "Save Settings")}
            </Button>
          </div>
        </div>

        {/* Visual pipeline flow */}
        <div className="flex items-center gap-1 overflow-x-auto pb-2">
          {rules.map((rule, i) => (
            <div key={rule.stage} className="flex items-center gap-1 shrink-0">
              <div className={`h-8 px-3 rounded-full ${rule.color} flex items-center justify-center text-white text-xs font-bold shrink-0 gap-1.5 whitespace-nowrap`}>
                <span>{rule.stage}</span>
                <span className="hidden sm:inline opacity-90">{rule.label}</span>
              </div>
              {i < rules.length - 1 && <ChevronLeft className="h-4 w-4 text-slate-300 shrink-0" />}
            </div>
          ))}
        </div>

        {/* Stage cards — draggable */}
        <div className="space-y-3">
          {rules.map((rule, idx) => {
            const isDragging   = dragIdx.current === idx;
            const isDropTarget = dragOver === idx;
            return (
              <Card
                key={`${rule.stage}-${idx}`}
                draggable
                onDragStart={() => onDragStart(idx)}
                onDragOver={e => onDragOver(e, idx)}
                onDrop={e => onDrop(e, idx)}
                onDragEnd={onDragEnd}
                className={`shadow-sm border transition-all duration-150 ${
                  isDragging   ? "opacity-40 scale-[0.98] border-slate-300"  :
                  isDropTarget ? "border-blue-400 shadow-blue-100 shadow-md ring-2 ring-blue-300 ring-offset-1" :
                  "border-slate-200"
                }`}
              >
                <CardHeader className="pb-0 pt-4 px-5">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex flex-col items-center gap-1 shrink-0 mt-1.5 cursor-grab active:cursor-grabbing select-none"
                      title={t("اسحب لإعادة الترتيب", "Drag to reorder")}
                    >
                      <GripVertical className="h-5 w-5 text-slate-300 hover:text-slate-500 transition-colors" />
                    </div>

                    <div className={`w-10 h-10 rounded-full ${rule.color} flex items-center justify-center text-white font-bold text-sm shrink-0 mt-0.5`}>
                      {rule.stage}
                    </div>

                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex-1 min-w-[180px] space-y-1">
                          <Label className="text-xs font-semibold text-slate-500">{t("اسم / مسمى المرحلة", "Stage Name / Label")}</Label>
                          <Input
                            value={rule.label}
                            onChange={e => updateRule(idx, "label", e.target.value)}
                            className="font-semibold text-slate-800"
                            placeholder={t("اسم المرحلة", "Stage name")}
                          />
                        </div>
                        <Badge variant="outline" className="text-xs self-end mb-1 shrink-0">{t("مرحلة", "Stage")} {rule.stage}</Badge>
                        {rules.length > 1 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteStage(idx)}
                            className="text-red-400 hover:text-red-600 hover:bg-red-50 self-end mb-0.5 shrink-0"
                            title={t("حذف هذه المرحلة", "Delete this stage")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-slate-500">
                          {t("لون المرحلة —", "Stage color —")}{" "}
                          <span style={{ color: hexForColor(rule.color) }} className="font-medium">
                            {colorLabel(rule.color)}
                          </span>
                        </Label>
                        <ColorPicker value={rule.color} onChange={v => updateRule(idx, "color", v)} isEn={isEn} />
                      </div>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-3 px-5 pb-4 space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-500">{t("وصف المرحلة", "Stage Description")}</Label>
                    <Input
                      value={rule.description}
                      onChange={e => updateRule(idx, "description", e.target.value)}
                      className="text-sm"
                      placeholder={t("وصف ما يحدث في هذه المرحلة", "Describe what happens in this stage")}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-500">{t("شرط الانتقال إلى هذه المرحلة", "Transition condition to this stage")}</Label>
                    <Input
                      value={rule.trigger}
                      onChange={e => updateRule(idx, "trigger", e.target.value)}
                      className="text-sm"
                      placeholder={t("ما الذي يجب تعبئته أو تنفيذه للوصول لهذه المرحلة؟", "What must be done to reach this stage?")}
                    />
                    {rule.stage === 1 && (
                      <p className="text-xs text-slate-400">{t("المرحلة الأولى — اسحبها للأعلى أو الأسفل لتغيير ترتيبها", "First stage — drag up or down to reorder")}</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Add new stage */}
        {!addingStage ? (
          <Button
            variant="outline"
            onClick={() => setAddingStage(true)}
            className="w-full border-dashed border-slate-300 text-slate-500 hover:text-slate-700 hover:border-slate-400 gap-2"
          >
            <Plus className="h-4 w-4" />
            {t("إضافة مرحلة جديدة", "Add New Stage")}
          </Button>
        ) : (
          <Card className="border-2 border-dashed border-blue-300 bg-blue-50/40 shadow-sm">
            <CardContent className="pt-5 pb-4 px-5 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <GripVertical className="h-4 w-4 text-blue-400" />
                <span className="text-sm font-bold text-blue-700">{t("مرحلة جديدة — رقم", "New Stage — #")} {rules.length + 1}</span>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">{t("اسم / مسمى المرحلة", "Stage Name")} <span className="text-red-500">*</span></Label>
                <Input
                  value={newStage.label}
                  onChange={e => setNewStage(p => ({ ...p, label: e.target.value }))}
                  placeholder={t("مثال: مراجعة قانونية", "e.g. Legal Review")}
                  autoFocus
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">
                  {t("اللون —", "Color —")}{" "}
                  <span style={{ color: hexForColor(newStage.color) }} className="font-medium">
                    {colorLabel(newStage.color)}
                  </span>
                </Label>
                <ColorPicker value={newStage.color} onChange={v => setNewStage(p => ({ ...p, color: v }))} isEn={isEn} />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">{t("وصف المرحلة", "Stage Description")}</Label>
                <Input
                  value={newStage.description}
                  onChange={e => setNewStage(p => ({ ...p, description: e.target.value }))}
                  placeholder={t("ما الذي يحدث في هذه المرحلة؟", "What happens in this stage?")}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">{t("شرط الانتقال", "Transition Condition")}</Label>
                <Input
                  value={newStage.trigger}
                  onChange={e => setNewStage(p => ({ ...p, trigger: e.target.value }))}
                  placeholder={t("ما الذي يجب تنفيذه للانتقال لهذه المرحلة؟", "What must be done to transition to this stage?")}
                />
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  onClick={handleAddStage}
                  disabled={!newStage.label.trim()}
                  className="bg-blue-600 hover:bg-blue-700 gap-1"
                >
                  <Plus className="h-4 w-4" />
                  {t("إضافة المرحلة", "Add Stage")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => { setAddingStage(false); setNewStage({ ...EMPTY_STAGE }); }}
                >
                  {t("إلغاء", "Cancel")}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 border border-slate-100">
          <strong>{t("ملاحظة:", "Note:")}</strong> {t("بعد الحفظ، تنعكس المسميات والألوان في لوحة التحكم وجدول الطلبات. يُنصح باستخدام «إعادة الضبط» إذا أردت العودة للإعدادات الأصلية.", "After saving, names and colors reflect in the dashboard and requests table. Use 'Reset' to revert to original settings.")}
        </p>
      </div>

      <div className="border-t border-slate-200" />

      {/* ── Section 2: Supplier Categories ── */}
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Tags className="h-6 w-6 text-orange-500" />
              {t("فئات الموردين", "Supplier Categories")}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {t("هذه القائمة تظهر كخيارات عند إضافة مورد جديد — أضف أو احذف الفئات حسب حاجة العمليات", "This list appears as options when adding a new supplier — add or delete categories as needed")}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleResetCats} className="gap-1 text-sm">
              <RotateCcw className="h-3.5 w-3.5" />
              {t("استعادة الافتراضي", "Restore Defaults")}
            </Button>
            <Button size="sm" onClick={handleSaveCats} className="bg-orange-600 hover:bg-orange-700 gap-2">
              {catsSaved && <CheckCircle className="h-4 w-4 text-emerald-200" />}
              {catsSaved ? t("تم الحفظ", "Saved") : t("حفظ الفئات", "Save Categories")}
            </Button>
          </div>
        </div>

        <Card className="shadow-sm">
          <CardContent className="pt-4 pb-4">
            <div className="flex flex-wrap gap-2">
              {cats.map(cat => (
                <div
                  key={cat}
                  className="flex items-center gap-1.5 bg-orange-50 border border-orange-200 rounded-full px-3 py-1 text-sm text-orange-800 group"
                >
                  <span>{cat}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCat(cat)}
                    className="text-orange-400 hover:text-red-600 transition-colors opacity-60 group-hover:opacity-100"
                    title={t("حذف الفئة", "Delete category")}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {cats.length === 0 && (
                <p className="text-sm text-slate-400 italic">{t("لا توجد فئات — أضف فئة جديدة أدناه", "No categories — add a new one below")}</p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-2 items-end">
          <div className="flex-1 space-y-1">
            <Label className="text-sm font-medium">{t("إضافة فئة جديدة", "Add New Category")}</Label>
            <Input
              value={newCat}
              onChange={e => setNewCat(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddCat(); } }}
              placeholder={t("مثال: أدوية ومستلزمات صحية", "e.g. Medicines & Medical Supplies")}
            />
          </div>
          <Button
            type="button"
            onClick={handleAddCat}
            disabled={!newCat.trim() || cats.includes(newCat.trim())}
            className="bg-orange-600 hover:bg-orange-700 gap-1"
          >
            <Plus className="h-4 w-4" />
            {t("إضافة", "Add")}
          </Button>
        </div>

        {newCat.trim() && cats.includes(newCat.trim()) && (
          <p className="text-xs text-red-500">{t("هذه الفئة موجودة بالفعل", "This category already exists")}</p>
        )}
      </div>

      <div className="border-t border-slate-200" />

      {/* ── Section 3: Procurement & Finance Statuses ── */}
      <div className="space-y-8">

        {/* 3A: Procurement Statuses */}
        <div className="space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <ClipboardList className="h-6 w-6 text-orange-500" />
                {t("حالات المشتريات", "Procurement Statuses")}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {t("قائمة الحالات التي تظهر في عمود «الحالة» وعند تعديل الطلبات", "List of statuses that appear in the status column and when editing requests")}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {procStSaved && (
                <span className="flex items-center gap-1 text-emerald-600 text-sm font-medium animate-pulse">
                  <CheckCircle className="h-4 w-4" />
                  {t("تم الحفظ تلقائياً", "Auto-saved")}
                </span>
              )}
              <Button variant="outline" size="sm" onClick={handleResetProcSt} className="gap-1 text-sm">
                <RotateCcw className="h-3.5 w-3.5" />
                {t("استعادة الافتراضي", "Restore Defaults")}
              </Button>
            </div>
          </div>

          <Card className="shadow-sm">
            <CardContent className="pt-4 pb-4">
              <div className="flex flex-wrap gap-2">
                {procStatuses.map((st, i) => (
                  <div
                    key={st}
                    className="flex items-center gap-1.5 bg-orange-50 border border-orange-200 rounded-lg px-3 py-1.5 text-sm text-orange-900 group font-medium"
                  >
                    <span className="text-orange-400 font-mono text-xs mr-1">{i + 1}</span>
                    <span>{st}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteProcSt(st)}
                      className="text-orange-400 hover:text-red-600 transition-colors opacity-50 group-hover:opacity-100 mr-0.5"
                      title={t("حذف", "Delete")}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {procStatuses.length === 0 && (
                  <p className="text-sm text-slate-400 italic">{t("لا توجد حالات — أضف حالة جديدة أدناه", "No statuses — add one below")}</p>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2 items-end">
            <div className="flex-1 space-y-1">
              <Label className="text-sm font-medium">{t("إضافة حالة مشتريات جديدة", "Add New Procurement Status")}</Label>
              <Input
                value={newProcSt}
                onChange={e => setNewProcSt(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddProcSt(); } }}
                placeholder="e.g. Under Committee Review"
                dir="ltr"
              />
            </div>
            <Button
              type="button"
              onClick={handleAddProcSt}
              disabled={!newProcSt.trim() || procStatuses.includes(newProcSt.trim())}
              className="bg-orange-600 hover:bg-orange-700 gap-1"
            >
              <Plus className="h-4 w-4" />
              {t("إضافة", "Add")}
            </Button>
          </div>
          {newProcSt.trim() && procStatuses.includes(newProcSt.trim()) && (
            <p className="text-xs text-red-500">{t("هذه الحالة موجودة بالفعل", "This status already exists")}</p>
          )}
        </div>

        {/* 3B: Finance Statuses */}
        <div className="space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Banknote className="h-6 w-6 text-purple-500" />
                {t("حالات الملف المالي والدفع (كاش / PTT)", "Finance & Payment Statuses (Cash / PTT)")}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {t("حالات الدفع والملف المالي — أي حالة تحتوي على كلمة «كاش» أو «cash» ستُصنَّف تلقائياً كـ «محجوب نقداً»", "Payment and finance file statuses — any status containing 'كاش' or 'cash' is automatically classified as 'Cash Reserved'")}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {finStSaved && (
                <span className="flex items-center gap-1 text-emerald-600 text-sm font-medium animate-pulse">
                  <CheckCircle className="h-4 w-4" />
                  {t("تم الحفظ تلقائياً", "Auto-saved")}
                </span>
              )}
              <Button variant="outline" size="sm" onClick={handleResetFinSt} className="gap-1 text-sm">
                <RotateCcw className="h-3.5 w-3.5" />
                {t("استعادة الافتراضي", "Restore Defaults")}
              </Button>
            </div>
          </div>

          <Card className="shadow-sm">
            <CardContent className="pt-4 pb-4">
              <div className="flex flex-col gap-2">
                {finStatuses.map((st, i) => {
                  const isCash = st.includes("كاش") || st.toLowerCase().includes("cash");
                  return (
                    <div
                      key={st}
                      className={`flex items-center gap-2 border rounded-lg px-3 py-2 text-sm group font-medium ${
                        isCash
                          ? "bg-red-50 border-red-200 text-red-900"
                          : "bg-purple-50 border-purple-200 text-purple-900"
                      }`}
                    >
                      <span className="text-slate-400 font-mono text-xs">{i + 1}</span>
                      <span className="flex-1">{st}</span>
                      {isCash && (
                        <Badge className="text-[10px] bg-red-100 text-red-700 border-red-200 border shrink-0 font-normal py-0">
                          {t("محجوب كاش", "Cash Reserved")}
                        </Badge>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteFinSt(st)}
                        className="text-slate-400 hover:text-red-600 transition-colors opacity-50 group-hover:opacity-100"
                        title={t("حذف", "Delete")}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
                {finStatuses.length === 0 && (
                  <p className="text-sm text-slate-400 italic">{t("لا توجد حالات — أضف حالة جديدة أدناه", "No statuses — add one below")}</p>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2 items-end">
            <div className="flex-1 space-y-1">
              <Label className="text-sm font-medium">{t("إضافة حالة مالية جديدة", "Add New Finance Status")}</Label>
              <Input
                value={newFinSt}
                onChange={e => setNewFinSt(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddFinSt(); } }}
                placeholder={t("مثال: بانتظار تحويل بنكي", "e.g. Awaiting Bank Transfer")}
              />
            </div>
            <Button
              type="button"
              onClick={handleAddFinSt}
              disabled={!newFinSt.trim() || finStatuses.includes(newFinSt.trim())}
              className="bg-purple-600 hover:bg-purple-700 gap-1"
            >
              <Plus className="h-4 w-4" />
              {t("إضافة", "Add")}
            </Button>
          </div>
          {newFinSt.trim() && finStatuses.includes(newFinSt.trim()) && (
            <p className="text-xs text-red-500">{t("هذه الحالة موجودة بالفعل", "This status already exists")}</p>
          )}

          <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 border border-slate-100">
            <strong>{t("تنبيه:", "Note:")}</strong> {t("أي حالة تحتوي على كلمة كاش أو cash ستُعلَّم تلقائياً بـ «محجوب كاش» في لوحة التحكم والتنبيهات.", "Any status containing 'كاش' or 'cash' will be automatically tagged as 'Cash Reserved' in the dashboard and alerts.")}
          </p>
        </div>
      </div>

      <div className="border-t border-slate-200" />

      {/* ── Section 3C: Procurement Thresholds ── */}
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <TrendingUp className="h-6 w-6 text-teal-500" />
              {t("عتبات الشراء", "Procurement Thresholds")}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {t("حدود مالية تحدد طريقة الشراء المناسبة — تُقترح تلقائياً عند إنشاء الطلب حسب التكلفة التقديرية", "Financial limits that determine the appropriate procurement method — auto-suggested when creating a request based on estimated cost")}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {thresholdSaved && (
              <span className="flex items-center gap-1 text-emerald-600 text-sm font-medium animate-pulse">
                <CheckCircle className="h-4 w-4" />
                {t("تم الحفظ", "Saved")}
              </span>
            )}
            <Button variant="outline" size="sm" onClick={handleResetThresholds} className="gap-1 text-sm">
              <RotateCcw className="h-3.5 w-3.5" />
              {t("استعادة الافتراضي", "Restore Defaults")}
            </Button>
          </div>
        </div>

        <Card className="shadow-sm overflow-hidden">
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-right text-xs font-bold text-slate-500 uppercase tracking-wide">
                  <th className="px-4 py-3">{t("اسم العتبة", "Threshold Name")}</th>
                  <th className="px-4 py-3">{t("الحد الأدنى ($)", "Min ($)")}</th>
                  <th className="px-4 py-3">{t("الحد الأقصى ($)", "Max ($)")}</th>
                  <th className="px-4 py-3">{t("نوع", "Type")}</th>
                  <th className="px-4 py-3 text-center w-16">{t("حذف", "Delete")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {thresholds.map((thresh) => (
                  <tr key={thresh.id} className="hover:bg-slate-50/60 transition-colors group">
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-bold bg-${thresh.color}-100 text-${thresh.color}-700 border border-${thresh.color}-200`}>
                        {thresh.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {thresh.isEmergency ? (
                        <span className="text-slate-400 text-xs italic">— {t("أي مبلغ", "any amount")} —</span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          defaultValue={thresh.minAmount}
                          onBlur={e => handleUpdateThreshold(thresh.id, "minAmount", Number(e.target.value))}
                          className="border border-slate-200 rounded px-2 py-1 text-xs font-mono w-28 text-right focus:outline-none focus:ring-1 focus:ring-teal-300"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {thresh.isEmergency ? (
                        <span className="text-slate-400 text-xs italic">— {t("أي مبلغ", "any amount")} —</span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          defaultValue={thresh.maxAmount ?? ""}
                          placeholder={t("بلا حد", "no limit")}
                          onBlur={e => handleUpdateThreshold(thresh.id, "maxAmount", e.target.value === "" ? null : Number(e.target.value))}
                          className="border border-slate-200 rounded px-2 py-1 text-xs font-mono w-28 text-right focus:outline-none focus:ring-1 focus:ring-teal-300"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {thresh.isEmergency ? (
                        <Badge className="bg-rose-100 text-rose-700 border border-rose-200 font-normal text-xs">{t("طوارئ", "Emergency")}</Badge>
                      ) : (
                        <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-normal text-xs">{t("عادي", "Standard")}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteThreshold(thresh.id)}
                        className="text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                        title={t("حذف العتبة", "Delete threshold")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {thresholds.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-400 italic">
                      {t("لا توجد عتبات — أضف عتبة جديدة أدناه", "No thresholds — add one below")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Add new threshold */}
        <Card className="border border-dashed border-teal-300 bg-teal-50/30 shadow-none">
          <CardContent className="pt-4 pb-4">
            <p className="text-xs font-bold text-teal-700 mb-3 flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" /> {t("إضافة عتبة جديدة", "Add New Threshold")}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1 col-span-2 sm:col-span-1">
                <Label className="text-xs">{t("اسم العتبة", "Threshold Name")} <span className="text-red-500">*</span></Label>
                <Input
                  value={newThreshold.name}
                  onChange={e => setNewThreshold(p => ({ ...p, name: e.target.value }))}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddThreshold(); } }}
                  placeholder={t("مثال: مناقصة مفتوحة", "e.g. Open Tender")}
                  className="text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("الحد الأدنى ($)", "Min ($)")}</Label>
                <Input
                  type="number" min={0}
                  value={newThreshold.minAmount}
                  onChange={e => setNewThreshold(p => ({ ...p, minAmount: Number(e.target.value) }))}
                  className="font-mono text-sm"
                  disabled={!!newThreshold.isEmergency}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("الحد الأقصى ($) — فارغ = بلا حد", "Max ($) — empty = no limit")}</Label>
                <Input
                  type="number" min={0}
                  value={newThreshold.maxAmount ?? ""}
                  onChange={e => setNewThreshold(p => ({ ...p, maxAmount: e.target.value === "" ? null : Number(e.target.value) }))}
                  className="font-mono text-sm"
                  placeholder={t("بلا حد", "no limit")}
                  disabled={!!newThreshold.isEmergency}
                />
              </div>
              <div className="space-y-1 flex flex-col justify-end">
                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={!!newThreshold.isEmergency}
                    onChange={e => setNewThreshold(p => ({ ...p, isEmergency: e.target.checked }))}
                    className="rounded"
                  />
                  {t("عتبة طوارئ (أي مبلغ)", "Emergency threshold (any amount)")}
                </label>
                <Button
                  type="button"
                  onClick={handleAddThreshold}
                  disabled={!newThreshold.name.trim() || thresholds.some(th => th.name === newThreshold.name.trim())}
                  className="bg-teal-600 hover:bg-teal-700 gap-1 mt-1 w-full"
                  size="sm"
                >
                  <Plus className="h-4 w-4" />
                  {t("إضافة", "Add")}
                </Button>
              </div>
            </div>
            {newThreshold.name.trim() && thresholds.some(th => th.name === newThreshold.name.trim()) && (
              <p className="text-xs text-red-500 mt-2">{t("هذه العتبة موجودة بالفعل", "This threshold already exists")}</p>
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 border border-slate-100">
          <strong>{t("تنبيه:", "Note:")}</strong> {t("تعديل الحدود المالية هنا لا يؤثر على الطلبات المُدخلة مسبقاً — يُطبَّق على الطلبات الجديدة فقط.", "Editing financial limits here does not affect previously entered requests — applies to new requests only.")}
        </p>

        <SignatoriesSection
          thresholds={thresholds}
          selectedSignatory={selectedSignatory}
          setSelectedSignatory={setSelectedSignatory}
          onAdd={handleAddSignatory}
          onRemove={handleRemoveSignatory}
        />
      </div>

      <div className="border-t border-slate-200" />

      {/* ── Section 4: Staff per Department ── */}
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Users className="h-6 w-6 text-blue-500" />
              {t("موظفو الأقسام", "Department Staff")}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {t("الأسماء المضافة هنا تظهر كقوائم منسدلة عند تحديث كل طلب — حدّد الموظف المسؤول في كل قسم", "Names added here appear as dropdowns when updating each request — set the responsible staff in each department")}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleResetStaff} className="gap-1 text-sm">
              <RotateCcw className="h-3.5 w-3.5" />
              {t("استعادة الافتراضي", "Restore Defaults")}
            </Button>
            <Button size="sm" onClick={handleSaveStaff} className="bg-blue-600 hover:bg-blue-700 gap-2">
              {staffSaved && <CheckCircle className="h-4 w-4 text-emerald-200" />}
              {staffSaved ? t("تم الحفظ", "Saved") : t("حفظ القوائم", "Save Lists")}
            </Button>
          </div>
        </div>

        {(
          [
            { key: "programs"    as const, label: t("البرامج", "Programs"),       color: "blue",    dotColor: "bg-blue-500",    badgeColor: "bg-blue-50 border-blue-200 text-blue-800",    inputFocus: "focus:ring-blue-200"   },
            { key: "procurement" as const, label: t("المشتريات", "Procurement"),  color: "orange",  dotColor: "bg-orange-500",  badgeColor: "bg-orange-50 border-orange-200 text-orange-800",  inputFocus: "focus:ring-orange-200" },
            { key: "logistics"   as const, label: t("اللوجستيك", "Logistics"),    color: "emerald", dotColor: "bg-emerald-500", badgeColor: "bg-emerald-50 border-emerald-200 text-emerald-800", inputFocus: "focus:ring-emerald-200" },
            { key: "finance"     as const, label: t("المالية", "Finance"),        color: "purple",  dotColor: "bg-purple-500",  badgeColor: "bg-purple-50 border-purple-200 text-purple-800",  inputFocus: "focus:ring-purple-200" },
          ]
        ).map(dept => (
          <Card key={dept.key} className="shadow-sm border border-slate-200">
            <CardHeader className="pb-2 pt-4 px-5">
              <div className={`flex items-center gap-2 font-bold text-sm text-${dept.color}-800`}>
                <span className={`w-2.5 h-2.5 rounded-full ${dept.dotColor}`} />
                {t("قسم", "Dept.")} {dept.label}
                <Badge variant="outline" className="text-xs mr-auto font-normal text-slate-500">
                  {staff[dept.key].length} {t("موظف", "staff")}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-4 space-y-3">
              <div className="flex flex-wrap gap-2 min-h-[36px]">
                {staff[dept.key].map(name => (
                  <div
                    key={name}
                    className={`flex items-center gap-1.5 border rounded-full px-3 py-1 text-sm group ${dept.badgeColor}`}
                  >
                    <span>{name}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteStaffName(dept.key, name)}
                      className="opacity-50 hover:opacity-100 hover:text-red-600 transition-colors"
                      title={t("حذف", "Delete")}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {staff[dept.key].length === 0 && (
                  <p className="text-sm text-slate-400 italic self-center">{t("لا يوجد موظفون — أضف اسماً أدناه", "No staff — add a name below")}</p>
                )}
              </div>

              <div className="flex gap-2 items-center">
                <Input
                  value={newStaffName[dept.key]}
                  onChange={e => setNewStaffName(prev => ({ ...prev, [dept.key]: e.target.value }))}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddStaffName(dept.key); } }}
                  placeholder={`${t("اسم موظف في", "Staff name in")} ${dept.label}…`}
                  className={`flex-1 ${dept.inputFocus}`}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleAddStaffName(dept.key)}
                  disabled={!newStaffName[dept.key].trim() || staff[dept.key].includes(newStaffName[dept.key].trim())}
                  className={`bg-${dept.color}-600 hover:bg-${dept.color}-700 gap-1 shrink-0`}
                >
                  <Plus className="h-4 w-4" />
                  {t("إضافة", "Add")}
                </Button>
              </div>
              {newStaffName[dept.key].trim() && staff[dept.key].includes(newStaffName[dept.key].trim()) && (
                <p className="text-xs text-red-500">{t("هذا الاسم موجود بالفعل في القائمة", "This name already exists in the list")}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {saved && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-emerald-700 text-white px-6 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2 z-50">
          <CheckCircle className="h-4 w-4" />
          {t("تم حفظ إعدادات المراحل بنجاح", "Stage settings saved successfully")}
        </div>
      )}

      {/* Settings Audit Log (#10) */}
      <SettingsAuditSection />

      {/* Scheduled Reports (#20) */}
      <ScheduledReportsSection />

      <BackupRestoreSection />
    </div>
  );
}

// ── Settings Audit Log (#10) ─────────────────────────────────────────────────
function SettingsAuditSection() {
  const t = useT();
  const [entries, setEntries] = useState<SettingsAuditEntry[]>(() => loadSettingsAudit());
  const [show, setShow] = useState(false);

  if (!show) {
    return (
      <Card className="border-slate-200">
        <CardHeader className="py-4 px-5 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-slate-500" />
            <span className="font-bold text-sm text-slate-700">{t("سجل تدقيق الإعدادات", "Settings Audit Log")}</span>
            {entries.length > 0 && <span className="text-xs bg-slate-100 text-slate-600 rounded-full px-2 py-0.5 font-mono">{entries.length}</span>}
          </div>
          <Button variant="outline" size="sm" onClick={() => { setEntries(loadSettingsAudit()); setShow(true); }} className="text-xs">
            {t("عرض السجل", "View Log")}
          </Button>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200">
      <CardHeader className="py-4 px-5 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-slate-500" />
          <span className="font-bold text-sm text-slate-700">{t("سجل تدقيق الإعدادات", "Settings Audit Log")}</span>
          <span className="text-xs bg-slate-100 text-slate-600 rounded-full px-2 py-0.5 font-mono">{entries.length}</span>
        </div>
        <Button variant="outline" size="sm" onClick={() => setShow(false)} className="text-xs">{t("إخفاء", "Hide")}</Button>
      </CardHeader>
      <CardContent className="px-5 pb-5">
        {entries.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">{t("لا توجد سجلات تدقيق بعد", "No audit entries yet")}</p>
        ) : (
          <div className="space-y-1 max-h-64 overflow-y-auto">
            {[...entries].reverse().map((e, idx) => (
              <div key={idx} className="flex items-start gap-2 py-1.5 border-b border-slate-50 last:border-0 text-xs">
                <span className="font-mono text-slate-400 shrink-0 w-32">{new Date(e.time).toLocaleString("ar-SY", { dateStyle: "short", timeStyle: "short" })}</span>
                <span className="font-semibold text-slate-700 shrink-0 w-24 truncate">{e.who}</span>
                <span className="text-slate-500 bg-slate-100 px-1.5 rounded shrink-0">{e.section}</span>
                <span className="text-slate-600 flex-1 truncate">{e.detail}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Scheduled Reports (#20) ──────────────────────────────────────────────────
const SCHED_KEY = "syr_scheduled_reports_v1";
type ReportFreq = "never" | "daily" | "weekly" | "monthly";
interface ScheduledReportConfig {
  prs: ReportFreq;
  budget: ReportFreq;
  delivery: ReportFreq;
  email: string;
}
const DEFAULT_SCHED: ScheduledReportConfig = { prs: "never", budget: "never", delivery: "never", email: "" };
function loadScheduled(): ScheduledReportConfig {
  try { return { ...DEFAULT_SCHED, ...JSON.parse(localStorage.getItem(SCHED_KEY) || "{}") }; } catch { return DEFAULT_SCHED; }
}

function ScheduledReportsSection() {
  const t = useT();
  const [cfg, setCfg] = useState<ScheduledReportConfig>(() => loadScheduled());
  const [saved, setSaved] = useState(false);

  const update = (key: keyof ScheduledReportConfig, val: string) => setCfg(c => ({ ...c, [key]: val }));
  const handleSave = () => {
    try { localStorage.setItem(SCHED_KEY, JSON.stringify(cfg)); } catch {}
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const FREQS: { val: ReportFreq; ar: string; en: string }[] = [
    { val: "never",   ar: "معطّل",    en: "Disabled" },
    { val: "daily",   ar: "يومياً",   en: "Daily" },
    { val: "weekly",  ar: "أسبوعياً", en: "Weekly" },
    { val: "monthly", ar: "شهرياً",   en: "Monthly" },
  ];

  return (
    <Card className="border-slate-200">
      <CardHeader className="py-4 px-5">
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-slate-500" />
          <span className="font-bold text-sm text-slate-700">{t("التقارير المجدولة", "Scheduled Reports")}</span>
          <Badge variant="outline" className="text-[10px] text-slate-500">{t("تجريبي", "Beta")}</Badge>
        </div>
        <p className="text-xs text-slate-400 mt-1">{t("تكوين تقارير دورية تُرسَل إلى البريد الإلكتروني — يتطلب إعداد SMTP في الخادم", "Configure periodic reports sent by email — requires SMTP setup on the server")}</p>
      </CardHeader>
      <CardContent className="px-5 pb-5 space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-600">{t("البريد الإلكتروني للمستلم", "Recipient Email")}</label>
          <Input type="email" value={cfg.email} onChange={e => update("email", e.target.value)} placeholder="reports@organization.org" dir="ltr" className="text-xs h-8 font-mono" />
        </div>
        {([
          { key: "prs",      ar: "تقرير طلبات الشراء",   en: "Purchase Requests Report" },
          { key: "budget",   ar: "تقرير الميزانية",       en: "Budget Report" },
          { key: "delivery", ar: "تقرير التسليمات",       en: "Delivery Report" },
        ] as { key: keyof ScheduledReportConfig; ar: string; en: string }[]).map(row => (
          <div key={row.key} className="flex items-center gap-3">
            <span className="text-xs text-slate-700 w-44 shrink-0">{t(row.ar, row.en)}</span>
            <div className="flex gap-1.5">
              {FREQS.map(f => (
                <button
                  key={f.val}
                  type="button"
                  onClick={() => update(row.key, f.val)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${(cfg[row.key] as string) === f.val ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-300 hover:border-blue-300"}`}
                >
                  {t(f.ar, f.en)}
                </button>
              ))}
            </div>
          </div>
        ))}
        <Button onClick={handleSave} size="sm" className={`gap-1.5 ${saved ? "bg-emerald-600 hover:bg-emerald-700" : "bg-slate-900 hover:bg-slate-800"}`}>
          {saved ? <CheckCircle className="h-3.5 w-3.5" /> : null}
          {saved ? t("تم الحفظ", "Saved") : t("حفظ إعدادات التقارير", "Save Report Settings")}
        </Button>
      </CardContent>
    </Card>
  );
}

function BackupRestoreSection() {
  const { resetData } = useStore();
  const t = useT();
  const [exporting,  setExporting]  = useState(false);
  const [importing,  setImporting]  = useState(false);
  const [exportDone, setExportDone] = useState(false);
  const [importDone, setImportDone] = useState(false);
  const [importErr,  setImportErr]  = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    setExporting(true);
    setExportDone(false);
    try {
      const state = await api.getState();
      const ts = new Date().toISOString().slice(0, 16).replace("T", "_").replace(":", "-");
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = `syr_tracker_backup_${ts}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportDone(true);
      setTimeout(() => setExportDone(false), 3000);
    } catch {
      setImportErr(t("فشل تصدير البيانات — تأكد من اتصال الخادم", "Export failed — check server connection"));
    } finally {
      setExporting(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setImportErr("");
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const raw = JSON.parse(ev.target?.result as string);
        if (!raw.prs || !raw.users || !raw.budgetLines) {
          setImportErr(t("الملف غير صالح — يبدو أنه ليس نسخة احتياطية من هذا النظام", "Invalid file — does not appear to be a backup from this system"));
          return;
        }
        setImporting(true);
        await api.reset({
          prs:         raw.prs         || [],
          budgetLines: raw.budgetLines || [],
          suppliers:   raw.suppliers   || [],
          locations:   raw.locations   || [],
          users:       raw.users       || [],
          changelog:   raw.changelog   || [],
          settings:    raw.settings    || {},
        });
        resetData();
        const fresh = await api.getState();
        if (fresh.settings) {
          const s = fresh.settings as Record<string, unknown>;
          if (s.stageRules)         localStorage.setItem("syr_stage_rules_v1",    JSON.stringify(s.stageRules));
          if (s.supplierCategories) localStorage.setItem("syr_supplier_cats_v1",  JSON.stringify(s.supplierCategories));
          if (s.procStatuses)       localStorage.setItem("syr_proc_statuses_v1",  JSON.stringify(s.procStatuses));
          if (s.finStatuses)        localStorage.setItem("syr_fin_statuses_v1",   JSON.stringify(s.finStatuses));
          if (s.deptStaff)          localStorage.setItem("syr_dept_staff_v1",     JSON.stringify(s.deptStaff));
          if (s.procThresholds)     localStorage.setItem("syr_proc_thresholds_v1",JSON.stringify(s.procThresholds));
        }
        setImportDone(true);
        setTimeout(() => setImportDone(false), 4000);
      } catch {
        setImportErr(t("حدث خطأ أثناء الاستعادة — تأكد من صحة الملف", "Error during restore — verify the file is valid"));
      } finally {
        setImporting(false);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Database className="h-6 w-6 text-slate-600" />
          {t("النسخ الاحتياطي والاستعادة", "Backup & Restore")}
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          {t("صدّر نسخة كاملة من قاعدة البيانات (طلبات، موردون، ميزانية، مستخدمون، إعدادات) — أو استعد من نسخة سابقة", "Export a full database backup (requests, suppliers, budget, users, settings) — or restore from a previous backup")}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Export card */}
        <Card className="shadow-sm border border-emerald-200 bg-emerald-50/30">
          <CardContent className="pt-5 pb-5 px-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <Download className="h-5 w-5" />
              <h3 className="font-bold text-base">{t("تصدير النسخة الاحتياطية", "Export Backup")}</h3>
            </div>
            <p className="text-sm text-slate-600">
              {t("تنزيل ملف JSON يحتوي على جميع البيانات الحالية في قاعدة البيانات المشتركة", "Download a JSON file containing all current data in the shared database")}
            </p>
            <ul className="text-xs text-slate-500 space-y-0.5 list-inside">
              {[
                t("جميع طلبات الشراء وسجل التغييرات", "All purchase requests and change log"),
                t("الموردون والمواقع", "Suppliers and locations"),
                t("خطوط الميزانية", "Budget lines"),
                t("قائمة المستخدمين", "User list"),
                t("إعدادات النظام", "System settings"),
              ].map(item => (
                <li key={item} className="flex items-center gap-1.5">
                  <span className="inline-block w-1 h-1 rounded-full bg-emerald-400 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
            <Button
              onClick={handleExport}
              disabled={exporting}
              className="w-full bg-emerald-700 hover:bg-emerald-800 gap-2"
            >
              {exportDone
                ? <><CheckCircle className="h-4 w-4" /> {t("تم التنزيل بنجاح", "Downloaded successfully")}</>
                : exporting
                  ? <span className="animate-pulse">{t("جاري التصدير…", "Exporting…")}</span>
                  : <><Download className="h-4 w-4" /> {t("تصدير النسخة الاحتياطية", "Export Backup")}</>
              }
            </Button>
          </CardContent>
        </Card>

        {/* Import card */}
        <Card className="shadow-sm border border-amber-200 bg-amber-50/30">
          <CardContent className="pt-5 pb-5 px-5 space-y-3">
            <div className="flex items-center gap-2 text-amber-700">
              <Upload className="h-5 w-5" />
              <h3 className="font-bold text-base">{t("استعادة من نسخة احتياطية", "Restore from Backup")}</h3>
            </div>
            <div className="flex items-start gap-2 bg-amber-100 border border-amber-300 rounded-lg px-3 py-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700">
                <strong>{t("تحذير:", "Warning:")}</strong> {t("ستُستبدل جميع البيانات الحالية في قاعدة البيانات بالبيانات الموجودة في الملف. هذا الإجراء لا يمكن التراجع عنه.", "All current database data will be replaced with data from the file. This action cannot be undone.")}
              </p>
            </div>
            <p className="text-sm text-slate-600">
              {t("اختر ملف JSON تم تصديره مسبقاً من هذا النظام لاستعادة البيانات", "Choose a JSON file previously exported from this system to restore data")}
            </p>

            {importErr && (
              <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{importErr}</span>
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleFileSelect}
            />

            {!confirmReset ? (
              <Button
                variant="outline"
                onClick={() => setConfirmReset(true)}
                disabled={importing}
                className="w-full border-amber-400 text-amber-700 hover:bg-amber-50 gap-2"
              >
                <Upload className="h-4 w-4" />
                {t("استعادة من ملف…", "Restore from file…")}
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-center text-red-600 font-semibold">{t("هل أنت متأكد؟ ستُمسح جميع البيانات الحالية", "Are you sure? All current data will be erased")}</p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => setConfirmReset(false)}
                  >
                    {t("إلغاء", "Cancel")}
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 bg-red-600 hover:bg-red-700 gap-1"
                    disabled={importing}
                    onClick={() => { setConfirmReset(false); fileRef.current?.click(); }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {importing ? t("جاري الاستعادة…", "Restoring…") : t("نعم، اختر ملف", "Yes, choose file")}
                  </Button>
                </div>
              </div>
            )}

            {importDone && (
              <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                <CheckCircle className="h-4 w-4 shrink-0" />
                {t("تمت الاستعادة بنجاح — يرجى إعادة تحميل الصفحة لرؤية البيانات المستعادة", "Restore complete — please reload the page to see the restored data")}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
