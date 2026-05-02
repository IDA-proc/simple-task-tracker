import { useState, useEffect } from "react";
import Login from "@/components/Login";
import Shell from "@/components/Shell";
import { MainContent } from "@/components/MainContent";
import { useAuth } from "@/data/store";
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

function App() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<string>("dashboard");

  // When user changes (login/logout), reset to default tab for their role
  useEffect(() => {
    if (user) {
      setActiveTab(DEFAULT_TAB_PER_ROLE[user.role] || "dashboard");
    }
  }, [user?.id]);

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
