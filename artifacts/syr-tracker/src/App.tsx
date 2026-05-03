import { useState, useEffect } from "react";
import Login from "@/components/Login";
import Shell from "@/components/Shell";
import { MainContent } from "@/components/MainContent";
import { useAuth, useStore } from "@/data/store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";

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
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center" dir="rtl">
      <div className="text-center space-y-4">
        <div className="inline-block w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin" />
        <p className="text-white/70 text-sm font-medium">جاري تحميل البيانات…</p>
      </div>
    </div>
  );
}

function App() {
  const { user }           = useAuth();
  const { loading, ready } = useStore();
  const [activeTab, setActiveTab] = useState<string>("dashboard");

  useEffect(() => {
    if (user) setActiveTab(DEFAULT_TAB_PER_ROLE[user.role] || "dashboard");
  }, [user?.id]);

  if (loading || !ready) return <LoadingScreen />;

  return (
    <QueryClientProvider client={queryClient}>
      {!user ? (
        <Login />
      ) : (
        <Shell activeTab={activeTab} onTabChange={setActiveTab}>
          <MainContent activeTab={activeTab} />
        </Shell>
      )}
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;
