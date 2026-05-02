import { useState } from "react";
import Login from "@/components/Login";
import Shell from "@/components/Shell";
import { MainContent } from "@/components/MainContent";
import { useAuth } from "@/data/store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";

const queryClient = new QueryClient();

function App() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<string>("Dashboard");

  // Reset tab on role change to ensure valid tab
  if (user && activeTab === "Dashboard" && user.role !== "Admin") {
    const defaultTabs: Record<string, string> = {
      Programs: "طلباتي",
      Procurement: "الطلبات الواردة",
      Logistics: "جدول التسليم",
      Finance: "الملفات المالية"
    };
    setActiveTab(defaultTabs[user.role] || "طلباتي");
  }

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
