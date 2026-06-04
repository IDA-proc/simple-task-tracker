import { useMemo, useState } from "react";
import { useStore } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { loadStageRules } from "@/data/initialData";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Truck, Search, CheckCircle2, Clock, AlertTriangle, CalendarDays } from "lucide-react";

function daysFromNow(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

function DeliveryStatus({ agreedDel, actualDel }: { agreedDel?: string; actualDel?: string }) {
  const t = useT();
  if (actualDel) {
    return (
      <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium">
        <CheckCircle2 className="h-3 w-3" />{t("تم التسليم", "Delivered")}
      </span>
    );
  }
  const days = daysFromNow(agreedDel);
  if (days === null) {
    return <span className="text-xs text-slate-400">{t("—", "—")}</span>;
  }
  if (days < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">
        <AlertTriangle className="h-3 w-3" />{t(`متأخر ${Math.abs(days)} يوم`, `${Math.abs(days)}d late`)}
      </span>
    );
  }
  if (days === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">
        <Clock className="h-3 w-3" />{t("اليوم", "Today")}
      </span>
    );
  }
  if (days <= 3) {
    return (
      <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">
        <Clock className="h-3 w-3" />{t(`${days} أيام`, `${days}d`)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">
      <CalendarDays className="h-3 w-3" />{t(`${days} أيام`, `${days}d`)}
    </span>
  );
}

export function DeliveryTrackerView() {
  const t = useT();
  const { state } = useStore();
  const isEn = document.documentElement.lang === "en";
  const stageRules = loadStageRules();
  const maxStage = stageRules[stageRules.length - 1]?.stage ?? 6;
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "late" | "done">("all");

  const deliveryPRs = useMemo(() => {
    let list = state.prs.filter(p =>
      p.issuanceStatus !== "draft" &&
      p.issuanceStatus !== "pending_signatures" &&
      p.agreedDel
    );
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p =>
        p.id.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        (p.supplier || "").toLowerCase().includes(q) ||
        p.center.toLowerCase().includes(q)
      );
    }
    if (filterStatus === "done")    list = list.filter(p => !!p.actualDel);
    if (filterStatus === "late")    list = list.filter(p => !p.actualDel && daysFromNow(p.agreedDel)! < 0);
    if (filterStatus === "pending") list = list.filter(p => !p.actualDel && (daysFromNow(p.agreedDel) ?? 0) >= 0);

    return list.sort((a, b) => {
      const da = daysFromNow(a.agreedDel) ?? 9999;
      const db = daysFromNow(b.agreedDel) ?? 9999;
      if (!!a.actualDel !== !!b.actualDel) return a.actualDel ? 1 : -1;
      return da - db;
    });
  }, [state.prs, search, filterStatus]);

  const lateCount    = deliveryPRs.filter(p => !p.actualDel && (daysFromNow(p.agreedDel) ?? 0) < 0).length;
  const todayCount   = deliveryPRs.filter(p => !p.actualDel && daysFromNow(p.agreedDel) === 0).length;
  const pendingCount = deliveryPRs.filter(p => !p.actualDel && (daysFromNow(p.agreedDel) ?? 0) > 0).length;
  const doneCount    = deliveryPRs.filter(p => !!p.actualDel).length;

  const stageLabel = (s: number) => stageRules.find(r => r.stage === s)?.label ?? `${s}`;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Truck className="h-5 w-5 text-emerald-600" />
          {t("متتبع التسليمات", "Delivery Tracker")}
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">{t("حالة تسليم جميع طلبات الشراء في مرحلة التسليم", "Delivery status for all PRs with an agreed delivery date")}</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t("متأخرة", "Late"), count: lateCount, color: "bg-red-50 border-red-200 text-red-700", dot: "bg-red-500", onClick: () => setFilterStatus(filterStatus === "late" ? "all" : "late") },
          { label: t("اليوم", "Due Today"), count: todayCount, color: "bg-orange-50 border-orange-200 text-orange-700", dot: "bg-orange-500", onClick: () => setFilterStatus("all") },
          { label: t("قادمة", "Upcoming"), count: pendingCount, color: "bg-blue-50 border-blue-200 text-blue-700", dot: "bg-blue-500", onClick: () => setFilterStatus(filterStatus === "pending" ? "all" : "pending") },
          { label: t("تم التسليم", "Delivered"), count: doneCount, color: "bg-emerald-50 border-emerald-200 text-emerald-700", dot: "bg-emerald-500", onClick: () => setFilterStatus(filterStatus === "done" ? "all" : "done") },
        ].map(({ label, count, color, dot, onClick }) => (
          <button key={label} onClick={onClick} className={`rounded-xl border p-4 text-start transition-all ${color} hover:shadow-sm`}>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${dot}`} />
              <p className="text-xs font-semibold">{label}</p>
            </div>
            <p className="text-3xl font-bold mt-1">{count}</p>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={t("بحث بالرقم أو المورد أو الوصف…", "Search by ID, supplier or description…")}
          className="pr-9"
        />
      </div>

      {/* Table */}
      {deliveryPRs.length === 0 ? (
        <div className="py-20 text-center text-slate-400 text-sm space-y-2">
          <Truck className="h-10 w-10 mx-auto opacity-30" />
          <p>{t("لا توجد تسليمات تطابق البحث", "No deliveries match the search")}</p>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 text-xs">
                <TableHead className="font-bold text-slate-600">{t("الرقم", "PR ID")}</TableHead>
                <TableHead className="font-bold text-slate-600">{t("الوصف", "Description")}</TableHead>
                <TableHead className="font-bold text-slate-600">{t("المورد", "Supplier")}</TableHead>
                <TableHead className="font-bold text-slate-600">{t("الموقع", "Location")}</TableHead>
                <TableHead className="font-bold text-slate-600">{t("التسليم المتفق", "Agreed Del.")}</TableHead>
                <TableHead className="font-bold text-slate-600">{t("الاستلام الفعلي", "Actual Del.")}</TableHead>
                <TableHead className="font-bold text-slate-600">{t("الحالة", "Status")}</TableHead>
                <TableHead className="font-bold text-slate-600">{t("المرحلة", "Stage")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deliveryPRs.map(pr => {
                const days = daysFromNow(pr.agreedDel);
                const isLate = !pr.actualDel && days !== null && days < 0;
                return (
                  <TableRow key={pr.id} className={isLate ? "bg-red-50/50" : ""}>
                    <TableCell className="font-mono text-xs font-bold text-blue-700">{pr.id}</TableCell>
                    <TableCell className="text-xs text-slate-700 max-w-[160px] truncate">{pr.desc}</TableCell>
                    <TableCell className="text-xs text-slate-600">{pr.supplier || "—"}</TableCell>
                    <TableCell className="text-xs text-slate-600">{pr.center}</TableCell>
                    <TableCell className="text-xs font-mono text-slate-700">{pr.agreedDel || "—"}</TableCell>
                    <TableCell className="text-xs font-mono text-slate-700">{pr.actualDel || "—"}</TableCell>
                    <TableCell>
                      <DeliveryStatus agreedDel={pr.agreedDel} actualDel={pr.actualDel} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{stageLabel(pr.stage)}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {isEn && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
              {deliveryPRs.length} deliveries shown
            </div>
          )}
          {!isEn && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
              {deliveryPRs.length} تسليم معروض
            </div>
          )}
        </div>
      )}
    </div>
  );
}
