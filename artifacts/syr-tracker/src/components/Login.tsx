import { useState } from "react";
import { useAuth } from "@/data/store";
import { ROLE_ARABIC, ROLE_COLORS } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ROLE_HINTS: Record<string, string> = {
  Admin: "صلاحيات كاملة للوصول إلى كافة الأقسام والبيانات",
  Programs: "إدارة طلبات الشراء الخاصة بالبرامج والمواقع",
  Procurement: "متابعة الطلبات، تحديث حالة المشتريات وإدارة الموردين",
  Logistics: "متابعة جداول التسليم وتحديث تواريخ الاستلام الفعلي",
  Finance: "إدارة الملفات المالية، الدفعات ومتابعة الميزانية"
};

export default function Login() {
  const { login } = useAuth();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (name && role) {
      login(name, role);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-900 to-blue-900 p-4">
      <Card className="w-full max-w-md shadow-2xl border-slate-800">
        <CardHeader className="text-center pb-8 pt-10">
          <CardTitle className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">SYR Tracker</CardTitle>
          <CardDescription className="text-lg text-slate-500 mt-2">نظام المشتريات</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-right block w-full text-base">الاسم</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="أدخل اسمك"
                className="text-right h-12 text-lg"
                dir="rtl"
                required
                data-testid="input-name"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="role" className="text-right block w-full text-base">القسم (الصلاحية)</Label>
              <Select value={role} onValueChange={setRole} required>
                <SelectTrigger id="role" className="h-12 text-lg" dir="rtl" data-testid="select-role">
                  <SelectValue placeholder="اختر القسم" />
                </SelectTrigger>
                <SelectContent dir="rtl">
                  {Object.entries(ROLE_ARABIC).map(([key, label]) => (
                    <SelectItem key={key} value={key} data-testid={`role-option-${key}`}>
                      <div className="flex items-center gap-2 justify-end w-full">
                        <span>{label}</span>
                        <div className={`w-3 h-3 rounded-full ${ROLE_COLORS[key]}`} />
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {role && (
              <div className="p-4 bg-slate-50 rounded-md text-sm text-slate-600 text-right leading-relaxed border border-slate-100">
                <span className="font-medium text-slate-800 ml-1">الصلاحيات:</span>
                {ROLE_HINTS[role]}
              </div>
            )}

            <Button type="submit" className="w-full h-12 text-lg font-medium bg-slate-900 hover:bg-slate-800 mt-4" disabled={!name || !role} data-testid="button-login">
              دخول
            </Button>
          </form>

          <div className="mt-10 grid grid-cols-2 gap-4">
            {Object.entries(ROLE_ARABIC).filter(([k]) => k !== 'Admin').map(([key, label]) => (
              <div key={key} className="flex items-center gap-2 justify-end text-sm text-slate-500">
                <span>{label}</span>
                <div className={`w-2.5 h-2.5 rounded-full ${ROLE_COLORS[key]}`} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}