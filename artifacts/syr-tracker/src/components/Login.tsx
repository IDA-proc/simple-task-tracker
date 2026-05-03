import { useState } from "react";
import { useLang, useT } from "@/i18n/LanguageContext";
import { useAuth, useStore } from "@/data/store";
import { ROLE_COLORS, ROLE_ARABIC } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Eye, EyeOff } from "lucide-react";

export default function Login() {
  const t = useT();
  const { isEn } = useLang();
  const { login }  = useAuth();
  const { state }  = useStore();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error,    setError]    = useState("");

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const found = state.users.find(
      u => u.username === username.trim() && u.password === password && u.active
    );
    if (!found) {
      setError(t("اسم المستخدم أو كلمة المرور غير صحيحة", "Incorrect username or password"));
      return;
    }
    login(found);
  };

  void isEn;
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-900 to-blue-900 p-4">
      <div className="w-full max-w-md space-y-4">
        <Card className="shadow-2xl border-slate-200">
          <CardHeader className="text-center pb-6 pt-10">
            <CardTitle className="text-3xl font-bold tracking-tight text-slate-900">SYR Tracker</CardTitle>
            <CardDescription className="text-base text-slate-500 mt-1">
              {t("نظام إدارة المشتريات الإنسانية", "Humanitarian Procurement Management System")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-right block text-base font-medium">{t("اسم المستخدم", "Username")}</Label>
                <Input
                  id="username"
                  value={username}
                  onChange={e => { setUsername(e.target.value); setError(""); }}
                  placeholder={t("أدخل اسم المستخدم", "Enter username")}
                  className="text-right h-12 text-base"
                  dir="ltr"
                  autoComplete="username"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-right block text-base font-medium">{t("كلمة المرور", "Password")}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={e => { setPassword(e.target.value); setError(""); }}
                    placeholder={t("أدخل كلمة المرور", "Enter password")}
                    className="text-right h-12 text-base pl-10"
                    dir="ltr"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(v => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    tabIndex={-1}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                className="w-full h-12 text-base font-semibold bg-slate-900 hover:bg-slate-800 mt-2"
                disabled={!username || !password}
              >
                {t("دخول", "Sign In")}
              </Button>
            </form>

            <div className="mt-8 pt-6 border-t border-slate-100">
              <p className="text-xs text-slate-400 text-center mb-3">حسابات التجربة — كلمة المرور: <span className="font-mono font-bold text-slate-600">syr2026</span></p>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(ROLE_ARABIC).filter(([k]) => k !== 'Admin').map(([key, label]) => (
                  <div key={key} className="flex items-center gap-2 text-xs text-slate-500">
                    <div className={`w-2 h-2 rounded-full ${ROLE_COLORS[key]}`} />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
