import { useState, useRef } from "react";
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
import { api } from "@/data/api";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Settings2, ChevronLeft, CheckCircle, Tags, Plus, Trash2, RotateCcw, GripVertical, Users, ClipboardList, Banknote, TrendingUp, Download, Upload, AlertTriangle, Database, PenLine } from "lucide-react";

const STAGE_SETTINGS_KEY = "syr_stage_rules_v1";

const COLOR_PALETTE: { value: string; hex: string; label: string }[] = [
  { value: "bg-slate-400",   hex: "#94a3b8", label: "رمادي" },
  { value: "bg-blue-500",    hex: "#3b82f6", label: "أزرق" },
  { value: "bg-indigo-500",  hex: "#6366f1", label: "نيلي" },
  { value: "bg-violet-500",  hex: "#8b5cf6", label: "بنفسجي فاتح" },
  { value: "bg-purple-500",  hex: "#a855f7", label: "بنفسجي" },
  { value: "bg-pink-500",    hex: "#ec4899", label: "وردي" },
  { value: "bg-rose-500",    hex: "#f43f5e", label: "أحمر وردي" },
  { value: "bg-orange-500",  hex: "#f97316", label: "برتقالي" },
  { value: "bg-amber-500",   hex: "#f59e0b", label: "عنبري" },
  { value: "bg-yellow-500",  hex: "#eab308", label: "أصفر" },
  { value: "bg-teal-500",    hex: "#14b8a6", label: "زيتي" },
  { value: "bg-emerald-500", hex: "#10b981", label: "أخضر" },
  { value: "bg-cyan-500",    hex: "#06b6d4", label: "سماوي" },
  { value: "bg-red-500",     hex: "#ef4444", label: "أحمر" },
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

function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5 mt-1">
      {COLOR_PALETTE.map(c => (
        <button
          key={c.value}
          type="button"
          title={c.label}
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

// ─── Signatories Section ──────────────────────────────────────────────────────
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

interface SignatoriesSectionProps {
  thresholds: ProcurementThreshold[];
  selectedSignatory: Record<string, string>;
  setSelectedSignatory: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onAdd: (thresholdId: string, allUsers: AppUser[]) => void;
  onRemove: (thresholdId: string, userId: string) => void;
}

function SignatoriesSection({ thresholds, selectedSignatory, setSelectedSignatory, onAdd, onRemove }: SignatoriesSectionProps) {
  const { state } = useStore();
  const activeUsers = (state.users as AppUser[]).filter(u => u.active);

  if (thresholds.length === 0) return null;

  return (
    <div className="space-y-4 pt-2">
      <div>
        <h3 className="text-base font-bold text-slate-700 flex items-center gap-2">
          <PenLine className="h-4 w-4 text-slate-500" />
          قوائم الموقّعين لكل عتبة
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">حدّد من يجب أن يوقّع على الطلب حسب عتبة الشراء — أضف أشخاصاً من أي قسم بأي عدد</p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {thresholds.map(t => {
          const sigs = t.signatories || [];
          const pickedId = selectedSignatory[t.id] || "";
          const alreadyAdded = sigs.map(s => s.userId);
          const available = activeUsers.filter(u => !alreadyAdded.includes(u.id));

          return (
            <Card key={t.id} className="shadow-none border border-slate-200">
              <CardContent className="pt-4 pb-4 px-4 space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold bg-${t.color}-100 text-${t.color}-700 border border-${t.color}-200`}>
                    {t.name}
                  </span>
                  {!t.isEmergency && (
                    <span className="text-xs text-slate-400 font-mono">
                      ${t.minAmount.toLocaleString()} — {t.maxAmount ? `$${t.maxAmount.toLocaleString()}` : "∞"}
                    </span>
                  )}
                  {t.isEmergency && <Badge className="text-xs bg-rose-50 text-rose-600 border border-rose-200">طوارئ</Badge>}
                  <span className="text-xs text-slate-400 mr-auto">{sigs.length} موقّع</span>
                </div>

                {sigs.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {sigs.map((s, idx) => (
                      <div key={s.userId} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full px-2.5 py-1 text-xs">
                        <span className="text-slate-400 font-mono text-[10px] shrink-0">{idx + 1}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${ROLE_COLORS[s.role] || "bg-slate-100 text-slate-600"}`}>
                          {ROLE_AR[s.role] || s.role}
                        </span>
                        <span className="text-slate-700 font-medium">{s.name}</span>
                        <button
                          type="button"
                          onClick={() => onRemove(t.id, s.userId)}
                          className="text-slate-300 hover:text-red-500 transition-colors mr-0.5"
                          title="إزالة"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">لا يوجد موقّعون — أضف من القائمة أدناه</p>
                )}

                <div className="flex gap-2 items-center">
                  <select
                    value={pickedId}
                    onChange={e => setSelectedSignatory(prev => ({ ...prev, [t.id]: e.target.value }))}
                    className="flex-1 border border-slate-200 rounded-md px-2.5 py-1.5 text-sm text-right bg-white focus:outline-none focus:ring-1 focus:ring-teal-300 text-slate-700"
                    dir="rtl"
                  >
                    <option value="">— اختر موظفاً للإضافة —</option>
                    {available.map(u => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({ROLE_AR[u.role] || u.role} — {u.department})
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onAdd(t.id, activeUsers)}
                    disabled={!pickedId}
                    className="bg-teal-600 hover:bg-teal-700 gap-1 shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    إضافة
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
  const [rules, setRules] = useState<StageRule[]>(loadRules);
  const [saved, setSaved] = useState(false);
  const [addingStage, setAddingStage] = useState(false);
  const [newStage, setNewStage] = useState<Omit<StageRule, "stage">>({ ...EMPTY_STAGE });

  // Drag-and-drop state
  const dragIdx    = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  // Supplier categories state
  const [cats, setCats] = useState<string[]>(loadSupplierCategories);
  const [newCat, setNewCat] = useState("");
  const [catsSaved, setCatsSaved] = useState(false);

  // Proc + Fin statuses state
  const [procStatuses, setProcStatuses] = useState<string[]>(loadProcStatuses);
  const [newProcSt, setNewProcSt] = useState("");
  const [procStSaved, setProcStSaved] = useState(false);

  const [finStatuses, setFinStatuses] = useState<string[]>(loadFinStatuses);
  const [newFinSt, setNewFinSt] = useState("");
  const [finStSaved, setFinStSaved] = useState(false);

  // Procurement thresholds state
  const [thresholds, setThresholds] = useState<ProcurementThreshold[]>(loadProcThresholds);
  const [thresholdSaved, setThresholdSaved] = useState(false);
  const [newThreshold, setNewThreshold] = useState<Omit<ProcurementThreshold, "id">>({
    name: "", minAmount: 0, maxAmount: null, isEmergency: false, color: "blue",
  });
  const [editingThresholdId, setEditingThresholdId] = useState<string | null>(null);

  // Signatories per threshold
  const [selectedSignatory, setSelectedSignatory] = useState<Record<string, string>>({});

  const handleSaveThresholds = (next: ProcurementThreshold[]) => {
    saveProcThresholds(next);
    setThresholds(next);
    setThresholdSaved(true);
    setTimeout(() => setThresholdSaved(false), 2000);
  };

  const handleAddThreshold = () => {
    const name = newThreshold.name.trim();
    if (!name || thresholds.some(t => t.name === name)) return;
    const id = Math.random().toString(36).slice(2, 9);
    handleSaveThresholds([...thresholds, { ...newThreshold, id, name }]);
    setNewThreshold({ name: "", minAmount: 0, maxAmount: null, isEmergency: false, color: "blue" });
  };

  const handleDeleteThreshold = (id: string) => {
    handleSaveThresholds(thresholds.filter(t => t.id !== id));
  };

  const handleUpdateThreshold = (id: string, field: keyof ProcurementThreshold, value: unknown) => {
    handleSaveThresholds(thresholds.map(t => t.id === id ? { ...t, [field]: value } : t));
    setEditingThresholdId(null);
  };

  const handleAddSignatory = (thresholdId: string, allUsers: AppUser[]) => {
    const userId = selectedSignatory[thresholdId];
    if (!userId) return;
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    const next = thresholds.map(t => {
      if (t.id !== thresholdId) return t;
      const already = (t.signatories || []).some(s => s.userId === userId);
      if (already) return t;
      const sig: Signatory = { userId: user.id, name: user.name, role: user.role, department: user.department };
      return { ...t, signatories: [...(t.signatories || []), sig] };
    });
    handleSaveThresholds(next);
    setSelectedSignatory(prev => ({ ...prev, [thresholdId]: "" }));
  };

  const handleRemoveSignatory = (thresholdId: string, userId: string) => {
    handleSaveThresholds(thresholds.map(t =>
      t.id !== thresholdId ? t : { ...t, signatories: (t.signatories || []).filter(s => s.userId !== userId) }
    ));
  };

  const handleResetThresholds = () => {
    handleSaveThresholds(DEFAULT_PROC_THRESHOLDS.map(t => ({ ...t })));
  };

  // Staff per department state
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

  // ── Drag handlers ──────────────────────────────────────────────────────
  const onDragStart = (idx: number) => {
    dragIdx.current = idx;
  };

  const onDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx.current !== null && dragIdx.current !== idx) {
      setDragOver(idx);
    }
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

  const onDragEnd = () => {
    dragIdx.current = null;
    setDragOver(null);
  };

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

  // Category handlers
  const handleAddCat = () => {
    const trimmed = newCat.trim();
    if (!trimmed || cats.includes(trimmed)) return;
    setCats(prev => [...prev, trimmed]);
    setNewCat("");
    setCatsSaved(false);
  };

  const handleDeleteCat = (cat: string) => {
    setCats(prev => prev.filter(c => c !== cat));
    setCatsSaved(false);
  };

  const handleSaveCats = () => {
    saveSupplierCategories(cats);
    setCatsSaved(true);
    setTimeout(() => setCatsSaved(false), 3000);
  };

  const handleResetCats = () => {
    setCats([...DEFAULT_SUPPLIER_CATEGORIES]);
    saveSupplierCategories(DEFAULT_SUPPLIER_CATEGORIES);
    setCatsSaved(true);
    setTimeout(() => setCatsSaved(false), 2000);
  };

  // Proc status handlers — auto-save on every change
  const handleAddProcSt = () => {
    const t = newProcSt.trim();
    if (!t || procStatuses.includes(t)) return;
    const next = [...procStatuses, t];
    setProcStatuses(next);
    saveProcStatuses(next);
    setNewProcSt("");
    setProcStSaved(true);
    setTimeout(() => setProcStSaved(false), 2000);
  };
  const handleDeleteProcSt = (s: string) => {
    const next = procStatuses.filter(x => x !== s);
    setProcStatuses(next);
    saveProcStatuses(next);
    setProcStSaved(true);
    setTimeout(() => setProcStSaved(false), 2000);
  };
  const handleResetProcSt = () => {
    setProcStatuses([...DEFAULT_PROC_STATUSES]);
    saveProcStatuses(DEFAULT_PROC_STATUSES);
    setProcStSaved(true);
    setTimeout(() => setProcStSaved(false), 2000);
  };

  // Fin status handlers — auto-save on every change
  const handleAddFinSt = () => {
    const t = newFinSt.trim();
    if (!t || finStatuses.includes(t)) return;
    const next = [...finStatuses, t];
    setFinStatuses(next);
    saveFinStatuses(next);
    setNewFinSt("");
    setFinStSaved(true);
    setTimeout(() => setFinStSaved(false), 2000);
  };
  const handleDeleteFinSt = (s: string) => {
    const next = finStatuses.filter(x => x !== s);
    setFinStatuses(next);
    saveFinStatuses(next);
    setFinStSaved(true);
    setTimeout(() => setFinStSaved(false), 2000);
  };
  const handleResetFinSt = () => {
    setFinStatuses([...DEFAULT_FIN_STATUSES]);
    saveFinStatuses(DEFAULT_FIN_STATUSES);
    setFinStSaved(true);
    setTimeout(() => setFinStSaved(false), 2000);
  };

  // Staff handlers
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

  const handleSaveStaff = () => {
    saveDeptStaff(staff);
    setStaffSaved(true);
    setTimeout(() => setStaffSaved(false), 3000);
  };

  const handleResetStaff = () => {
    setStaff({ ...DEFAULT_DEPT_STAFF });
    saveDeptStaff(DEFAULT_DEPT_STAFF);
    setStaffSaved(true);
    setTimeout(() => setStaffSaved(false), 2000);
  };

  const hexForColor = (cls: string) => COLOR_PALETTE.find(c => c.value === cls)?.hex ?? "#94a3b8";

  return (
    <div className="space-y-10" dir="rtl">

      {/* ── Section 1: Stage Rules ── */}
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Settings2 className="h-6 w-6 text-slate-600" />
              إعدادات مراحل الطلبات
            </h2>
            <p className="text-sm text-slate-500 mt-1">عدّل مسميات المراحل وألوانها وشروط الانتقال — أو أضف مراحل جديدة</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={handleReset} className="gap-1">
              <RotateCcw className="h-3.5 w-3.5" />
              إعادة الضبط
            </Button>
            <Button onClick={handleSave} className="bg-slate-900 hover:bg-slate-800 gap-2">
              {saved && <CheckCircle className="h-4 w-4 text-emerald-400" />}
              {saved ? "تم الحفظ" : "حفظ الإعدادات"}
            </Button>
          </div>
        </div>

        {/* Visual pipeline flow */}
        <div className="flex items-center gap-1 overflow-x-auto pb-2">
          {rules.map((rule, i) => (
            <div key={rule.stage} className="flex items-center gap-1 shrink-0">
              <div
                className={`h-8 px-3 rounded-full ${rule.color} flex items-center justify-center text-white text-xs font-bold shrink-0 gap-1.5 whitespace-nowrap`}
              >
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
            const isDragging  = dragIdx.current === idx;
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
                    {/* Drag handle */}
                    <div
                      className="flex flex-col items-center gap-1 shrink-0 mt-1.5 cursor-grab active:cursor-grabbing select-none"
                      title="اسحب لإعادة الترتيب"
                    >
                      <GripVertical className="h-5 w-5 text-slate-300 hover:text-slate-500 transition-colors" />
                    </div>

                    {/* Stage number badge */}
                    <div
                      className={`w-10 h-10 rounded-full ${rule.color} flex items-center justify-center text-white font-bold text-sm shrink-0 mt-0.5`}
                    >
                      {rule.stage}
                    </div>

                    <div className="flex-1 space-y-3">
                      {/* Label row */}
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex-1 min-w-[180px] space-y-1">
                          <Label className="text-xs font-semibold text-slate-500">اسم / مسمى المرحلة</Label>
                          <Input
                            value={rule.label}
                            onChange={e => updateRule(idx, "label", e.target.value)}
                            className="text-right font-semibold text-slate-800"
                            placeholder="اسم المرحلة"
                          />
                        </div>
                        <Badge variant="outline" className="text-xs self-end mb-1 shrink-0">مرحلة {rule.stage}</Badge>
                        {rules.length > 1 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteStage(idx)}
                            className="text-red-400 hover:text-red-600 hover:bg-red-50 self-end mb-0.5 shrink-0"
                            title="حذف هذه المرحلة"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>

                      {/* Color picker */}
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-slate-500">
                          لون المرحلة —{" "}
                          <span style={{ color: hexForColor(rule.color) }} className="font-medium">
                            {COLOR_PALETTE.find(c => c.value === rule.color)?.label ?? rule.color}
                          </span>
                        </Label>
                        <ColorPicker value={rule.color} onChange={v => updateRule(idx, "color", v)} />
                      </div>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-3 px-5 pb-4 space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-500">وصف المرحلة</Label>
                    <Input
                      value={rule.description}
                      onChange={e => updateRule(idx, "description", e.target.value)}
                      className="text-right text-sm"
                      placeholder="وصف ما يحدث في هذه المرحلة"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-500">شرط الانتقال إلى هذه المرحلة</Label>
                    <Input
                      value={rule.trigger}
                      onChange={e => updateRule(idx, "trigger", e.target.value)}
                      className="text-right text-sm"
                      placeholder="ما الذي يجب تعبئته أو تنفيذه للوصول لهذه المرحلة؟"
                    />
                    {rule.stage === 1 && (
                      <p className="text-xs text-slate-400">المرحلة الأولى — اسحبها للأعلى أو الأسفل لتغيير ترتيبها</p>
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
            إضافة مرحلة جديدة
          </Button>
        ) : (
          <Card className="border-2 border-dashed border-blue-300 bg-blue-50/40 shadow-sm">
            <CardContent className="pt-5 pb-4 px-5 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <GripVertical className="h-4 w-4 text-blue-400" />
                <span className="text-sm font-bold text-blue-700">مرحلة جديدة — رقم {rules.length + 1}</span>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">اسم / مسمى المرحلة <span className="text-red-500">*</span></Label>
                <Input
                  value={newStage.label}
                  onChange={e => setNewStage(p => ({ ...p, label: e.target.value }))}
                  className="text-right"
                  placeholder="مثال: مراجعة قانونية"
                  autoFocus
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">
                  اللون —{" "}
                  <span style={{ color: hexForColor(newStage.color) }} className="font-medium">
                    {COLOR_PALETTE.find(c => c.value === newStage.color)?.label}
                  </span>
                </Label>
                <ColorPicker value={newStage.color} onChange={v => setNewStage(p => ({ ...p, color: v }))} />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">وصف المرحلة</Label>
                <Input
                  value={newStage.description}
                  onChange={e => setNewStage(p => ({ ...p, description: e.target.value }))}
                  className="text-right"
                  placeholder="ما الذي يحدث في هذه المرحلة؟"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">شرط الانتقال</Label>
                <Input
                  value={newStage.trigger}
                  onChange={e => setNewStage(p => ({ ...p, trigger: e.target.value }))}
                  className="text-right"
                  placeholder="ما الذي يجب تنفيذه للانتقال لهذه المرحلة؟"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  onClick={handleAddStage}
                  disabled={!newStage.label.trim()}
                  className="bg-blue-600 hover:bg-blue-700 gap-1"
                >
                  <Plus className="h-4 w-4" />
                  إضافة المرحلة
                </Button>
                <Button
                  variant="outline"
                  onClick={() => { setAddingStage(false); setNewStage({ ...EMPTY_STAGE }); }}
                >
                  إلغاء
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 border border-slate-100">
          <strong>ملاحظة:</strong> بعد الحفظ، تنعكس المسميات والألوان في لوحة التحكم وجدول الطلبات. يُنصح باستخدام "إعادة الضبط" إذا أردت العودة للإعدادات الأصلية.
        </p>
      </div>

      {/* ── Divider ── */}
      <div className="border-t border-slate-200" />

      {/* ── Section 2: Supplier Categories ── */}
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Tags className="h-6 w-6 text-orange-500" />
              فئات الموردين
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              هذه القائمة تظهر كخيارات عند إضافة مورد جديد — أضف أو احذف الفئات حسب حاجة العمليات
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleResetCats} className="gap-1 text-sm">
              <RotateCcw className="h-3.5 w-3.5" />
              استعادة الافتراضي
            </Button>
            <Button size="sm" onClick={handleSaveCats} className="bg-orange-600 hover:bg-orange-700 gap-2">
              {catsSaved && <CheckCircle className="h-4 w-4 text-emerald-200" />}
              {catsSaved ? "تم الحفظ" : "حفظ الفئات"}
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
                    title="حذف الفئة"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {cats.length === 0 && (
                <p className="text-sm text-slate-400 italic">لا توجد فئات — أضف فئة جديدة أدناه</p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-2 items-end">
          <div className="flex-1 space-y-1">
            <Label className="text-sm font-medium">إضافة فئة جديدة</Label>
            <Input
              value={newCat}
              onChange={e => setNewCat(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddCat(); } }}
              placeholder="مثال: أدوية ومستلزمات صحية"
              className="text-right"
            />
          </div>
          <Button
            type="button"
            onClick={handleAddCat}
            disabled={!newCat.trim() || cats.includes(newCat.trim())}
            className="bg-orange-600 hover:bg-orange-700 gap-1"
          >
            <Plus className="h-4 w-4" />
            إضافة
          </Button>
        </div>

        {newCat.trim() && cats.includes(newCat.trim()) && (
          <p className="text-xs text-red-500">هذه الفئة موجودة بالفعل</p>
        )}
      </div>

      {/* ── Divider ── */}
      <div className="border-t border-slate-200" />

      {/* ── Section 3: Procurement & Finance Statuses ── */}
      <div className="space-y-8">

        {/* ── 3A: Procurement Statuses ── */}
        <div className="space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <ClipboardList className="h-6 w-6 text-orange-500" />
                حالات المشتريات
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                قائمة الحالات التي تظهر في عمود "الحالة" وعند تعديل الطلبات — أضف حالات جديدة أو احذف القديمة
              </p>
            </div>
            <div className="flex items-center gap-3">
              {procStSaved && (
                <span className="flex items-center gap-1 text-emerald-600 text-sm font-medium animate-pulse">
                  <CheckCircle className="h-4 w-4" />
                  تم الحفظ تلقائياً
                </span>
              )}
              <Button variant="outline" size="sm" onClick={handleResetProcSt} className="gap-1 text-sm">
                <RotateCcw className="h-3.5 w-3.5" />
                استعادة الافتراضي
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
                      title="حذف"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {procStatuses.length === 0 && (
                  <p className="text-sm text-slate-400 italic">لا توجد حالات — أضف حالة جديدة أدناه</p>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2 items-end">
            <div className="flex-1 space-y-1">
              <Label className="text-sm font-medium">إضافة حالة مشتريات جديدة</Label>
              <Input
                value={newProcSt}
                onChange={e => setNewProcSt(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddProcSt(); } }}
                placeholder="مثال: Under Committee Review"
                className="text-right"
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
              إضافة
            </Button>
          </div>
          {newProcSt.trim() && procStatuses.includes(newProcSt.trim()) && (
            <p className="text-xs text-red-500">هذه الحالة موجودة بالفعل</p>
          )}
        </div>

        {/* ── 3B: Finance / Cash Statuses ── */}
        <div className="space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Banknote className="h-6 w-6 text-purple-500" />
                حالات الملف المالي والدفع (كاش / PTT)
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                حالات الدفع والملف المالي — أي حالة تحتوي على كلمة "كاش" أو "cash" ستُصنَّف تلقائياً كـ "محجوب نقداً"
              </p>
            </div>
            <div className="flex items-center gap-3">
              {finStSaved && (
                <span className="flex items-center gap-1 text-emerald-600 text-sm font-medium animate-pulse">
                  <CheckCircle className="h-4 w-4" />
                  تم الحفظ تلقائياً
                </span>
              )}
              <Button variant="outline" size="sm" onClick={handleResetFinSt} className="gap-1 text-sm">
                <RotateCcw className="h-3.5 w-3.5" />
                استعادة الافتراضي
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
                          محجوب كاش
                        </Badge>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteFinSt(st)}
                        className="text-slate-400 hover:text-red-600 transition-colors opacity-50 group-hover:opacity-100"
                        title="حذف"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
                {finStatuses.length === 0 && (
                  <p className="text-sm text-slate-400 italic">لا توجد حالات — أضف حالة جديدة أدناه</p>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2 items-end">
            <div className="flex-1 space-y-1">
              <Label className="text-sm font-medium">إضافة حالة مالية جديدة</Label>
              <Input
                value={newFinSt}
                onChange={e => setNewFinSt(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddFinSt(); } }}
                placeholder="مثال: بانتظار تحويل بنكي"
                className="text-right"
              />
            </div>
            <Button
              type="button"
              onClick={handleAddFinSt}
              disabled={!newFinSt.trim() || finStatuses.includes(newFinSt.trim())}
              className="bg-purple-600 hover:bg-purple-700 gap-1"
            >
              <Plus className="h-4 w-4" />
              إضافة
            </Button>
          </div>
          {newFinSt.trim() && finStatuses.includes(newFinSt.trim()) && (
            <p className="text-xs text-red-500">هذه الحالة موجودة بالفعل</p>
          )}

          <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 border border-slate-100">
            <strong>تنبيه:</strong> أي حالة تحتوي على كلمة <strong>كاش</strong> أو <strong>cash</strong> ستُعلَّم تلقائياً بـ "محجوب كاش" في لوحة التحكم والتنبيهات.
          </p>
        </div>
      </div>

      {/* ── Divider ── */}
      <div className="border-t border-slate-200" />

      {/* ── Section 3C: Procurement Thresholds ── */}
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <TrendingUp className="h-6 w-6 text-teal-500" />
              عتبات الشراء
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              حدود مالية تحدد طريقة الشراء المناسبة — تُقترح تلقائياً عند إنشاء الطلب حسب التكلفة التقديرية
            </p>
          </div>
          <div className="flex items-center gap-3">
            {thresholdSaved && (
              <span className="flex items-center gap-1 text-emerald-600 text-sm font-medium animate-pulse">
                <CheckCircle className="h-4 w-4" />
                تم الحفظ
              </span>
            )}
            <Button variant="outline" size="sm" onClick={handleResetThresholds} className="gap-1 text-sm">
              <RotateCcw className="h-3.5 w-3.5" />
              استعادة الافتراضي
            </Button>
          </div>
        </div>

        <Card className="shadow-sm overflow-hidden">
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-right text-xs font-bold text-slate-500 uppercase tracking-wide">
                  <th className="px-4 py-3">اسم العتبة</th>
                  <th className="px-4 py-3">الحد الأدنى ($)</th>
                  <th className="px-4 py-3">الحد الأقصى ($)</th>
                  <th className="px-4 py-3">نوع</th>
                  <th className="px-4 py-3 text-center w-16">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {thresholds.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60 transition-colors group">
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-bold bg-${t.color}-100 text-${t.color}-700 border border-${t.color}-200`}>
                        {t.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {t.isEmergency ? (
                        <span className="text-slate-400 text-xs italic">— أي مبلغ —</span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          defaultValue={t.minAmount}
                          onBlur={e => handleUpdateThreshold(t.id, "minAmount", Number(e.target.value))}
                          className="border border-slate-200 rounded px-2 py-1 text-xs font-mono w-28 text-right focus:outline-none focus:ring-1 focus:ring-teal-300"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {t.isEmergency ? (
                        <span className="text-slate-400 text-xs italic">— أي مبلغ —</span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          defaultValue={t.maxAmount ?? ""}
                          placeholder="بلا حد"
                          onBlur={e => handleUpdateThreshold(t.id, "maxAmount", e.target.value === "" ? null : Number(e.target.value))}
                          className="border border-slate-200 rounded px-2 py-1 text-xs font-mono w-28 text-right focus:outline-none focus:ring-1 focus:ring-teal-300"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {t.isEmergency ? (
                        <Badge className="bg-rose-100 text-rose-700 border border-rose-200 font-normal text-xs">طوارئ</Badge>
                      ) : (
                        <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-normal text-xs">عادي</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteThreshold(t.id)}
                        className="text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                        title="حذف العتبة"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {thresholds.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-400 italic">
                      لا توجد عتبات — أضف عتبة جديدة أدناه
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
              <Plus className="h-3.5 w-3.5" /> إضافة عتبة جديدة
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1 col-span-2 sm:col-span-1">
                <Label className="text-xs">اسم العتبة <span className="text-red-500">*</span></Label>
                <Input
                  value={newThreshold.name}
                  onChange={e => setNewThreshold(p => ({ ...p, name: e.target.value }))}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddThreshold(); } }}
                  placeholder="مثال: مناقصة مفتوحة"
                  className="text-right text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">الحد الأدنى ($)</Label>
                <Input
                  type="number" min={0}
                  value={newThreshold.minAmount}
                  onChange={e => setNewThreshold(p => ({ ...p, minAmount: Number(e.target.value) }))}
                  className="font-mono text-sm"
                  disabled={!!newThreshold.isEmergency}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">الحد الأقصى ($) — فارغ = بلا حد</Label>
                <Input
                  type="number" min={0}
                  value={newThreshold.maxAmount ?? ""}
                  onChange={e => setNewThreshold(p => ({ ...p, maxAmount: e.target.value === "" ? null : Number(e.target.value) }))}
                  className="font-mono text-sm"
                  placeholder="بلا حد"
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
                  عتبة طوارئ (أي مبلغ)
                </label>
                <Button
                  type="button"
                  onClick={handleAddThreshold}
                  disabled={!newThreshold.name.trim() || thresholds.some(t => t.name === newThreshold.name.trim())}
                  className="bg-teal-600 hover:bg-teal-700 gap-1 mt-1 w-full"
                  size="sm"
                >
                  <Plus className="h-4 w-4" />
                  إضافة
                </Button>
              </div>
            </div>
            {newThreshold.name.trim() && thresholds.some(t => t.name === newThreshold.name.trim()) && (
              <p className="text-xs text-red-500 mt-2">هذه العتبة موجودة بالفعل</p>
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 border border-slate-100">
          <strong>تنبيه:</strong> تعديل الحدود المالية هنا لا يؤثر على الطلبات المُدخلة مسبقاً — يُطبَّق على الطلبات الجديدة فقط.
        </p>

        {/* ── Signatories per threshold ── */}
        <SignatoriesSection
          thresholds={thresholds}
          selectedSignatory={selectedSignatory}
          setSelectedSignatory={setSelectedSignatory}
          onAdd={handleAddSignatory}
          onRemove={handleRemoveSignatory}
        />
      </div>

      {/* ── Divider ── */}
      <div className="border-t border-slate-200" />

      {/* ── Section 4: Staff per Department ── */}
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Users className="h-6 w-6 text-blue-500" />
              موظفو الأقسام
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              الأسماء المضافة هنا تظهر كقوائم منسدلة عند تحديث كل طلب — حدّد الموظف المسؤول في كل قسم
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleResetStaff} className="gap-1 text-sm">
              <RotateCcw className="h-3.5 w-3.5" />
              استعادة الافتراضي
            </Button>
            <Button size="sm" onClick={handleSaveStaff} className="bg-blue-600 hover:bg-blue-700 gap-2">
              {staffSaved && <CheckCircle className="h-4 w-4 text-emerald-200" />}
              {staffSaved ? "تم الحفظ" : "حفظ القوائم"}
            </Button>
          </div>
        </div>

        {(
          [
            { key: "programs"    as const, label: "البرامج",     color: "blue",    dotColor: "bg-blue-500",    badgeColor: "bg-blue-50 border-blue-200 text-blue-800",    inputFocus: "focus:ring-blue-200"   },
            { key: "procurement" as const, label: "المشتريات",   color: "orange",  dotColor: "bg-orange-500",  badgeColor: "bg-orange-50 border-orange-200 text-orange-800",  inputFocus: "focus:ring-orange-200" },
            { key: "logistics"   as const, label: "اللوجستيك",   color: "emerald", dotColor: "bg-emerald-500", badgeColor: "bg-emerald-50 border-emerald-200 text-emerald-800", inputFocus: "focus:ring-emerald-200" },
            { key: "finance"     as const, label: "المالية",      color: "purple",  dotColor: "bg-purple-500",  badgeColor: "bg-purple-50 border-purple-200 text-purple-800",  inputFocus: "focus:ring-purple-200" },
          ]
        ).map(dept => (
          <Card key={dept.key} className="shadow-sm border border-slate-200">
            <CardHeader className="pb-2 pt-4 px-5">
              <div className={`flex items-center gap-2 font-bold text-sm text-${dept.color}-800`}>
                <span className={`w-2.5 h-2.5 rounded-full ${dept.dotColor}`} />
                قسم {dept.label}
                <Badge variant="outline" className="text-xs mr-auto font-normal text-slate-500">
                  {staff[dept.key].length} موظف
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-4 space-y-3">
              {/* Name chips */}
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
                      title="حذف"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {staff[dept.key].length === 0 && (
                  <p className="text-sm text-slate-400 italic self-center">لا يوجد موظفون — أضف اسماً أدناه</p>
                )}
              </div>

              {/* Add input */}
              <div className="flex gap-2 items-center">
                <Input
                  value={newStaffName[dept.key]}
                  onChange={e => setNewStaffName(prev => ({ ...prev, [dept.key]: e.target.value }))}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddStaffName(dept.key); } }}
                  placeholder={`اسم موظف في ${dept.label}…`}
                  className={`text-right flex-1 ${dept.inputFocus}`}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleAddStaffName(dept.key)}
                  disabled={!newStaffName[dept.key].trim() || staff[dept.key].includes(newStaffName[dept.key].trim())}
                  className={`bg-${dept.color}-600 hover:bg-${dept.color}-700 gap-1 shrink-0`}
                >
                  <Plus className="h-4 w-4" />
                  إضافة
                </Button>
              </div>
              {newStaffName[dept.key].trim() && staff[dept.key].includes(newStaffName[dept.key].trim()) && (
                <p className="text-xs text-red-500">هذا الاسم موجود بالفعل في القائمة</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {saved && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-emerald-700 text-white px-6 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2 z-50">
          <CheckCircle className="h-4 w-4" />
          تم حفظ إعدادات المراحل بنجاح
        </div>
      )}

      {/* ── Section 7: Backup & Restore ── */}
      <BackupRestoreSection />
    </div>
  );
}

// ─── Backup & Restore Section ─────────────────────────────────────────────────
function BackupRestoreSection() {
  const { resetData } = useStore();
  const [exporting,  setExporting]  = useState(false);
  const [importing,  setImporting]  = useState(false);
  const [exportDone, setExportDone] = useState(false);
  const [importDone, setImportDone] = useState(false);
  const [importErr,  setImportErr]  = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // ── Export ──────────────────────────────────────────────────────────────────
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
      setImportErr("فشل تصدير البيانات — تأكد من اتصال الخادم");
    } finally {
      setExporting(false);
    }
  };

  // ── Import (restore) ────────────────────────────────────────────────────────
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setImportErr("");
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const raw = JSON.parse(ev.target?.result as string);
        // Basic validation
        if (!raw.prs || !raw.users || !raw.budgetLines) {
          setImportErr("الملف غير صالح — يبدو أنه ليس نسخة احتياطية من هذا النظام");
          return;
        }
        setImporting(true);
        await api.reset({
          prs:         raw.prs         || [],
          budgetLines: raw.budgetLines || [],
          suppliers:   raw.suppliers   || [],
          locations:   raw.locations   || [],
          users:       raw.users       || [],
          settings:    raw.settings    || {},
        });
        // Sync local state to match the restored DB
        resetData();
        // Re-fetch fresh state
        const fresh = await api.getState();
        // Hydrate localStorage settings from restored data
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
        setImportErr("حدث خطأ أثناء الاستعادة — تأكد من صحة الملف");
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
          النسخ الاحتياطي والاستعادة
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          صدّر نسخة كاملة من قاعدة البيانات (طلبات، موردون، ميزانية، مستخدمون، إعدادات) — أو استعد من نسخة سابقة
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Export card */}
        <Card className="shadow-sm border border-emerald-200 bg-emerald-50/30">
          <CardContent className="pt-5 pb-5 px-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <Download className="h-5 w-5" />
              <h3 className="font-bold text-base">تصدير النسخة الاحتياطية</h3>
            </div>
            <p className="text-sm text-slate-600">
              تنزيل ملف JSON يحتوي على جميع البيانات الحالية في قاعدة البيانات المشتركة
            </p>
            <ul className="text-xs text-slate-500 space-y-0.5 list-inside">
              {["جميع طلبات الشراء وسجل التغييرات", "الموردون والمواقع", "خطوط الميزانية", "قائمة المستخدمين", "إعدادات النظام"].map(t => (
                <li key={t} className="flex items-center gap-1.5">
                  <span className="inline-block w-1 h-1 rounded-full bg-emerald-400 shrink-0" />
                  {t}
                </li>
              ))}
            </ul>
            <Button
              onClick={handleExport}
              disabled={exporting}
              className="w-full bg-emerald-700 hover:bg-emerald-800 gap-2"
            >
              {exportDone
                ? <><CheckCircle className="h-4 w-4" /> تم التنزيل بنجاح</>
                : exporting
                  ? <span className="animate-pulse">جاري التصدير…</span>
                  : <><Download className="h-4 w-4" /> تصدير النسخة الاحتياطية</>
              }
            </Button>
          </CardContent>
        </Card>

        {/* Import card */}
        <Card className="shadow-sm border border-amber-200 bg-amber-50/30">
          <CardContent className="pt-5 pb-5 px-5 space-y-3">
            <div className="flex items-center gap-2 text-amber-700">
              <Upload className="h-5 w-5" />
              <h3 className="font-bold text-base">استعادة من نسخة احتياطية</h3>
            </div>
            <div className="flex items-start gap-2 bg-amber-100 border border-amber-300 rounded-lg px-3 py-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700">
                <strong>تحذير:</strong> ستُستبدل جميع البيانات الحالية في قاعدة البيانات بالبيانات الموجودة في الملف. هذا الإجراء لا يمكن التراجع عنه.
              </p>
            </div>
            <p className="text-sm text-slate-600">
              اختر ملف JSON تم تصديره مسبقاً من هذا النظام لاستعادة البيانات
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
                استعادة من ملف…
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-center text-red-600 font-semibold">هل أنت متأكد؟ ستُمسح جميع البيانات الحالية</p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => setConfirmReset(false)}
                  >
                    إلغاء
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 bg-red-600 hover:bg-red-700 gap-1"
                    disabled={importing}
                    onClick={() => { setConfirmReset(false); fileRef.current?.click(); }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {importing ? "جاري الاستعادة…" : "نعم، اختر ملف"}
                  </Button>
                </div>
              </div>
            )}

            {importDone && (
              <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                <CheckCircle className="h-4 w-4 shrink-0" />
                تمت الاستعادة بنجاح — يرجى إعادة تحميل الصفحة لرؤية البيانات المستعادة
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
