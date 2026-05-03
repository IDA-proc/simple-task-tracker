import { useState } from "react";
import { STAGE_RULES, StageRule, loadSupplierCategories, saveSupplierCategories, DEFAULT_SUPPLIER_CATEGORIES } from "@/data/initialData";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Settings2, ChevronLeft, CheckCircle, Tags, Plus, Trash2, RotateCcw } from "lucide-react";

const STAGE_SETTINGS_KEY = "syr_stage_rules_v1";

function loadRules(): StageRule[] {
  try {
    const s = localStorage.getItem(STAGE_SETTINGS_KEY);
    if (s) return JSON.parse(s);
  } catch {}
  return STAGE_RULES;
}

function saveRules(rules: StageRule[]) {
  localStorage.setItem(STAGE_SETTINGS_KEY, JSON.stringify(rules));
}

export function StageSettings() {
  const [rules, setRules] = useState<StageRule[]>(loadRules);
  const [saved, setSaved] = useState(false);

  // Supplier categories state
  const [cats, setCats] = useState<string[]>(loadSupplierCategories);
  const [newCat, setNewCat] = useState("");
  const [catsSaved, setCatsSaved] = useState(false);

  const update = (idx: number, field: keyof StageRule, value: string) => {
    setRules(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r));
    setSaved(false);
  };

  const handleSave = () => {
    saveRules(rules);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleReset = () => {
    setRules(STAGE_RULES);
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

  return (
    <div className="space-y-10" dir="rtl">

      {/* ── Section 1: Stage Rules ── */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Settings2 className="h-6 w-6 text-slate-600" />
              إعدادات مراحل الطلبات
            </h2>
            <p className="text-sm text-slate-500 mt-1">حدد الشرط الذي يجب تحقيقه للانتقال إلى كل مرحلة</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleReset} className="text-sm">إعادة الضبط</Button>
            <Button onClick={handleSave} className="bg-slate-900 hover:bg-slate-800 gap-2">
              {saved ? <CheckCircle className="h-4 w-4 text-emerald-400" /> : null}
              {saved ? "تم الحفظ" : "حفظ الإعدادات"}
            </Button>
          </div>
        </div>

        {/* Visual flow */}
        <div className="flex items-center gap-1 overflow-x-auto pb-2">
          {rules.map((rule, i) => (
            <div key={rule.stage} className="flex items-center gap-1 shrink-0">
              <div className={`w-8 h-8 rounded-full ${rule.color} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                {rule.stage}
              </div>
              {i < rules.length - 1 && <ChevronLeft className="h-4 w-4 text-slate-300 shrink-0" />}
            </div>
          ))}
        </div>

        {/* Stage cards */}
        <div className="space-y-4">
          {rules.map((rule, idx) => (
            <Card key={rule.stage} className="shadow-sm">
              <CardHeader className="pb-3 pt-4">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-full ${rule.color} flex items-center justify-center text-white font-bold text-sm shrink-0`}>
                    {rule.stage}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base font-bold text-slate-800">{rule.label}</CardTitle>
                      <Badge variant="outline" className="text-xs">مرحلة {rule.stage}</Badge>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-500">وصف المرحلة</Label>
                  <Input
                    value={rule.description}
                    onChange={e => update(idx, "description", e.target.value)}
                    className="text-right text-sm"
                    placeholder="وصف ما يحدث في هذه المرحلة"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-500">شرط الانتقال لهذه المرحلة</Label>
                  <Input
                    value={rule.trigger}
                    onChange={e => update(idx, "trigger", e.target.value)}
                    className="text-right text-sm"
                    placeholder="ما الذي يجب تعبئته أو تنفيذه للوصول لهذه المرحلة؟"
                    disabled={rule.stage === 1}
                  />
                  {rule.stage === 1 && (
                    <p className="text-xs text-slate-400">المرحلة الأولى تتم تلقائياً عند إنشاء الطلب</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* ── Divider ── */}
      <div className="border-t border-slate-200" />

      {/* ── Section 2: Supplier Categories ── */}
      <div className="space-y-5">
        <div className="flex items-center justify-between">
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
              {catsSaved ? <CheckCircle className="h-4 w-4 text-emerald-200" /> : null}
              {catsSaved ? "تم الحفظ" : "حفظ الفئات"}
            </Button>
          </div>
        </div>

        {/* Current categories */}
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

        {/* Add new category */}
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

        <p className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 border border-slate-100">
          <strong>تذكير:</strong> بعد حفظ الفئات، ستظهر التغييرات مباشرة عند إضافة مورد جديد أو تعديل مورد موجود.
        </p>
      </div>

      {saved && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-emerald-700 text-white px-6 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2 z-50">
          <CheckCircle className="h-4 w-4" />
          تم حفظ إعدادات المراحل بنجاح
        </div>
      )}
    </div>
  );
}
