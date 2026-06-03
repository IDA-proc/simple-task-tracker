import { useState, useEffect } from "react";
import Login from "@/components/Login";
import Shell from "@/components/Shell";
import { MainContent } from "@/components/MainContent";
import { useAuth, useStore } from "@/data/store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { LanguageProvider, useLang } from "@/i18n/LanguageContext";

const queryClient = new QueryClient();

const DEFAULT_TAB_PER_ROLE: Record<string, string> = {
  Admin:       "dashboard",
  Management:  "dashboard",
  Programs:    "dashboard",
  Procurement: "dashboard",
  Logistics:   "dashboard",
  Finance:     "dashboard",
};

function LoadingScreen() {
  const { isAr } = useLang();
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="inline-block w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin" />
        <p className="text-white/70 text-sm font-medium">
          {isAr ? "جاري تحميل البيانات…" : "Loading data…"}
        </p>
      </div>
    </div>
  );
}

function AppInner() {
  const { user }           = useAuth();
  const { loading, ready } = useStore();
  const [activeTab, setActiveTab] = useState<string>("dashboard");

  useEffect(() => {
    if (user) setActiveTab(DEFAULT_TAB_PER_ROLE[user.role] || "dashboard");
  }, [user?.id]);

  if (loading || !ready) return <LoadingScreen />;

  return (
    <>
      {!user ? (
        <Login />
      ) : (
        <Shell activeTab={activeTab} onTabChange={setActiveTab}>
          <MainContent activeTab={activeTab} onTabChange={setActiveTab} />
        </Shell>
      )}
      <Toaster position="bottom-center" richColors closeButton dir={document.documentElement.dir as "rtl" | "ltr"} />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AppInner />
      </LanguageProvider>
    </QueryClientProvider>
  );
}
