import { ReactNode, useState } from "react";
import { useAuth } from "@/data/store";
import { isCashBlocked, ROLE_ARABIC, ROLE_COLORS, defaultPermsForRole } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { LogOut, ClipboardList, AlertTriangle } from "lucide-react";
import { useStore } from "@/data/store";
import { ProfileModal } from "@/components/ProfileModal";

interface ShellProps {
  children: ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

// Tab definitions per role — each role gets Dashboard + their specific tabs
const SUMMARY_TAB = { key: "summary", label: "ملخص شامل", page: "summary" };

const ISSUANCE_TAB = { key: "issuance", label: "اصدار طلب شراء", page: "issuance" };

const ROLE_TABS: Record<string, { key: string; label: string; page: string }[]> = {
  Admin: [
    { key: "dashboard",   label: "لوحة التحكم",     page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",    label: "البرامج",           page: "requests" },
    { key: "procurement", label: "المشتريات",         page: "procurement" },
    { key: "logistics",   label: "اللوجستيك",         page: "logistics" },
    { key: "finance",     label: "المالية",            page: "finance" },
    { key: "budget",      label: "الميزانية",          page: "budget" },
    { key: "suppliers",   label: "الموردون",           page: "suppliers" },
    { key: "locations",   label: "المواقع",            page: "locations" },
    { key: "changelog",   label: "سجل التغييرات",     page: "changelog" },
    { key: "users",       label: "المستخدمون",         page: "users" },
    { key: "settings",    label: "الإعدادات",          page: "settings" },
  ],
  Management: [
    { key: "dashboard",  label: "لوحة التحكم",   page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",   label: "البرامج",        page: "requests" },
    { key: "budget",     label: "الميزانية",        page: "budget" },
    { key: "procurement",label: "المشتريات",        page: "procurement" },
    { key: "logistics",  label: "اللوجستيك",        page: "logistics" },
    { key: "finance",    label: "المالية",           page: "finance" },
    { key: "changelog",  label: "سجل التغييرات",   page: "changelog" },
  ],
  Programs: [
    { key: "dashboard",  label: "لوحة التحكم",   page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",   label: "سجل الطلبات المرفوعة", page: "requests" },
    { key: "budget",     label: "الميزانية",        page: "budget" },
    { key: "locations",  label: "المواقع",          page: "locations" },
  ],
  Procurement: [
    { key: "dashboard",  label: "لوحة التحكم",   page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",   label: "الطلبات الواردة", page: "requests" },
    { key: "procurement",label: "المشتريات",        page: "procurement" },
    { key: "suppliers",  label: "الموردون",         page: "suppliers" },
  ],
  Logistics: [
    { key: "dashboard",  label: "لوحة التحكم",   page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",   label: "جدول التسليم",   page: "requests" },
    { key: "logistics",  label: "اللوجستيك",        page: "logistics" },
  ],
  Finance: [
    { key: "dashboard",  label: "لوحة التحكم",   page: "dashboard" },
    SUMMARY_TAB,
    ISSUANCE_TAB,
    { key: "requests",   label: "الملفات المالية", page: "requests" },
    { key: "finance",    label: "المالية",           page: "finance" },
    { key: "budget",     label: "الميزانية",        page: "budget" },
  ],
};

export default function Shell({ children, activeTab, onTabChange }: ShellProps) {
  const { user, logout } = useAuth();
  const { state } = useStore();
  const [profileOpen, setProfileOpen] = useState(false);

  if (!user) return null;

  // Cash-blocked alert count (for Admin/Management badge)
  const cashBlockedCount = state.prs.filter(p =>
    isCashBlocked(p)
  ).length;

  // Pending-signature count for the current user
  const pendingMySignatures = state.prs.filter(p =>
    p.issuanceStatus === 'pending_signatures' &&
    (p.signatures ?? []).some(s => s.userId === user.id && !s.signedAt)
  ).length;

  // Total draft PRs created by me (Programs/Admin)
  const myDraftCount = (user.role === 'Programs' || user.role === 'Admin')
    ? state.prs.filter(p => p.issuanceStatus === 'draft' && p.createdBy === user.id).length
    : 0;

  const issuanceBadge = pendingMySignatures + myDraftCount;

  const rawTabs = ROLE_TABS[user.role] || ROLE_TABS["Programs"];

  // Filter by permissions.
  // If a key is missing from the user's stored permissions, fall back to the
  // role's default — so newly added pages are visible without manual DB updates.
  const tabs = rawTabs.filter(tab => {
    if (user.role === "Admin") return true;
    const stored = user.permissions[tab.page];
    const perm   = stored !== undefined
      ? stored
      : (defaultPermsForRole(user.role)[tab.page] ?? "none");
    return perm !== "none";
  });

  const roleColor = ROLE_COLORS[user.role] || "bg-slate-600";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col w-full" dir="rtl">
      <header className="bg-slate-900 text-white sticky top-0 z-50 shadow-md">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          {/* Right: logo */}
          <div className="flex items-center gap-3">
            <div className="bg-slate-800 p-2 rounded-md">
              <ClipboardList className="h-6 w-6 text-blue-400" />
            </div>
            <h1 className="font-bold text-xl tracking-tight hidden sm:block">SYR Tracker</h1>
          </div>

          {/* Left: user + logout */}
          <div className="flex items-center gap-3">
            {/* Cash alert badge for Admin/Management */}
            {(user.role === "Admin" || user.role === "Management") && cashBlockedCount > 0 && (
              <div className="flex items-center gap-1.5 bg-red-600/20 border border-red-500/30 rounded-full px-3 py-1">
                <AlertTriangle className="h-3.5 w-3.5 text-red-400 animate-pulse" />
                <span className="text-xs text-red-300 font-medium">{cashBlockedCount} محتاج كاش</span>
              </div>
            )}
            {/* Pending signature alert */}
            {pendingMySignatures > 0 && (
              <div className="flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/30 rounded-full px-3 py-1 cursor-pointer"
                onClick={() => onTabChange("issuance")}
                title="انقر للانتقال إلى الطلبات المعلقة"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-xs text-amber-300 font-medium">
                  {pendingMySignatures === 1 ? "طلب يحتاج توقيعك" : `${pendingMySignatures} طلبات تحتاج توقيعك`}
                </span>
              </div>
            )}
            <button
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-3 text-right hover:bg-slate-800 rounded-lg px-2 py-1 transition-colors"
              title="الملف الشخصي وتغيير كلمة المرور"
            >
              <div className="flex flex-col items-end">
                <span className="font-semibold text-sm leading-none">{user.name}</span>
                <span className="text-xs text-slate-400 mt-1">{ROLE_ARABIC[user.role] || user.role}</span>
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
              title="تسجيل الخروج"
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
                {tab.label}
                {/* Cash alert dot on dashboard tab */}
                {tab.key === "dashboard" && cashBlockedCount > 0 && (user.role === "Admin" || user.role === "Management") && (
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
                {/* Issuance badge — pending signatures */}
                {tab.key === "issuance" && pendingMySignatures > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold leading-none animate-pulse">
                    {pendingMySignatures}
                  </span>
                )}
                {/* Issuance badge — my drafts (softer) */}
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
