import { useState } from "react";
import { useStore, useAuth, loadEmailDomain, saveEmailDomain } from "@/data/store";
import { AppUser, ALL_PAGES, PermLevel, ROLE_ARABIC, ROLE_COLORS, defaultPermsForRole } from "@/data/initialData";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Plus, Edit, Shield, Eye, EyeOff, KeyRound, AlertTriangle, Mail, Globe, CheckCircle2, RefreshCw } from "lucide-react";

const PERM_OPTIONS: { value: PermLevel; label: string; color: string }[] = [
  { value: "none", label: "محجوب",  color: "bg-slate-100 text-slate-500 border-slate-200" },
  { value: "view", label: "عرض",   color: "bg-blue-100 text-blue-700 border-blue-200" },
  { value: "edit", label: "تعديل", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
];

function PermCell({ value, onChange }: { value: PermLevel; onChange: (v: PermLevel) => void }) {
  const cycle: PermLevel[] = ["none", "view", "edit"];
  const next = () => onChange(cycle[(cycle.indexOf(value) + 1) % cycle.length]);
  const opt = PERM_OPTIONS.find(o => o.value === value)!;
  return (
    <button
      onClick={next}
      className={`text-xs px-2 py-0.5 rounded border font-medium cursor-pointer transition-all hover:opacity-80 ${opt.color}`}
    >
      {opt.label}
    </button>
  );
}

function ConfirmDialog({
  open, title, message, confirmLabel, confirmClass, onConfirm, onCancel,
}: {
  open: boolean; title: string; message: string; confirmLabel: string; confirmClass: string;
  onConfirm: () => void; onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <Dialog open onOpenChange={onCancel}>
      <DialogContent className="max-w-sm" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            {title}
          </DialogTitle>
          <DialogDescription>{message}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 justify-end mt-2">
          <Button variant="outline" onClick={onCancel}>إلغاء</Button>
          <Button onClick={onConfirm} className={confirmClass}>{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function UsersAdmin() {
  const { state, updateUser, addUser } = useStore();
  const { refreshFromStore } = useAuth();
  const [editingUser, setEditingUser]   = useState<AppUser | null>(null);
  const [isAdding, setIsAdding]         = useState(false);
  const [showPassFor, setShowPassFor]   = useState<string | null>(null);
  const [filterRole, setFilterRole]     = useState("all");
  const [resetTarget, setResetTarget]   = useState<AppUser | null>(null);
  const [resetNewPass, setResetNewPass] = useState("syr2026");
  const [resetDone, setResetDone]       = useState(false);
  const [confirmToggle, setConfirmToggle] = useState<AppUser | null>(null);

  // ── Email domain setting ────────────────────────────────────────────────────
  const [emailDomain, setEmailDomain]   = useState(() => loadEmailDomain());
  const [domainInput, setDomainInput]   = useState(() => loadEmailDomain());
  const [domainSaved, setDomainSaved]   = useState(false);
  const [bulkApplied, setBulkApplied]   = useState(0);

  const handleSaveDomain = () => {
    const clean = domainInput.trim().replace(/^@/, "").toLowerCase();
    setDomainInput(clean);
    setEmailDomain(clean);
    saveEmailDomain(clean);
    setDomainSaved(true);
    setTimeout(() => setDomainSaved(false), 2500);
  };

  const handleBulkApply = () => {
    if (!emailDomain) return;
    const missing = state.users.filter(u => !u.email);
    missing.forEach(u => updateUser(u.id, { email: `${u.username}@${emailDomain}` }));
    setBulkApplied(missing.length);
    setTimeout(() => setBulkApplied(0), 3000);
  };

  const missingEmailCount = state.users.filter(u => !u.email).length;

  const users    = state.users;
  const filtered = filterRole === "all" ? users : users.filter(u => u.role === filterRole);

  const handlePermChange = (userId: string, page: string, val: PermLevel) => {
    const user = users.find(u => u.id === userId);
    if (!user) return;
    const newPerms = { ...user.permissions, [page]: val };
    updateUser(userId, { permissions: newPerms });
    refreshFromStore(state.users.map(u => u.id === userId ? { ...u, permissions: newPerms } : u));
  };

  const handleToggleActive = (user: AppUser) => {
    updateUser(user.id, { active: !user.active });
    setConfirmToggle(null);
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="h-6 w-6 text-slate-600" />
            إدارة المستخدمين
          </h2>
          <p className="text-sm text-slate-500 mt-1">{users.length} مستخدم مسجل — انقر على الصلاحية لتغييرها</p>
        </div>
        <Button onClick={() => setIsAdding(true)} className="bg-slate-900 hover:bg-slate-800 gap-2">
          <Plus className="h-4 w-4" />
          إضافة مستخدم
        </Button>
      </div>

      {/* ── Email domain panel ──────────────────────────────────────────────── */}
      <Card className="border-blue-100 bg-blue-50/50 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-5">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-600" />
            <span className="font-semibold text-slate-800 text-sm">نطاق الإيميل المؤسسي</span>
            {emailDomain && (
              <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-white">
                @{emailDomain}
              </Badge>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            أدخل نطاق المؤسسة مرة واحدة — يُولَّد إيميل كل موظف تلقائياً عند الإضافة
          </p>
        </CardHeader>
        <CardContent className="px-5 pb-4">
          <div className="flex items-end gap-2 flex-wrap">
            <div className="flex-1 min-w-48 space-y-1">
              <Label className="text-xs text-slate-600">نطاق المؤسسة</Label>
              <div className="flex items-center">
                <span className="text-sm text-slate-400 px-2 py-2 bg-slate-100 border border-e-0 border-slate-200 rounded-s-md">@</span>
                <Input
                  value={domainInput}
                  onChange={e => setDomainInput(e.target.value.replace(/^@/, ""))}
                  onKeyDown={e => e.key === "Enter" && handleSaveDomain()}
                  placeholder="yourorganization.org"
                  dir="ltr"
                  className="rounded-s-none text-sm"
                />
              </div>
            </div>
            <Button
              onClick={handleSaveDomain}
              disabled={!domainInput.trim()}
              className="bg-blue-600 hover:bg-blue-700 gap-1.5 text-sm"
            >
              {domainSaved
                ? <><CheckCircle2 className="h-3.5 w-3.5" />تم الحفظ</>
                : "حفظ النطاق"}
            </Button>
            {emailDomain && missingEmailCount > 0 && (
              <Button
                variant="outline"
                onClick={handleBulkApply}
                className="border-blue-300 text-blue-700 hover:bg-blue-50 gap-1.5 text-sm"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {bulkApplied > 0
                  ? `✓ طُبِّق على ${bulkApplied} موظف`
                  : `تطبيق على ${missingEmailCount} موظف بدون إيميل`}
              </Button>
            )}
            {emailDomain && missingEmailCount === 0 && (
              <span className="text-xs text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />جميع الموظفين لديهم إيميل
              </span>
            )}
          </div>
          {emailDomain && (
            <p className="text-xs text-slate-400 mt-2">
              مثال: الموظف <span className="font-mono text-slate-600">ahmad.hassan</span> سيحصل على إيميل <span className="font-mono text-blue-600">ahmad.hassan@{emailDomain}</span>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Role filter */}
      <div className="flex gap-2 flex-wrap">
        {["all", ...Object.keys(ROLE_ARABIC)].map(r => (
          <button
            key={r}
            onClick={() => setFilterRole(r)}
            className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${filterRole === r ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"}`}
          >
            {r === "all" ? "الكل" : ROLE_ARABIC[r]}
            {r !== "all" && <span className="mr-1 opacity-60">({users.filter(u => u.role === r).length})</span>}
          </button>
        ))}
      </div>

      {/* Users list */}
      <div className="space-y-4">
        {filtered.map(user => (
          <Card key={user.id} className={`shadow-sm border ${!user.active ? "opacity-60" : ""}`}>
            <CardHeader className="pb-3 pt-4 px-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm ${ROLE_COLORS[user.role] || "bg-slate-400"}`}>
                    {user.name.substring(0, 2)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">{user.name}</span>
                      <Badge variant="outline" className="text-xs">{ROLE_ARABIC[user.role] || user.role}</Badge>
                      {!user.active && <Badge variant="secondary" className="text-xs">معطل</Badge>}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                      <span className="text-xs text-slate-400 font-mono">{user.username}</span>
                      <button
                        onClick={() => setShowPassFor(showPassFor === user.id ? null : user.id)}
                        className="text-xs text-slate-400 flex items-center gap-1 hover:text-slate-600"
                      >
                        {showPassFor === user.id ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        {showPassFor === user.id ? user.password : "••••••"}
                      </button>
                      {user.email ? (
                        <span className="text-xs text-blue-500 flex items-center gap-1" title="إيميل التنبيهات">
                          <Mail className="h-3 w-3" />{user.email}
                        </span>
                      ) : (
                        <span className="text-xs text-amber-500 flex items-center gap-1" title="لا يوجد إيميل — لن يتلقى تنبيهات التوقيع">
                          <Mail className="h-3 w-3" />لا يوجد إيميل
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setConfirmToggle(user)}
                    className={`text-xs px-3 py-1 rounded border transition-all ${user.active ? "border-red-200 text-red-600 hover:bg-red-50" : "border-emerald-200 text-emerald-600 hover:bg-emerald-50"}`}
                    title={user.active ? "تعطيل الحساب" : "تفعيل الحساب"}
                  >
                    {user.active ? "تعطيل" : "تفعيل"}
                  </button>
                  <Button
                    variant="ghost" size="icon"
                    onClick={() => { setResetTarget(user); setResetNewPass("syr2026"); setResetDone(false); }}
                    title="إعادة تعيين كلمة المرور"
                  >
                    <KeyRound className="h-4 w-4 text-amber-500" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setEditingUser(user)}>
                    <Edit className="h-4 w-4 text-slate-400" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-0 px-5 pb-4">
              <div className="border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1 mb-3">
                  <Shield className="h-3 w-3 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">الصلاحيات</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-4 gap-y-2">
                  {ALL_PAGES.map(page => {
                    const perm = user.permissions[page.key] || "none";
                    return (
                      <div key={page.key} className="flex flex-col items-end gap-1">
                        <span className="text-xs text-slate-500 font-medium">{page.label}</span>
                        {user.role === "Admin" ? (
                          <span className="text-xs px-2 py-0.5 rounded border bg-slate-800 text-white border-slate-700">كامل</span>
                        ) : (
                          <PermCell value={perm as PermLevel} onChange={val => handlePermChange(user.id, page.key, val)} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Confirm toggle active dialog */}
      <ConfirmDialog
        open={!!confirmToggle}
        title={confirmToggle?.active ? "تعطيل الحساب" : "تفعيل الحساب"}
        message={confirmToggle?.active
          ? `هل أنت متأكد من تعطيل حساب "${confirmToggle?.name}"؟ لن يتمكن من الدخول للنظام.`
          : `هل تريد تفعيل حساب "${confirmToggle?.name}" مجدداً؟`}
        confirmLabel={confirmToggle?.active ? "تعطيل" : "تفعيل"}
        confirmClass={confirmToggle?.active ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"}
        onConfirm={() => confirmToggle && handleToggleActive(confirmToggle)}
        onCancel={() => setConfirmToggle(null)}
      />

      {/* Add/Edit Modal */}
      {(isAdding || editingUser) && (
        <UserFormDialog
          user={editingUser}
          emailDomain={emailDomain}
          onClose={() => { setIsAdding(false); setEditingUser(null); }}
          onSave={data => {
            if (editingUser) {
              updateUser(editingUser.id, data);
            } else {
              const newId = "U" + Date.now().toString(36).toUpperCase();
              addUser({ id: newId, ...data, permissions: data.permissions || {} } as AppUser);
            }
            setIsAdding(false);
            setEditingUser(null);
          }}
          existingUsers={users}
        />
      )}

      {/* Reset password dialog */}
      {resetTarget && (
        <Dialog open onOpenChange={() => { setResetTarget(null); setResetDone(false); }}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-amber-500" />
                إعادة تعيين كلمة المرور
              </DialogTitle>
              <DialogDescription>
                تعيين كلمة مرور جديدة للمستخدم <strong>{resetTarget.name}</strong>
              </DialogDescription>
            </DialogHeader>
            {!resetDone ? (
              <div className="space-y-4 mt-1">
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                  سيتم تغيير كلمة مرور <strong>{resetTarget.name}</strong> ({resetTarget.username}) — أخبر الموظف بالكلمة الجديدة بعد الحفظ
                </div>
                <div className="space-y-1">
                  <Label>كلمة المرور الجديدة</Label>
                  <Input value={resetNewPass} onChange={e => setResetNewPass(e.target.value)} dir="ltr" placeholder="كلمة المرور الجديدة" />
                  <p className="text-xs text-slate-400">الافتراضي: syr2026</p>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setResetTarget(null)}>إلغاء</Button>
                  <Button
                    disabled={!resetNewPass || resetNewPass.length < 4}
                    onClick={() => { updateUser(resetTarget.id, { password: resetNewPass }); setResetDone(true); }}
                    className="bg-amber-600 hover:bg-amber-700"
                  >
                    تعيين كلمة المرور
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 mt-1">
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-center space-y-2">
                  <p className="text-2xl">✅</p>
                  <p className="text-sm font-semibold text-emerald-800">تم تعيين كلمة المرور بنجاح</p>
                  <p className="text-xs text-emerald-700">
                    كلمة المرور الجديدة لـ <strong>{resetTarget.username}</strong> هي:{" "}
                    <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-300">{resetNewPass}</span>
                  </p>
                  <p className="text-xs text-slate-500">أخبر الموظف بهذه الكلمة ليدخل ويغيرها من ملفه الشخصي</p>
                </div>
                <div className="flex justify-end">
                  <Button onClick={() => { setResetTarget(null); setResetDone(false); }}>إغلاق</Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function UserFormDialog({ user, emailDomain, onClose, onSave, existingUsers }: {
  user: AppUser | null;
  emailDomain: string;
  onClose: () => void;
  onSave: (data: Partial<AppUser>) => void;
  existingUsers: AppUser[];
}) {
  const isEdit = !!user;
  const [name, setName]         = useState(user?.name || "");
  const [username, setUsername] = useState(user?.username || "");
  const [password, setPassword] = useState(user?.password || "syr2026");
  const [email, setEmail]       = useState(user?.email || "");
  const [emailManual, setEmailManual] = useState(!!user?.email);
  const [role, setRole]         = useState(user?.role || "Programs");
  const [dept, setDept]         = useState(user?.department || "");
  const [error, setError]       = useState("");

  // Auto-fill email from username + domain (only when not manually edited)
  const handleUsernameChange = (val: string) => {
    setUsername(val);
    if (!emailManual && emailDomain && val.trim()) {
      setEmail(`${val.trim()}@${emailDomain}`);
    } else if (!emailManual && !val.trim()) {
      setEmail("");
    }
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    setEmailManual(true);
  };

  const handleSave = () => {
    if (!name || !username || !password || !role) { setError("يرجى ملء جميع الحقول"); return; }
    const dup = existingUsers.find(u => u.username === username && u.id !== user?.id);
    if (dup) { setError("اسم المستخدم مستخدم من قبل"); return; }
    if (email && !email.includes("@")) { setError("صيغة الإيميل غير صحيحة"); return; }
    onSave({ name, username, password, email: email || undefined, role, department: dept || (ROLE_ARABIC[role] || role), active: true, permissions: user?.permissions || defaultPermsForRole(role) });
  };

  const autoEmail = !emailManual && emailDomain && username ? `${username}@${emailDomain}` : "";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "تعديل مستخدم" : "إضافة مستخدم جديد"}</DialogTitle>
          <DialogDescription>{isEdit ? "تعديل بيانات المستخدم وصلاحياته" : "إدخال بيانات الموظف الجديد"}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label>الاسم الكامل</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="اسم الموظف" className="text-right" />
          </div>
          <div className="space-y-1">
            <Label>اسم المستخدم</Label>
            <Input value={username} onChange={e => handleUsernameChange(e.target.value)} placeholder="firstname.lastname" dir="ltr" />
          </div>
          <div className="space-y-1">
            <Label>كلمة المرور</Label>
            <Input value={password} onChange={e => setPassword(e.target.value)} placeholder="كلمة المرور" dir="ltr" />
          </div>
          <div className="space-y-1">
            <Label>القسم / الدور</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger dir="rtl"><SelectValue /></SelectTrigger>
              <SelectContent dir="rtl">
                {Object.entries(ROLE_ARABIC).filter(([k]) => k !== "Admin").map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-blue-500" />
              الإيميل
              <span className="text-xs text-slate-400 font-normal">(لتنبيهات التوقيع)</span>
            </Label>
            <div className="relative">
              <Input
                value={email}
                onChange={e => handleEmailChange(e.target.value)}
                placeholder={emailDomain ? `اسم.المستخدم@${emailDomain}` : "name@organization.org"}
                dir="ltr"
                type="email"
              />
              {autoEmail && email === autoEmail && (
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-blue-400 pointer-events-none">⚡ تلقائي</span>
              )}
            </div>
            {!emailManual && emailDomain && username && (
              <p className="text-xs text-blue-500 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                سيُعيَّن تلقائياً: {username}@{emailDomain}
                <button className="text-slate-400 underline mr-1" onClick={() => setEmailManual(true)}>تعديل</button>
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label>الوصف الوظيفي (اختياري)</Label>
            <Input value={dept} onChange={e => setDept(e.target.value)} placeholder={ROLE_ARABIC[role] || role} className="text-right" />
          </div>
          {error && <p className="text-sm text-red-600 text-right">{error}</p>}
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" onClick={onClose}>إلغاء</Button>
            <Button onClick={handleSave} className="bg-slate-900 hover:bg-slate-800">حفظ</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
