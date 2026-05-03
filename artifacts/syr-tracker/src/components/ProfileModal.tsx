import { useState } from "react";
import { useAuth, useStore } from "@/data/store";
import { ROLE_ARABIC, ROLE_COLORS } from "@/data/initialData";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, CheckCircle, AlertCircle, User } from "lucide-react";

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const { user } = useAuth();
  const { state, updateUser } = useStore();

  const [currentPass, setCurrentPass]   = useState("");
  const [newPass, setNewPass]           = useState("");
  const [confirmPass, setConfirmPass]   = useState("");
  const [showCurrent, setShowCurrent]   = useState(false);
  const [showNew, setShowNew]           = useState(false);
  const [error, setError]               = useState("");
  const [success, setSuccess]           = useState(false);

  if (!user) return null;

  const appUser = state.users.find(u => u.id === user.id);

  const handleChangePassword = () => {
    setError("");
    setSuccess(false);

    if (!currentPass || !newPass || !confirmPass) {
      setError("يرجى ملء جميع الحقول"); return;
    }
    if (appUser?.password !== currentPass) {
      setError("كلمة المرور الحالية غير صحيحة"); return;
    }
    if (newPass.length < 6) {
      setError("كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل"); return;
    }
    if (newPass !== confirmPass) {
      setError("كلمة المرور الجديدة وتأكيدها غير متطابقتان"); return;
    }
    if (newPass === currentPass) {
      setError("كلمة المرور الجديدة مطابقة للحالية — اختر كلمة مرور مختلفة"); return;
    }

    updateUser(user.id, { password: newPass });
    setSuccess(true);
    setCurrentPass("");
    setNewPass("");
    setConfirmPass("");
  };

  const roleColor = ROLE_COLORS[user.role] || "bg-slate-500";
  const roleLabel = ROLE_ARABIC[user.role] || user.role;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-slate-500" />
            الملف الشخصي
          </DialogTitle>
          <DialogDescription>عرض معلوماتك وتغيير كلمة المرور</DialogDescription>
        </DialogHeader>

        {/* User info */}
        <div className="flex items-center gap-4 bg-slate-50 rounded-xl p-4 border border-slate-100">
          <div className={`w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-xl shrink-0 ${roleColor}`}>
            {user.name.substring(0, 2)}
          </div>
          <div className="text-right">
            <p className="font-bold text-slate-800 text-lg">{user.name}</p>
            <p className="text-sm text-slate-500">{roleLabel}</p>
            <p className="text-xs text-slate-400 font-mono mt-0.5 dir-ltr text-left">{user.username}</p>
          </div>
        </div>

        {/* Password change form */}
        <div className="space-y-4 mt-1">
          <p className="text-sm font-semibold text-slate-700 border-r-4 border-blue-500 pr-3">تغيير كلمة المرور</p>

          <div className="space-y-1">
            <Label className="text-sm">كلمة المرور الحالية</Label>
            <div className="relative">
              <Input
                type={showCurrent ? "text" : "password"}
                value={currentPass}
                onChange={e => { setCurrentPass(e.target.value); setError(""); setSuccess(false); }}
                placeholder="أدخل كلمة المرور الحالية"
                dir="ltr"
                className="pl-10"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(v => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-sm">كلمة المرور الجديدة</Label>
            <div className="relative">
              <Input
                type={showNew ? "text" : "password"}
                value={newPass}
                onChange={e => { setNewPass(e.target.value); setError(""); setSuccess(false); }}
                placeholder="6 أحرف على الأقل"
                dir="ltr"
                className="pl-10"
              />
              <button
                type="button"
                onClick={() => setShowNew(v => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-sm">تأكيد كلمة المرور الجديدة</Label>
            <Input
              type="password"
              value={confirmPass}
              onChange={e => { setConfirmPass(e.target.value); setError(""); setSuccess(false); }}
              placeholder="أعد إدخال كلمة المرور الجديدة"
              dir="ltr"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              <CheckCircle className="h-4 w-4 shrink-0" />
              <span>تم تغيير كلمة المرور بنجاح — ستُستخدم في تسجيل الدخول القادم</span>
            </div>
          )}

          <div className="flex gap-2 justify-end pt-1">
            <Button variant="outline" onClick={onClose}>إغلاق</Button>
            <Button
              onClick={handleChangePassword}
              disabled={!currentPass || !newPass || !confirmPass}
              className="bg-slate-900 hover:bg-slate-800"
            >
              حفظ كلمة المرور
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
