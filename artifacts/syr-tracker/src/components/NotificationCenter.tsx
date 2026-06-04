import { useState, useRef, useEffect } from "react";
import { useStore, useAuth } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { Bell, X, CheckCircle2, AlertTriangle, Clock, Pen, CalendarClock } from "lucide-react";
import { loadStageRules, DONORS } from "@/data/initialData";

interface Notification {
  id: string;
  type: "signature" | "overdue" | "budget" | "delivery" | "expiry";
  title: string;
  desc: string;
  prId?: string;
  severity: "high" | "medium" | "low";
}

interface Props {
  onNavigate: (tab: string) => void;
}

export function NotificationCenter({ onNavigate }: Props) {
  const { state } = useStore();
  const { user }  = useAuth();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem("syr_dismissed_notifs") || "[]")); }
    catch { return new Set(); }
  });
  const ref = useRef<HTMLDivElement>(null);
  const isEn = document.documentElement.lang === "en";

  // Close on outside click
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const stageRules = loadStageRules();
  const maxStage = stageRules[stageRules.length - 1]?.stage ?? 6;
  const activePRs = state.prs.filter(p =>
    p.issuanceStatus !== "draft" && p.issuanceStatus !== "pending_signatures"
  );

  const notifications: Notification[] = [];

  // 1. Pending my signatures
  if (user) {
    state.prs
      .filter(p =>
        p.issuanceStatus === "pending_signatures" &&
        (p.signatures ?? []).some(s => s.userId === user.id && !s.signedAt)
      )
      .forEach(p => {
        const id = `sig-${p.id}`;
        notifications.push({
          id, type: "signature", severity: "high",
          title: isEn ? `Signature required: ${p.id}` : `توقيع مطلوب: ${p.id}`,
          desc:  isEn ? `${p.donor} / ${p.code} — $${p.estCost.toLocaleString()}` : `${p.donor} / ${p.code} — $${p.estCost.toLocaleString()}`,
          prId: p.id,
        });
      });
  }

  // 2. Overdue PRs (past requested delivery)
  activePRs
    .filter(p =>
      p.stage < maxStage &&
      p.reqDelivery &&
      new Date(p.reqDelivery) < new Date()
    )
    .slice(0, 5)
    .forEach(p => {
      const id = `overdue-${p.id}`;
      const days = Math.floor((Date.now() - new Date(p.reqDelivery!).getTime()) / 86400000);
      notifications.push({
        id, type: "overdue", severity: "high",
        title: isEn ? `Overdue: ${p.id}` : `متأخر: ${p.id}`,
        desc:  isEn ? `${days}d past requested delivery — ${p.center}` : `متأخر ${days} يوم عن التسليم المطلوب — ${p.center}`,
        prId: p.id,
      });
    });

  // 3. Budget overruns
  const committed: Record<string, number> = {};
  activePRs.forEach(p => {
    const key = `${p.donor}||${p.code}`;
    committed[key] = (committed[key] ?? 0) + (p.costUSD || p.estCost);
  });
  state.budgetLines.forEach(line => {
    const key = `${line.donor}||${line.code}`;
    const c = committed[key] ?? 0;
    const available = line.total - line.spent;
    if (c > available) {
      const id = `budget-${key}`;
      notifications.push({
        id, type: "budget", severity: "medium",
        title: isEn ? `Budget overrun: ${line.code}` : `تجاوز ميزانية: ${line.code}`,
        desc:  isEn
          ? `${line.donor} — exceeded by $${Math.round(c - available).toLocaleString()}`
          : `${line.donor} — تجاوز بمقدار $${Math.round(c - available).toLocaleString()}`,
      });
    }
  });

  // 4. Late deliveries (past agreedDel, still not received)
  activePRs
    .filter(p =>
      p.stage < maxStage &&
      p.agreedDel &&
      !p.actualDel &&
      new Date(p.agreedDel) < new Date()
    )
    .slice(0, 5)
    .forEach(p => {
      const id = `late-del-${p.id}`;
      const days = Math.floor((Date.now() - new Date(p.agreedDel!).getTime()) / 86400000);
      notifications.push({
        id, type: "delivery", severity: "medium",
        title: isEn ? `Late delivery: ${p.id}` : `تأخر تسليم: ${p.id}`,
        desc:  isEn ? `${days}d past agreed delivery` : `تأخر ${days} يوم عن التاريخ المتفق عليه`,
        prId: p.id,
      });
    });

  // 5. Donor project expiry alerts
  DONORS.filter(d => d.end).forEach(d => {
    const endDate = new Date(d.end);
    if (isNaN(endDate.getTime())) return;
    const daysLeft = Math.ceil((endDate.getTime() - Date.now()) / 86400000);
    if (daysLeft > 30) return;
    const id = `expiry-${d.name}`;
    notifications.push({
      id,
      type: "expiry",
      severity: daysLeft <= 7 ? "high" : "medium",
      title: daysLeft <= 0
        ? (isEn ? `Project ended: ${d.name}` : `انتهى المشروع: ${d.name}`)
        : (isEn ? `Expiring soon: ${d.name}` : `ينتهي قريباً: ${d.name}`),
      desc: daysLeft <= 0
        ? (isEn ? `Ended ${Math.abs(daysLeft)} days ago` : `انتهى منذ ${Math.abs(daysLeft)} يوم`)
        : (isEn ? `${daysLeft} days remaining — ends ${d.end}` : `${daysLeft} يوم متبقي — ينتهي ${d.end}`),
    });
  });

  const visible = notifications.filter(n => !dismissed.has(n.id));
  const unread  = visible.length;

  const dismiss = (id: string) => {
    const next = new Set(dismissed).add(id);
    setDismissed(next);
    localStorage.setItem("syr_dismissed_notifs", JSON.stringify([...next]));
  };
  const dismissAll = () => {
    const next = new Set([...dismissed, ...visible.map(n => n.id)]);
    setDismissed(next);
    localStorage.setItem("syr_dismissed_notifs", JSON.stringify([...next]));
    setOpen(false);
  };

  const TYPE_CONFIG = {
    signature: { icon: Pen,           color: "text-amber-500",  bg: "bg-amber-50 border-amber-200" },
    overdue:   { icon: Clock,         color: "text-red-500",    bg: "bg-red-50 border-red-200" },
    budget:    { icon: AlertTriangle, color: "text-orange-500", bg: "bg-orange-50 border-orange-200" },
    delivery:  { icon: CheckCircle2,  color: "text-blue-500",   bg: "bg-blue-50 border-blue-200" },
    expiry:    { icon: CalendarClock, color: "text-rose-500",   bg: "bg-rose-50 border-rose-200" },
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="relative flex items-center justify-center w-9 h-9 rounded-full bg-slate-800 border border-slate-600 hover:bg-slate-700 transition-colors"
        title={t("الإشعارات", "Notifications")}
      >
        <Bell className={`h-4 w-4 ${unread > 0 ? "text-amber-400" : "text-slate-400"}`} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-0.5 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute top-11 ${document.documentElement.dir === "rtl" ? "left-0" : "right-0"} w-80 max-h-[420px] bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-50 flex flex-col`}
        >
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200 shrink-0">
            <span className="font-bold text-sm text-slate-800">{t("الإشعارات", "Notifications")}</span>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button
                  onClick={dismissAll}
                  className="text-xs text-slate-500 hover:text-slate-800 underline underline-offset-2"
                >
                  {t("تجاهل الكل", "Dismiss all")}
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto flex-1">
            {visible.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-sm space-y-2">
                <Bell className="h-8 w-8 mx-auto opacity-30" />
                <p>{t("لا توجد إشعارات جديدة", "No new notifications")}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {visible.map(n => {
                  const cfg = TYPE_CONFIG[n.type];
                  const Icon = cfg.icon;
                  return (
                    <div key={n.id} className={`flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors ${n.severity === "high" ? "bg-red-50/30" : ""}`}>
                      <div className={`mt-0.5 p-1.5 rounded-full border shrink-0 ${cfg.bg}`}>
                        <Icon className={`h-3 w-3 ${cfg.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-xs font-bold text-slate-800 leading-snug ${n.prId ? "cursor-pointer hover:text-blue-700" : ""}`}
                          onClick={() => {
                            if (n.type === "signature") { onNavigate("issuance"); setOpen(false); }
                            else if (n.prId)            { onNavigate("requests");  setOpen(false); }
                          }}
                        >
                          {n.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 leading-snug">{n.desc}</p>
                      </div>
                      <button
                        onClick={() => dismiss(n.id)}
                        className="text-slate-300 hover:text-slate-600 shrink-0 mt-0.5"
                        title={t("تجاهل", "Dismiss")}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
