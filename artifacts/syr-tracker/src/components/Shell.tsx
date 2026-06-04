import { ReactNode, useState, useEffect } from "react";
import { useAuth } from "@/data/store";
import { isCashBlocked, ROLE_ARABIC, ROLE_COLORS, defaultPermsForRole } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { LogOut, ClipboardList, AlertTriangle, Moon, Sun, Truck } from "lucide-react";
import { useStore } from "@/data/store";
import { ProfileModal } from "@/components/ProfileModal";
import { useLang, useT } from "@/i18n/LanguageContext";
import { NotificationCenter } from "@/components/NotificationCenter";
import { GlobalSearch } from "@/components/GlobalSearch";

interface ShellProps {
  children: ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const SUMMARY_TAB    = { key: "summary",   label: "ملخص شامل",         labelEn: "Summary",           page: "summary" };
const ISSUANCE_TAB   = { key: "issuance",  label: "اصدار طلب شراء",    labelEn: "New PR",            page: "issuance" };
const ANALYTICS_TAB  = { key: "analytics", label: "التحليلات",          labelEn: "Analytics",         page: "analytics" };
const DELIVERY_TAB   = { key: "delivery",  label: "متتبع التسليمات",    labelEn: "Delivery Tracker",  page: "delivery" };

const ROLE_TABS: Record<string, { key: string; label: string; labelEn: string; page: string }[]> = {
  Admin: [
    { key: "dashboard",   label: "لوحة التحكم",       labelEn: "Dashboard",      page: "dashboard" },
    SUMMARY_TAB,
    ANALYTICS_TAB,
    ISSUANCE_TAB,
    { key: "requests",    label: "البرامج",             labelEn: "Programs",       page: "requests" },
    { key: "procurement", label: "المشتريات",           labelEn: "Procurement",    page: "procurement" },
    { key: "logistics",   label: "اللوجستيك",           labelEn: "Logistics",      page: "logistics" },
    DELIVERY_TAB,
    { key: "finance",     label: "المالية",              labelEn: "Finance",        page: "finance" },
    { key: "budget",      label: "الميزانية",            labelEn: "Budget",         page: "budget" },
    { key: "suppliers",   label: "الموردون",             labelEn: "Suppliers",      page: "suppliers" },
    { key: "locations",   label: "المواقع",              labelEn: "Locations",      page: "locations" },
    { key: "changelog",   label: "سجل التغييرات",       labelEn: "Changelog",      page: "changelog" },
    { key: "users",       label: "المستخدمون",           labelEn: "Users",          page: "users" },
    { key: "settings",    label: "الإعدادات",            labelEn: "Settings",       page: "settings" },
  ],
  Management: [
    { key: "dashboard",   label: "لوحة التحكم",         labelEn: "Dashboard",      page: "dashboard" },
    SUMMARY_TAB,
    ANALYTICS_TAB,
    ISSUANCE_TAB,
    { key: "requests",    label: "البرامج",               labelEn: "Programs",       page: "requests" },
    { key: "budget",      label: "الميزانية",              labelEn: "Budget",         page: "budget" },
    { key: "procurement", label: "المشتريات",              labelEn: "Procurement",    page: "procurement" },
    { key: "logistics",   label: "اللوجستيك",              labelEn: "Logistics",      page: "logistics" },
    { key: "finance",     label: "المالية",                 labelEn: "Finance",        page: "finance" },
    { key: "changelog",   label: "سجل التغييرات",          labelEn: "Changelog",      page: "changelog" },
  ],
  Programs: [
    { key: "dashboard",  label: "لوحة التحكم",             labelEn: "Dashboard",         page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",   label: "سجل الطلبات المرفوعة",    labelEn: "Submitted Requests", page: "requests" },
    { key: "budget",     label: "الميزانية",                labelEn: "Budget",             page: "budget" },
    { key: "locations",  label: "المواقع",                  labelEn: "Locations",          page: "locations" },
  ],
  Procurement: [
    { key: "dashboard",   label: "لوحة التحكم",            labelEn: "Dashboard",         page: "dashboard" },
    SUMMARY_TAB,
    ANALYTICS_TAB,
    ISSUANCE_TAB,
    { key: "requests",    label: "الطلبات الواردة",         labelEn: "Incoming Requests", page: "requests" },
    { key: "procurement", label: "المشتريات",               labelEn: "Procurement",       page: "procurement" },
    { key: "suppliers",   label: "الموردون",                labelEn: "Suppliers",         page: "suppliers" },
  ],
  Logistics: [
    { key: "dashboard",  label: "لوحة التحكم",             labelEn: "Dashboard",          page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",   label: "جدول التسليم",             labelEn: "Delivery Schedule",  page: "requests" },
    { key: "logistics",  label: "اللوجستيك",                labelEn: "Logistics",          page: "logistics" },
    DELIVERY_TAB,
  ],
  Finance: [
    { key: "dashboard",  label: "لوحة التحكم",             labelEn: "Dashboard",         page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",   label: "الملفات المالية",          labelEn: "Financial Files",   page: "requests" },
    { key: "finance",    label: "المالية",                  labelEn: "Finance",            page: "finance" },
    { key: "budget",     label: "الميزانية",                labelEn: "Budget",             page: "budget" },
  ],
};

export default function Shell({ children, activeTab, onTabChange }: ShellProps) {
  const { user, logout } = useAuth();
  const { state } = useStore();
  const [profileOpen, setProfileOpen] = useState(false);
  const { isAr, isEn, toggle } = useLang();
  const t = useT();

  // Dark mode toggle (#14)
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("syr_theme") === "dark"; } catch { return false; }
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try { localStorage.setItem("syr_theme", dark ? "dark" : "light"); } catch {}
  }, [dark]);

  if (!user) return null;

  const cashBlockedCount = state.prs.filter(p => isCashBlocked(p)).length;

  const pendingMySignatures = state.prs.filter(p =>
    p.issuanceStatus === 'pending_signatures' &&
    (p.signatures ?? []).some(s => s.userId === user.id && !s.signedAt)
  ).length;

  const myDraftCount = (user.role === 'Programs' || user.role === 'Admin')
    ? state.prs.filter(p => p.issuanceStatus === 'draft' && p.createdBy === user.id).length
    : 0;

  const rawTabs = ROLE_TABS[user.role] || ROLE_TABS["Programs"];

  const tabs = rawTabs.filter(tab => {
    if (user.role === "Admin") return true;
    if (tab.page === "analytics") return user.role === "Management" || user.role === "Procurement";
    const stored = user.permissions[tab.page];
    const perm   = stored !== undefined
      ? stored
      : (defaultPermsForRole(user.role)[tab.page] ?? "none");
    return perm !== "none";
  });

  const roleColor = ROLE_COLORS[user.role] || "bg-slate-600";
  const roleLabel = isEn ? user.role : (ROLE_ARABIC[user.role] || user.role);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col w-full" dir={isAr ? "rtl" : "ltr"}>
      <header className="bg-slate-900 text-white sticky top-0 z-50 shadow-md">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-slate-800 p-2 rounded-md">
              <ClipboardList className="h-6 w-6 text-blue-400" />
            </div>
            <h1 className="font-bold text-xl tracking-tight hidden sm:block">SYR Tracker</h1>
          </div>

          {/* Global search */}
          <div className="flex-1 flex justify-center max-w-xs hidden md:flex">
            <GlobalSearch onNavigate={onTabChange} />
          </div>

          {/* Right side controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Language toggle */}
            <button
              onClick={toggle}
              className="flex items-center bg-slate-800 border border-slate-600 rounded-full p-1 gap-0.5 hover:bg-slate-700 transition-colors"
              title={isAr ? "Switch to English" : "التبديل إلى العربية"}
            >
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full transition-all ${isAr ? "bg-blue-500 text-white shadow" : "text-slate-400"}`}>
                ع
              </span>
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full transition-all ${isEn ? "bg-blue-500 text-white shadow" : "text-slate-400"}`}>
                EN
              </span>
            </button>

            {/* Dark mode toggle (#14) */}
            <button
              onClick={() => setDark(d => !d)}
              className="p-2 rounded-full bg-slate-800 border border-slate-600 hover:bg-slate-700 transition-colors"
              title={t(dark ? "الوضع النهاري" : "الوضع الليلي", dark ? "Light mode" : "Dark mode")}
            >
              {dark
                ? <Sun  className="h-4 w-4 text-amber-400" />
                : <Moon className="h-4 w-4 text-slate-300" />
              }
            </button>

            {/* Notification center */}
            <NotificationCenter onNavigate={onTabChange} />

            {/* Cash alert badge */}
            {(user.role === "Admin" || user.role === "Management") && cashBlockedCount > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 bg-red-600/20 border border-red-500/30 rounded-full px-3 py-1">
                <AlertTriangle className="h-3.5 w-3.5 text-red-400 animate-pulse" />
                <span className="text-xs text-red-300 font-medium">
                  {cashBlockedCount} {t("محتاج كاش", "need cash")}
                </span>
              </div>
            )}

            {/* Pending signature alert */}
            {pendingMySignatures > 0 && (
              <div
                className="hidden sm:flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/30 rounded-full px-3 py-1 cursor-pointer"
                onClick={() => onTabChange("issuance")}
                title={t("انقر للانتقال إلى الطلبات المعلقة", "Click to view pending requests")}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-xs text-amber-300 font-medium">
                  {pendingMySignatures === 1
                    ? t("طلب يحتاج توقيعك", "1 needs your signature")
                    : t(`${pendingMySignatures} طلبات تحتاج توقيعك`, `${pendingMySignatures} need your signature`)}
                </span>
              </div>
            )}

            {/* User profile */}
            <button
              onClick={() => setProfileOpen(true)}
              className={`flex items-center gap-3 hover:bg-slate-800 rounded-lg px-2 py-1 transition-colors ${isEn ? "text-left flex-row-reverse" : "text-right"}`}
              title={t("الملف الشخصي وتغيير كلمة المرور", "Profile & change password")}
            >
              <div className={`hidden sm:flex flex-col ${isEn ? "items-start" : "items-end"}`}>
                <span className="font-semibold text-sm leading-none">{user.name}</span>
                <span className="text-xs text-slate-400 mt-1">{roleLabel}</span>
              </div>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${roleColor} shadow-inner text-sm shrink-0`}>
                {user.name.substring(0, 2)}
              </div>
            </button>

            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              className="text-slate-300 hover:text-white hover:bg-slate-800"
              title={t("تسجيل الخروج", "Sign out")}
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Tab bar */}
        <div className="bg-white border-b border-slate-200 shadow-sm overflow-x-auto overflow-y-hidden">
          <div className="container mx-auto px-4 flex gap-1 items-end pt-2 min-w-max">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => onTabChange(tab.key)}
                className={`px-5 py-3 text-sm font-medium transition-all relative whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === tab.key
                    ? "text-blue-700 bg-blue-50/50 rounded-t-lg"
                    : "text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-t-lg"
                }`}
              >
                {isEn ? tab.labelEn : tab.label}

                {tab.key === "dashboard" && cashBlockedCount > 0 && (user.role === "Admin" || user.role === "Management") && (
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
                {tab.key === "issuance" && pendingMySignatures > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold leading-none animate-pulse">
                    {pendingMySignatures}
                  </span>
                )}
                {tab.key === "issuance" && pendingMySignatures === 0 && myDraftCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-slate-400 text-white text-[10px] font-bold leading-none">
                    {myDraftCount}
                  </span>
                )}
                {activeTab === tab.key && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700 rounded-t-md" />
                )}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-8">
        {children}
      </main>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
