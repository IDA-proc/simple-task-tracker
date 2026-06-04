import { useState } from "react";
import { useStore, useAuth, loadEmailDomain, saveEmailDomain } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { AppUser, ALL_PAGES, PermLevel, ROLE_ARABIC, ROLE_COLORS, defaultPermsForRole, DONORS } from "@/data/initialData";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Users, Plus, Edit, Shield, Eye, EyeOff, KeyRound, AlertTriangle, Mail, Globe, CheckCircle2, RefreshCw } from "lucide-react";

const ROLE_EN: Record<string, string> = {
  Admin: "Admin", Management: "Management", Programs: "Programs",
  Procurement: "Procurement", Logistics: "Logistics", Finance: "Finance",
};

function PermCell({ value, onChange, noneLabel, viewLabel, editLabel }: {
  value: PermLevel; onChange: (v: PermLevel) => void;
  noneLabel: string; viewLabel: string; editLabel: string;
}) {
  const PERM_OPTIONS: { value: PermLevel; label: string; color: string }[] = [
    { value: "none", label: noneLabel, color: "bg-slate-100 text-slate-500 border-slate-200" },
    { value: "view", label: viewLabel, color: "bg-blue-100 text-blue-700 border-blue-200" },
    { value: "edit", label: editLabel, color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  ];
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
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            {title}
          </DialogTitle>
          <DialogDescription>{message}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 justify-end mt-2">
          <Button variant="outline" onClick={onCancel}></Button>
          <Button onClick={onConfirm} className={confirmClass}>{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function UsersAdmin() {
  const { state, updateUser, addUser } = useStore();
  const { refreshFromStore } = useAuth();
  const t = useT();
  const [editingUser, setEditingUser]   = useState<AppUser | null>(null);
  const [isAdding, setIsAdding]         = useState(false);
  const [showPassFor, setShowPassFor]   = useState<string | null>(null);
  const [filterRole, setFilterRole]     = useState("all");
  const [resetTarget, setResetTarget]   = useState<AppUser | null>(null);
  const [resetNewPass, setResetNewPass] = useState("syr2026");
  const [resetDone, setResetDone]       = useState(false);
  const [confirmToggle, setConfirmToggle] = useState<AppUser | null>(null);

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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="h-6 w-6 text-slate-600" />
            {t("إدارة المستخدمين", "User Management")}
          </h2>
          <p className="text-sm text-slate-500 mt-1">{users.length} {t("مستخدم مسجل — انقر على الصلاحية لتغييرها", "registered users — click a permission to change it")}</p>
        </div>
        <Button onClick={() => setIsAdding(true)} className="bg-slate-900 hover:bg-slate-800 gap-2">
          <Plus className="h-4 w-4" />
          {t("إضافة مستخدم", "Add User")}
        </Button>
      </div>

      {/* Email domain panel */}
      <Card className="border-blue-100 bg-blue-50/50 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-5">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-blue-600" />
            <span className="font-semibold text-slate-800 text-sm">{t("نطاق الإيميل المؤسسي", "Organization Email Domain")}</span>
            {emailDomain && (
              <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-white">
                @{emailDomain}
              </Badge>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("أدخل نطاق المؤسسة مرة واحدة — يُولَّد إيميل كل موظف تلقائياً عند الإضافة", "Enter the organization domain once — each staff email is auto-generated on add")}
          </p>
        </CardHeader>
        <CardContent className="px-5 pb-4">
          <div className="flex items-end gap-2 flex-wrap">
            <div className="flex-1 min-w-48 space-y-1">
              <Label className="text-xs text-slate-600">{t("نطاق المؤسسة", "Organization Domain")}</Label>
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
                ? <><CheckCircle2 className="h-3.5 w-3.5" />{t("تم الحفظ", "Saved")}</>
                : t("حفظ النطاق", "Save Domain")}
            </Button>
            {emailDomain && missingEmailCount > 0 && (
              <Button
                variant="outline"
                onClick={handleBulkApply}
                className="border-blue-300 text-blue-700 hover:bg-blue-50 gap-1.5 text-sm"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {bulkApplied > 0
                  ? `✓ ${t("طُبِّق على", "Applied to")} ${bulkApplied} ${t("موظف", "staff")}`
                  : `${t("تطبيق على", "Apply to")} ${missingEmailCount} ${t("موظف بدون إيميل", "staff without email")}`}
              </Button>
            )}
            {emailDomain && missingEmailCount === 0 && (
              <span className="text-xs text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />{t("جميع الموظفين لديهم إيميل", "All staff have email")}
              </span>
            )}
          </div>
          {emailDomain && (
            <p className="text-xs text-slate-400 mt-2">
              {t("مثال: الموظف", "Example: staff")} <span className="font-mono text-slate-600">ahmad.hassan</span> {t("سيحصل على إيميل", "will get email")} <span className="font-mono text-blue-600">ahmad.hassan@{emailDomain}</span>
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
            {r === "all" ? t("الكل", "All") : (document.documentElement.lang === "en" ? (ROLE_EN[r] || r) : ROLE_ARABIC[r])}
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
                      <Badge variant="outline" className="text-xs">
                        {document.documentElement.lang === "en" ? (ROLE_EN[user.role] || user.role) : (ROLE_ARABIC[user.role] || user.role)}
                      </Badge>
                      {!user.active && <Badge variant="secondary" className="text-xs">{t("معطل", "Disabled")}</Badge>}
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
                        <span className="text-xs text-blue-500 flex items-center gap-1" title={t("إيميل التنبيهات", "Notification email")}>
                          <Mail className="h-3 w-3" />{user.email}
                        </span>
                      ) : (
                        <span className="text-xs text-amber-500 flex items-center gap-1" title={t("لا يوجد إيميل — لن يتلقى تنبيهات التوقيع", "No email — won't receive signature alerts")}>
                          <Mail className="h-3 w-3" />{t("لا يوجد إيميل", "No email")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setConfirmToggle(user)}
                    className={`text-xs px-3 py-1 rounded border transition-all ${user.active ? "border-red-200 text-red-600 hover:bg-red-50" : "border-emerald-200 text-emerald-600 hover:bg-emerald-50"}`}
                  >
                    {user.active ? t("تعطيل", "Disable") : t("تفعيل", "Enable")}
                  </button>
                  <Button
                    variant="ghost" size="icon"
                    onClick={() => { setResetTarget(user); setResetNewPass("syr2026"); setResetDone(false); }}
                    title={t("إعادة تعيين كلمة المرور", "Reset Password")}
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
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">{t("الصلاحيات", "Permissions")}</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-4 gap-y-2">
                  {ALL_PAGES.map(page => {
                    const perm = user.permissions[page.key] || "none";
                    return (
                      <div key={page.key} className="flex flex-col items-end gap-1">
                        <span className="text-xs text-slate-500 font-medium">{page.label}</span>
                        {user.role === "Admin" ? (
                          <span className="text-xs px-2 py-0.5 rounded border bg-slate-800 text-white border-slate-700">{t("كامل", "Full")}</span>
                        ) : (
                          <PermCell
                            value={perm as PermLevel}
                            onChange={val => handlePermChange(user.id, page.key, val)}
                            noneLabel={t("محجوب", "None")}
                            viewLabel={t("عرض", "View")}
                            editLabel={t("تعديل", "Edit")}
                          />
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
        title={confirmToggle?.active ? t("تعطيل الحساب", "Disable Account") : t("تفعيل الحساب", "Enable Account")}
        message={confirmToggle?.active
          ? t(`هل أنت متأكد من تعطيل حساب "${confirmToggle?.name}"؟ لن يتمكن من الدخول للنظام.`, `Are you sure you want to disable "${confirmToggle?.name}"'s account? They won't be able to log in.`)
          : t(`هل تريد تفعيل حساب "${confirmToggle?.name}" مجدداً؟`, `Do you want to re-enable "${confirmToggle?.name}"'s account?`)}
        confirmLabel={confirmToggle?.active ? t("تعطيل", "Disable") : t("تفعيل", "Enable")}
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
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-amber-500" />
                {t("إعادة تعيين كلمة المرور", "Reset Password")}
              </DialogTitle>
              <DialogDescription>
                {t("تعيين كلمة مرور جديدة للمستخدم", "Set a new password for user")} <strong>{resetTarget.name}</strong>
              </DialogDescription>
            </DialogHeader>
            {!resetDone ? (
              <div className="space-y-4 mt-1">
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                  {t(`سيتم تغيير كلمة مرور`, "Password will be changed for")} <strong>{resetTarget.name}</strong> ({resetTarget.username}) — {t("أخبر الموظف بالكلمة الجديدة بعد الحفظ", "inform the staff member of the new password after saving")}
                </div>
                <div className="space-y-1">
                  <Label>{t("كلمة المرور الجديدة", "New Password")}</Label>
                  <Input value={resetNewPass} onChange={e => setResetNewPass(e.target.value)} dir="ltr" placeholder={t("كلمة المرور الجديدة", "New password")} />
                  <p className="text-xs text-slate-400">{t("الافتراضي: syr2026", "Default: syr2026")}</p>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={() => setResetTarget(null)}>{t("إلغاء", "Cancel")}</Button>
                  <Button
                    disabled={!resetNewPass || resetNewPass.length < 4}
                    onClick={() => { updateUser(resetTarget.id, { password: resetNewPass }); setResetDone(true); }}
                    className="bg-amber-600 hover:bg-amber-700"
                  >
                    {t("تعيين كلمة المرور", "Set Password")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 mt-1">
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-center space-y-2">
                  <p className="text-2xl">✅</p>
                  <p className="text-sm font-semibold text-emerald-800">{t("تم تعيين كلمة المرور بنجاح", "Password set successfully")}</p>
                  <p className="text-xs text-emerald-700">
                    {t("كلمة المرور الجديدة لـ", "New password for")} <strong>{resetTarget.username}</strong> {t("هي:", "is:")}{" "}
                    <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-300">{resetNewPass}</span>
                  </p>
                  <p className="text-xs text-slate-500">{t("أخبر الموظف بهذه الكلمة ليدخل ويغيرها من ملفه الشخصي", "Tell the staff member this password so they can log in and change it from their profile")}</p>
                </div>
                <div className="flex justify-end">
                  <Button onClick={() => { setResetTarget(null); setResetDone(false); }}>{t("إغلاق", "Close")}</Button>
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
  const t = useT();
  const isEdit = !!user;
  const [name, setName]         = useState(user?.name || "");
  const [username, setUsername] = useState(user?.username || "");
  const [password, setPassword] = useState(user?.password || "syr2026");
  const [email, setEmail]       = useState(user?.email || "");
  const [emailManual, setEmailManual] = useState(!!user?.email);
  const [role, setRole]         = useState(user?.role || "Programs");
  const [dept, setDept]         = useState(user?.department || "");
  const [error, setError]       = useState("");
  // Granular permissions (#23)
  const [allowedDonors, setAllowedDonors] = useState<string[]>(user?.allowedDonors || []);
  const [allowedAreas, setAllowedAreas]   = useState<string[]>(user?.allowedAreas || []);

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

  const ROLE_EN_LOCAL: Record<string, string> = {
    Admin: "Admin", Management: "Management", Programs: "Programs",
    Procurement: "Procurement", Logistics: "Logistics", Finance: "Finance",
  };

  const handleSave = () => {
    if (!name || !username || !password || !role) { setError(t("يرجى ملء جميع الحقول", "Please fill in all fields")); return; }
    const dup = existingUsers.find(u => u.username === username && u.id !== user?.id);
    if (dup) { setError(t("اسم المستخدم مستخدم من قبل", "Username already taken")); return; }
    if (email && !email.includes("@")) { setError(t("صيغة الإيميل غير صحيحة", "Invalid email format")); return; }
    onSave({ name, username, password, email: email || undefined, role, department: dept || (ROLE_ARABIC[role] || role), active: true, permissions: user?.permissions || defaultPermsForRole(role), allowedDonors: allowedDonors.length ? allowedDonors : undefined, allowedAreas: allowedAreas.length ? allowedAreas : undefined });
  };

  const autoEmail = !emailManual && emailDomain && username ? `${username}@${emailDomain}` : "";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("تعديل مستخدم", "Edit User") : t("إضافة مستخدم جديد", "Add New User")}</DialogTitle>
          <DialogDescription>{isEdit ? t("تعديل بيانات المستخدم وصلاحياته", "Edit user data and permissions") : t("إدخال بيانات الموظف الجديد", "Enter new staff member's data")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label>{t("الاسم الكامل", "Full Name")}</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder={t("اسم الموظف", "Staff name")} />
          </div>
          <div className="space-y-1">
            <Label>{t("اسم المستخدم", "Username")}</Label>
            <Input value={username} onChange={e => handleUsernameChange(e.target.value)} placeholder="firstname.lastname" dir="ltr" />
          </div>
          <div className="space-y-1">
            <Label>{t("كلمة المرور", "Password")}</Label>
            <Input value={password} onChange={e => setPassword(e.target.value)} placeholder={t("كلمة المرور", "Password")} dir="ltr" />
          </div>
          <div className="space-y-1">
            <Label>{t("القسم / الدور", "Department / Role")}</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(ROLE_ARABIC).filter(([k]) => k !== "Admin").map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {document.documentElement.lang === "en" ? (ROLE_EN_LOCAL[k] || k) : v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-blue-500" />
              {t("الإيميل", "Email")}
              <span className="text-xs text-slate-400 font-normal">({t("لتنبيهات التوقيع", "for signature alerts")})</span>
            </Label>
            <div className="relative">
              <Input
                value={email}
                onChange={e => handleEmailChange(e.target.value)}
                placeholder={emailDomain ? `${t("اسم.المستخدم", "username")}@${emailDomain}` : "name@organization.org"}
                dir="ltr"
                type="email"
              />
              {autoEmail && email === autoEmail && (
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-blue-400 pointer-events-none">⚡ {t("تلقائي", "auto")}</span>
              )}
            </div>
            {!emailManual && emailDomain && username && (
              <p className="text-xs text-blue-500 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                {t("سيُعيَّن تلقائياً:", "Will be auto-set:")} {username}@{emailDomain}
                <button className="text-slate-400 underline mr-1" onClick={() => setEmailManual(true)}>{t("تعديل", "Edit")}</button>
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label>{t("الوصف الوظيفي (اختياري)", "Job Title (optional)")}</Label>
            <Input value={dept} onChange={e => setDept(e.target.value)} placeholder={ROLE_ARABIC[role] || role} />
          </div>

          {/* Granular permissions (#23) — only show for non-Admin roles */}
          {role !== "Admin" && (
            <div className="space-y-3 border border-slate-200 rounded-lg p-3 bg-slate-50">
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">{t("تقييد الصلاحيات (اختياري)", "Access Restrictions (optional)")}</p>
              <p className="text-xs text-slate-400">{t("اتركها فارغة للوصول لجميع البيانات", "Leave empty to allow access to all data")}</p>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-600">{t("المانحون المسموح بهم", "Allowed Donors")}</Label>
                <div className="flex flex-wrap gap-1">
                  {DONORS.map(d => (
                    <button
                      key={d.name}
                      type="button"
                      onClick={() => setAllowedDonors(prev => prev.includes(d.name) ? prev.filter(x => x !== d.name) : [...prev, d.name])}
                      className={`text-xs px-2 py-1 rounded-full border transition-colors ${allowedDonors.includes(d.name) ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-300 hover:border-blue-300"}`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
                {allowedDonors.length > 0 && (
                  <button type="button" onClick={() => setAllowedDonors([])} className="text-xs text-slate-400 hover:text-red-500 underline">
                    {t("إزالة التقييد", "Remove restriction")}
                  </button>
                )}
              </div>
            </div>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" onClick={onClose}>{t("إلغاء", "Cancel")}</Button>
            <Button onClick={handleSave} className="bg-slate-900 hover:bg-slate-800">{t("حفظ", "Save")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
