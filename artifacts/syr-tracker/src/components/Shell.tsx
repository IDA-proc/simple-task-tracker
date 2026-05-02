import { ReactNode } from "react";
import { useAuth } from "@/data/store";
import { ROLE_ARABIC, ROLE_COLORS } from "@/data/initialData";
import { Button } from "@/components/ui/button";
import { LogOut, ClipboardList } from "lucide-react";

interface ShellProps {
  children: ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function Shell({ children, activeTab, onTabChange }: ShellProps) {
  const { user, logout } = useAuth();
  
  if (!user) return null;

  const tabsByRole: Record<string, string[]> = {
    Admin: ["Dashboard", "البرامج", "المشتريات", "اللوجستيك", "المالية", "الميزانية", "سجل التغييرات"],
    Programs: ["طلباتي", "المواقع"],
    Procurement: ["الطلبات الواردة", "الموردون"],
    Logistics: ["جدول التسليم"],
    Finance: ["الملفات المالية", "الميزانية"]
  };

  const tabs = tabsByRole[user.role] || [];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col w-full">
      <header className="bg-slate-900 text-white sticky top-0 z-50 shadow-md">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={logout} className="text-slate-300 hover:text-white hover:bg-slate-800" data-testid="button-logout">
              <LogOut className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-3 text-right">
              <div className="flex flex-col">
                <span className="font-semibold text-sm leading-none">{user.name}</span>
                <span className="text-xs text-slate-400 mt-1">{ROLE_ARABIC[user.role]}</span>
              </div>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${ROLE_COLORS[user.role]} shadow-inner text-sm`}>
                {user.name.substring(0, 2).toUpperCase()}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <h1 className="font-bold text-xl tracking-tight hidden sm:block">SYR Tracker</h1>
            <div className="bg-slate-800 p-2 rounded-md">
              <ClipboardList className="h-6 w-6 text-blue-400" />
            </div>
          </div>
        </div>
        
        <div className="bg-white border-b border-slate-200 shadow-sm overflow-x-auto overflow-y-hidden">
          <div className="container mx-auto px-4 flex gap-1 items-end pt-2 min-w-max">
            {tabs.map(tab => (
              <button
                key={tab}
                onClick={() => onTabChange(tab)}
                className={`px-6 py-3 text-sm font-medium transition-all relative whitespace-nowrap ${
                  activeTab === tab 
                    ? "text-blue-700 bg-blue-50/50 rounded-t-lg" 
                    : "text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-t-lg"
                }`}
                data-testid={`tab-${tab}`}
              >
                {tab}
                {activeTab === tab && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700 rounded-t-md"></span>
                )}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}