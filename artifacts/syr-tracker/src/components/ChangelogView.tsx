import { useStore } from "@/data/store";
import { useLang, useT } from "@/i18n/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_ARABIC } from "@/data/initialData";
import { History } from "lucide-react";

const ROLE_EN: Record<string, string> = {
  Admin: "Admin", Management: "Management", Programs: "Programs",
  Procurement: "Procurement", Logistics: "Logistics", Finance: "Finance",
};

function relativeTime(iso: string, isEn: boolean): string {
  if (!iso || iso === "الآن") return isEn ? "just now" : "الآن";
  const diff = Date.now() - new Date(iso).getTime();
  if (isNaN(diff) || diff < 0) return isEn ? "just now" : "الآن";
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return isEn ? "just now" : "الآن";
  if (mins < 60)  return isEn ? `${mins}m ago` : `منذ ${mins} دقيقة`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return isEn ? `${hrs}h ago` : `منذ ${hrs} ساعة`;
  const days = Math.floor(hrs / 24);
  if (days < 7)   return isEn ? `${days}d ago` : `منذ ${days} يوم`;
  return new Date(iso).toLocaleDateString(isEn ? "en-US" : "ar-SY", { day: "numeric", month: "short" });
}

function absoluteTime(iso: string, isEn: boolean): string {
  if (!iso || iso === "الآن") return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString(isEn ? "en-US" : "ar-SY", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" });
}

export function ChangelogView() {
  const { state } = useStore();
  const { changelog } = state;
  const t = useT();
  const { isEn } = useLang();

  return (
    <Card className="max-w-2xl mx-auto shadow-sm">
      <CardHeader className="border-b border-slate-100 pb-4">
        <CardTitle className="flex items-center gap-2 text-slate-800">
          <History className="h-5 w-5 text-slate-500" />
          {t("سجل النشاطات", "Activity Log")}
          {changelog.length > 0 && (
            <span className="mr-auto text-xs font-mono bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
              {changelog.length} {t("إجراء", "actions")}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {changelog.length === 0 ? (
          <div className="text-center text-slate-400 py-16 flex flex-col items-center gap-3">
            <History className="h-10 w-10 text-slate-200" />
            <p className="text-sm">{t("لا يوجد نشاطات مسجلة بعد", "No activity recorded yet")}</p>
            <p className="text-xs text-slate-300">{t("ستظهر هنا كل التعديلات التي يجريها الفريق", "All team changes will appear here")}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {changelog.map((entry, idx) => (
              <div
                key={entry.id || idx}
                className="flex items-start gap-3 px-5 py-4 hover:bg-slate-50/70 transition-colors"
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm ${entry.color}`}
                  title={entry.who}
                >
                  {entry.who.substring(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2 mb-0.5">
                    <span className="font-semibold text-sm text-slate-800">{entry.who}</span>
                    <span
                      className="text-xs text-slate-400 font-mono shrink-0"
                      title={absoluteTime(entry.time, isEn)}
                    >
                      {relativeTime(entry.time, isEn)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mb-1">
                    {isEn ? (ROLE_EN[entry.role] || entry.role) : (ROLE_ARABIC[entry.role] || entry.role)}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">{entry.msg}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
