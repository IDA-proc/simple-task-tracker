import { useState, useMemo } from "react";
import { useLang, useT } from "@/i18n/LanguageContext";
import { useStore, useAuth } from "@/data/store";
import { PR, PRSignature, loadProcThresholds, loadStageRules } from "@/data/initialData";
import { api } from "@/data/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PRForm } from "./PRForm";
import { PRDetailModal } from "./PRDetailModal";
import {
  FilePlus, Send, CheckCircle2, Clock, AlertCircle, ChevronLeft,
  FileText, User, DollarSign, MapPin, Pen, Archive, X, Bell,
} from "lucide-react";
import { formatDate } from "@/utils/formatDate";

const ROLE_AR: Record<string, string> = {
  Management: "الإدارة", Programs: "البرامج", Procurement: "المشتريات",
  Logistics: "اللوجستيك", Finance: "المالية", Admin: "مدير",
};

const ROLE_DOT: Record<string, string> = {
  Management: "bg-violet-500", Programs: "bg-blue-500", Procurement: "bg-orange-500",
  Logistics: "bg-emerald-500", Finance: "bg-purple-500", Admin: "bg-slate-500",
};

function SignatureChainBar({ signatures }: { signatures: PRSignature[] }) {
  const sorted = [...signatures].sort((a, b) => a.order - b.order);
  return (
    <div className="flex items-center flex-wrap gap-1 mt-2">
      {sorted.map((s, idx) => (
        <div key={s.userId} className="flex items-center gap-1">
          {idx > 0 && <ChevronLeft className="h-3 w-3 text-slate-300 shrink-0" />}
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium border
            ${s.signedAt
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-slate-50 border-slate-200 text-slate-500"}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.signedAt ? "bg-emerald-500" : "bg-slate-300"}`} />
            {s.name}
            {s.signedAt && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
          </div>
        </div>
      ))}
    </div>
  );
}

interface SignDialogProps {
  pr: PR;
  mySlot: PRSignature;
  onSign: (comment: string) => void;
  onClose: () => void;
}

function SignDialog({ pr, mySlot, onSign, onClose }: SignDialogProps) {
  const [comment, setComment] = useState("");
  const [confirming, setConfirming] = useState(false);
  const t = useT();

  const handleSign = () => {
    if (!confirming) { setConfirming(true); return; }
    onSign(comment.trim());
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-blue-800 flex items-center gap-2">
            <Pen className="h-5 w-5" />
            {t("توقيع الطلب", "Sign PR")} — {pr.id}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="bg-slate-50 rounded-lg p-3 space-y-1 text-sm">
            <p className="font-bold text-slate-800">{pr.desc}</p>
            <p className="text-slate-500">{pr.donor} / {pr.code} — <span className="font-semibold text-slate-700">${pr.estCost.toLocaleString()}</span></p>
            {pr.procurementMethod && <p className="text-xs text-teal-700 font-medium">📋 {pr.procurementMethod}</p>}
          </div>

          <div className="border border-blue-100 rounded-lg p-3 bg-blue-50/40">
            <p className="text-xs text-blue-500 font-semibold mb-1">{t("الموقّع", "Signatory")}</p>
            <p className="font-bold text-blue-800">{mySlot.name}</p>
            <p className="text-xs text-blue-600">{ROLE_AR[mySlot.role] ?? mySlot.role} — {mySlot.department}</p>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1.5">{t("ملاحظة (اختياري)", "Note (optional)")}</label>
            <Textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder={t("أضف ملاحظة أو تحفظاً على هذا الطلب…", "Add a note or reservation on this PR…")}
              rows={3}
              className="resize-none text-sm"
            />
          </div>

          {confirming && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800 font-medium">
              ⚠ {t("بتوقيعك أنت تؤكد اعتماد هذا الطلب. هل تريد المتابعة؟", "By signing you confirm approval of this PR. Do you want to proceed?")}
            </div>
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>{t("إلغاء", "Cancel")}</Button>
          <Button
            onClick={handleSign}
            className={confirming ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"}
          >
            <Pen className="h-4 w-4 ml-1" />
            {confirming ? t("تأكيد التوقيع النهائي", "Confirm Final Signature") : t("وقّع على الطلب", "Sign PR")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface PRCardProps {
  pr: PR;
  onView: () => void;
  onSendForSigning?: () => void;
  onSign?: (slot: PRSignature) => void;
  onDelete?: () => void;
  onRemind?: () => void;
  currentUserId: string;
  role: string;
}

function PRCard({ pr, onView, onSendForSigning, onSign, onDelete, onRemind, currentUserId, role }: PRCardProps) {
  const signatures = pr.signatures ?? [];
  const signed = signatures.filter(s => s.signedAt).length;
  const total  = signatures.length;
  const myPendingSlot = signatures.find(s => s.userId === currentUserId && !s.signedAt);
  const canSendForSigning = pr.issuanceStatus === 'draft' && (role === 'Programs' || role === 'Admin');

  const t2 = useT();
  const statusBadge = {
    draft: { label: t2("مسودة", "Draft"), cls: "bg-slate-100 text-slate-600 border-slate-200" },
    pending_signatures: { label: t2("قيد التوقيع", "Pending Signatures"), cls: "bg-amber-100 text-amber-700 border-amber-200" },
    submitted: { label: t2("مرفوع", "Submitted"), cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  };
  const badge = statusBadge[pr.issuanceStatus ?? 'draft'];

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="font-mono font-bold text-blue-700 text-sm">{pr.id}</span>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${badge.cls}`}>{badge.label}</span>
            {pr.procurementMethod && (
              <span className="text-xs text-teal-600 bg-teal-50 border border-teal-100 px-2 py-0.5 rounded-full">
                📋 {pr.procurementMethod}
              </span>
            )}
          </div>
          <p className="text-sm font-semibold text-slate-800 line-clamp-2">{pr.desc}</p>
        </div>
        <div className="text-left shrink-0">
          <p className="text-lg font-bold text-slate-900">${pr.estCost.toLocaleString()}</p>
          <p className="text-xs text-slate-400">{formatDate(pr.date)}</p>
        </div>
      </div>

      {/* Meta */}
      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
        <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" />{pr.donor}</span>
        <span className="flex items-center gap-1"><FileText className="h-3 w-3" />{pr.code}</span>
        <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{pr.area}</span>
        {pr.requestor && <span className="flex items-center gap-1"><User className="h-3 w-3" />{pr.requestor}</span>}
      </div>

      {/* Signature chain */}
      {signatures.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-500">{t2("سلسلة التوقيع", "Signature Chain")}</span>
            {pr.issuanceStatus === 'pending_signatures' && (
              <span className="text-xs text-amber-600 font-medium">{signed} / {total} {t2("وقّعوا", "signed")}</span>
            )}
          </div>
          <SignatureChainBar signatures={signatures} />
        </div>
      )}

      {/* No signatories warning for draft */}
      {pr.issuanceStatus === 'draft' && !pr.procurementMethod && (
        <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {t2("يجب تحديد عتبة الشراء قبل الإرسال للتوقيع", "Procurement method must be set before sending for signatures")}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
        <Button variant="ghost" size="sm" onClick={onView} className="text-slate-600 hover:text-blue-700 text-xs gap-1.5">
          <FileText className="h-3.5 w-3.5" />
          {t2("عرض التفاصيل", "View Details")}
        </Button>

        {canSendForSigning && (
          <Button
            size="sm"
            onClick={onSendForSigning}
            disabled={!pr.procurementMethod}
            className="bg-blue-600 hover:bg-blue-700 text-xs gap-1.5"
          >
            <Send className="h-3.5 w-3.5" />
            {t2("إرسال للتوقيع", "Send for Signatures")}
          </Button>
        )}

        {myPendingSlot && pr.issuanceStatus === 'pending_signatures' && (
          <Button
            size="sm"
            onClick={() => onSign?.(myPendingSlot)}
            className="bg-emerald-600 hover:bg-emerald-700 text-xs gap-1.5 animate-pulse"
          >
            <Pen className="h-3.5 w-3.5" />
            {t2("وقّع الآن", "Sign Now")}
          </Button>
        )}

        {pr.issuanceStatus === 'draft' && (role === 'Programs' || role === 'Admin') && onDelete && (
          <Button variant="ghost" size="sm" onClick={onDelete} className="text-red-400 hover:text-red-600 text-xs gap-1 mr-auto">
            <X className="h-3.5 w-3.5" />
            {t2("حذف المسودة", "Delete Draft")}
          </Button>
        )}

        {pr.issuanceStatus === 'pending_signatures' && onRemind && (role === 'Programs' || role === 'Admin') && (
          <Button
            variant="ghost" size="sm"
            onClick={onRemind}
            className="text-blue-500 hover:text-blue-700 text-xs gap-1.5 mr-auto border border-blue-200 hover:bg-blue-50"
            title={t2("إرسال تذكير بالإيميل لكل من لم يوقّع بعد", "Send email reminder to all who haven't signed yet")}
          >
            <Bell className="h-3.5 w-3.5" />
            {t2("تذكير", "Remind")}
          </Button>
        )}
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, sub }: { icon: React.ElementType; title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-400">
      <Icon className="h-10 w-10 text-slate-300" />
      <p className="font-medium text-slate-500">{title}</p>
      {sub && <p className="text-sm">{sub}</p>}
    </div>
  );
}

type Tab = 'drafts' | 'signing' | 'submitted';

export function IssuanceView() {
  const t = useT();
  const { isEn } = useLang();
  const { state, addPR, updatePR, addChangelog, addPRHistory } = useStore();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>('drafts');
  const [isPRFormOpen, setIsPRFormOpen]       = useState(false);
  const [signingPR, setSigningPR]             = useState<PR | null>(null);
  const [signingSlot, setSigningSlot]         = useState<PRSignature | null>(null);
  const [viewingPR, setViewingPR]             = useState<PR | null>(null);
  const [deletingPR, setDeletingPR]           = useState<PR | null>(null);

  const role = user?.role ?? '';
  const userId = user?.id ?? '';
  const stageRules = useMemo(() => loadStageRules(), []);
  const thresholds = useMemo(() => loadProcThresholds(), []);

  // Partition PRs by issuanceStatus
  const draftPRs = useMemo(() =>
    state.prs.filter(p => p.issuanceStatus === 'draft')
      .filter(p => role === 'Admin' || p.createdBy === userId),
  [state.prs, role, userId]);

  const signingPRs = useMemo(() =>
    state.prs.filter(p => p.issuanceStatus === 'pending_signatures')
      .filter(p =>
        role === 'Admin' || role === 'Programs' ||
        (p.signatures ?? []).some(s => s.userId === userId)
      ),
  [state.prs, role, userId]);

  const submittedPRs = useMemo(() =>
    state.prs.filter(p => p.issuanceStatus === 'submitted')
      .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? '')),
  [state.prs]);

  // Count pending MY signatures across all signing PRs
  const myPendingCount = signingPRs.filter(p =>
    (p.signatures ?? []).some(s => s.userId === userId && !s.signedAt)
  ).length;

  // ── PR Creation ─────────────────────────────────────────────────────────────
  function generatePRId(prs: PR[], dateStr?: string): string {
    const d = dateStr ? new Date(dateStr) : new Date();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yy = String(d.getFullYear()).slice(-2);
    const nn = String(prs.length + 1).padStart(3, "0");
    return `SYR-${mm}${yy}-${nn}`;
  }

  const handleCreateDraft = (prData: Partial<PR>) => {
    const effectiveDateStr = (prData as Partial<PR> & { _effectiveDate?: string })._effectiveDate;
    const id = generatePRId(state.prs, effectiveDateStr);
    const { _effectiveDate: _ign, ...cleanData } = prData as Partial<PR> & { _effectiveDate?: string };
    void _ign;
    const now = new Date().toISOString();
    const newPR: PR = {
      ...cleanData, id, stage: 1,
      issuanceStatus: 'draft',
      createdBy: userId,
      history: [{
        id: Math.random().toString(36).slice(2, 9),
        time: now,
        who: user?.name ?? "مجهول",
        role,
        field: "إنشاء الطلب",
        to: `${prData.donor} / ${prData.code} — $${(prData.estCost || 0).toLocaleString()}`,
      }],
    } as PR;
    addPR(newPR);
    addChangelog({
      who: user?.name ?? "مجهول", role, color: "bg-blue-600",
      msg: `أنشأ مسودة طلب شراء ${id} — ${prData.donor} / ${prData.code}`,
      time: now,
    });
    setIsPRFormOpen(false);
    setActiveTab('drafts');
  };

  // Helper: get email for a signatory userId from state.users
  function getEmail(sigUserId: string): string {
    const found = state.users.find(u => u.id === sigUserId);
    return (found as { email?: string })?.email ?? "";
  }

  // ── Send for Signing ─────────────────────────────────────────────────────────
  const handleSendForSigning = (pr: PR) => {
    const threshold = thresholds.find(t => t.name === pr.procurementMethod);
    const sigs = threshold?.signatories ?? [];

    if (sigs.length === 0) {
      // No signatories configured — auto-submit
      const now = new Date().toISOString();
      updatePR(pr.id, { issuanceStatus: 'submitted', submittedAt: now });
      addPRHistory(pr.id, {
        time: now, who: user?.name ?? "مجهول", role,
        field: "اصدار الطلب",
        to: "تم الرفع مباشرة (لا توجد قائمة موقّعين لهذه العتبة)",
      });
      addChangelog({
        who: user?.name ?? "مجهول", role, color: "bg-blue-600",
        msg: `رُفع الطلب ${pr.id} مباشرة (عتبة بدون موقّعين)`,
        time: now,
      });
      setActiveTab('submitted');
      return;
    }

    const signatures: PRSignature[] = sigs.map((s, idx) => ({
      userId: s.userId, name: s.name, role: s.role,
      department: s.department, order: idx + 1,
      signedAt: undefined, comment: undefined,
    }));

    const now = new Date().toISOString();
    updatePR(pr.id, { issuanceStatus: 'pending_signatures', signatures });
    addPRHistory(pr.id, {
      time: now, who: user?.name ?? "مجهول", role,
      field: "إرسال للتوقيع",
      to: `${signatures.length} موقّعين مطلوبين: ${signatures.map(s => s.name).join("، ")}`,
    });
    addChangelog({
      who: user?.name ?? "مجهول", role, color: "bg-blue-600",
      msg: `أرسل الطلب ${pr.id} لسلسلة التوقيع — ${signatures.length} موقّعين`,
      time: now,
    });

    // ── Email all signatories ──────────────────────────────────────────────────
    const recipients = signatures
      .map(s => ({ name: s.name, email: getEmail(s.userId) }))
      .filter(r => r.email);
    if (recipients.length > 0) {
      api.notifySignatures({
        to: recipients,
        prId: pr.id,
        prDesc: pr.desc,
        prCost: pr.estCost,
        prMethod: pr.procurementMethod,
        allSignatories: signatures.map(s => s.name),
        appUrl: window.location.origin,
      }).catch(() => {});
    }

    setActiveTab('signing');
  };

  // ── Sign ─────────────────────────────────────────────────────────────────────
  const handleSign = (pr: PR, slot: PRSignature, comment: string) => {
    const now = new Date().toISOString();
    const updatedSigs = (pr.signatures ?? []).map(s =>
      s.userId === slot.userId ? { ...s, signedAt: now, comment: comment || undefined } : s
    );
    const allSigned = updatedSigs.every(s => s.signedAt);

    const updates: Partial<PR> = {
      signatures: updatedSigs,
      ...(allSigned ? { issuanceStatus: 'submitted' as const, submittedAt: now } : {}),
    };
    updatePR(pr.id, updates);
    addPRHistory(pr.id, {
      time: now, who: user?.name ?? "مجهول", role,
      field: "توقيع",
      to: comment ? `وقّع ${slot.name} — "${comment}"` : `وقّع ${slot.name}`,
    });

    if (allSigned) {
      addChangelog({
        who: user?.name ?? "مجهول", role, color: "bg-emerald-600",
        msg: `✓ اكتملت التواقيع على الطلب ${pr.id} — رُفع للبرامج`,
        time: now,
      });
    } else {
      addChangelog({
        who: user?.name ?? "مجهول", role, color: "bg-blue-600",
        msg: `وقّع ${slot.name} على الطلب ${pr.id}`,
        time: now,
      });

      // ── Notify the NEXT unsigned person ─────────────────────────────────────
      const nextSig = [...updatedSigs]
        .sort((a, b) => a.order - b.order)
        .find(s => !s.signedAt);
      if (nextSig) {
        const nextEmail = getEmail(nextSig.userId);
        if (nextEmail) {
          api.notifySignatures({
            to: [{ name: nextSig.name, email: nextEmail }],
            prId: pr.id,
            prDesc: pr.desc,
            prCost: pr.estCost,
            prMethod: pr.procurementMethod,
            signerName: slot.name,
            allSignatories: updatedSigs.sort((a, b) => a.order - b.order).map(s => s.name),
            appUrl: window.location.origin,
          }).catch(() => {});
        }
      }
    }

    setSigningPR(null);
    setSigningSlot(null);
  };

  // ── Send reminder emails to all unsigned signatories ─────────────────────────
  const handleRemind = (pr: PR) => {
    const unsigned = (pr.signatures ?? [])
      .filter(s => !s.signedAt)
      .sort((a, b) => a.order - b.order);
    const recipients = unsigned
      .map(s => ({ name: s.name, email: getEmail(s.userId) }))
      .filter(r => r.email);
    if (recipients.length === 0) return;
    api.notifySignatures({
      to: recipients,
      prId: pr.id,
      prDesc: pr.desc,
      prCost: pr.estCost,
      prMethod: pr.procurementMethod,
      allSignatories: (pr.signatures ?? []).sort((a, b) => a.order - b.order).map(s => s.name),
      appUrl: window.location.origin,
    }).catch(() => {});
  };

  // ── Delete draft ──────────────────────────────────────────────────────────────
  const handleDeleteDraft = (pr: PR) => {
    setDeletingPR(pr);
  };

  const confirmDeleteDraft = () => {
    if (!deletingPR) return;
    updatePR(deletingPR.id, { issuanceStatus: undefined });
    setDeletingPR(null);
  };

  const tabs: { key: Tab; label: string; count?: number; dot?: boolean }[] = [
    { key: 'drafts',    label: t('المسودات', 'Drafts'),             count: draftPRs.length },
    { key: 'signing',   label: t('قيد التوقيع', 'Pending Signatures'), count: signingPRs.length, dot: myPendingCount > 0 },
    { key: 'submitted', label: t('المرفوعة', 'Submitted'),            count: submittedPRs.length },
  ];

  const canCreate = role === 'Programs' || role === 'Admin';

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">{t("اصدار طلب شراء", "Purchase Request Issuance")}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{t("انشئ طلبك، أرسله للتوقيع، ثم يُرفع تلقائياً لسجل البرامج", "Create your PR, send for signatures, then it's automatically submitted to the programs registry")}</p>
        </div>
        {canCreate && (
          <Button onClick={() => setIsPRFormOpen(true)} className="bg-blue-600 hover:bg-blue-700 gap-2">
            <FilePlus className="h-4 w-4" />
            {t("طلب شراء جديد", "New Purchase Request")}
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 pb-0">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-all relative
              ${activeTab === tab.key
                ? "text-blue-700 bg-blue-50 border-b-2 border-blue-700"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}
          >
            {tab.label}
            {(tab.count ?? 0) > 0 && (
              <span className={`text-xs rounded-full px-1.5 py-0.5 font-semibold
                ${activeTab === tab.key ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-500"}`}>
                {tab.count}
              </span>
            )}
            {tab.dot && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            )}
          </button>
        ))}
      </div>

      {/* ── Drafts tab ─────────────────────────────────────────────── */}
      {activeTab === 'drafts' && (
        <div>
          {draftPRs.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={t("لا توجد مسودات", "No Drafts")}
              sub={canCreate ? t("انقر على «طلب شراء جديد» لإنشاء طلب", "Click «New Purchase Request» to create one") : ""}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {draftPRs.map(pr => (
                <PRCard
                  key={pr.id}
                  pr={pr}
                  onView={() => setViewingPR(pr)}
                  onSendForSigning={() => handleSendForSigning(pr)}
                  onDelete={() => handleDeleteDraft(pr)}
                  currentUserId={userId}
                  role={role}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Signing tab ────────────────────────────────────────────── */}
      {activeTab === 'signing' && (
        <div>
          {signingPRs.length === 0 ? (
            <EmptyState icon={Clock} title={t("لا توجد طلبات قيد التوقيع", "No PRs pending signatures")} />
          ) : (
            <div className="space-y-4">
              {myPendingCount > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-amber-800 text-sm">{t(`لديك ${myPendingCount} طلب ينتظر توقيعك`, `You have ${myPendingCount} PR${myPendingCount !== 1 ? 's' : ''} awaiting your signature`)}</p>
                    <p className="text-xs text-amber-600 mt-0.5">{t("ابحث عن الطلبات التي تحمل زر «وقّع الآن» باللون الأخضر", "Look for PRs with the green «Sign Now» button")}</p>
                  </div>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {signingPRs.map(pr => (
                  <PRCard
                    key={pr.id}
                    pr={pr}
                    onView={() => setViewingPR(pr)}
                    onSign={(slot) => { setSigningPR(pr); setSigningSlot(slot); }}
                    onRemind={() => handleRemind(pr)}
                    currentUserId={userId}
                    role={role}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Submitted tab ──────────────────────────────────────────── */}
      {activeTab === 'submitted' && (
        <div>
          {submittedPRs.length === 0 ? (
            <EmptyState icon={Archive} title={t("لا توجد طلبات مرفوعة بعد", "No submitted PRs yet")} sub={t("بعد اكتمال التواقيع تظهر الطلبات هنا وفي سجل البرامج", "Once all signatures are complete, PRs appear here and in the programs registry")} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {submittedPRs.map(pr => (
                <PRCard
                  key={pr.id}
                  pr={pr}
                  onView={() => setViewingPR(pr)}
                  currentUserId={userId}
                  role={role}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Modals ──────────────────────────────────────────────────── */}
      {isPRFormOpen && (
        <PRForm
          onClose={() => setIsPRFormOpen(false)}
          onSubmit={handleCreateDraft}
          budgetLines={state.budgetLines}
          locations={state.locations}
          donors={Array.from(new Set(state.budgetLines.map(b => b.donor)))}
        />
      )}

      {signingPR && signingSlot && (
        <SignDialog
          pr={signingPR}
          mySlot={signingSlot}
          onSign={(comment) => handleSign(signingPR, signingSlot, comment)}
          onClose={() => { setSigningPR(null); setSigningSlot(null); }}
        />
      )}

      {viewingPR && (
        <PRDetailModal
          pr={viewingPR}
          suppliers={state.suppliers}
          onClose={() => setViewingPR(null)}
          onAddComment={(text) => {
            const entry = {
              id: Math.random().toString(36).slice(2, 9),
              time: new Date().toISOString(),
              who: user?.name ?? "مجهول",
              role,
              field: "ملاحظة",
              to: text,
            };
            addPRHistory(viewingPR.id, entry);
            setViewingPR(prev => prev ? { ...prev, history: [...(prev.history ?? []), entry] } : prev);
          }}
        />
      )}

      {/* ── Delete draft confirm dialog ── */}
      {deletingPR && (
        <Dialog open onOpenChange={() => setDeletingPR(null)}>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-700">
                <Archive className="h-5 w-5" />
                {t("حذف المسودة", "Delete Draft")}
              </DialogTitle>
            </DialogHeader>
            <div className="py-3">
              <p className="text-sm text-slate-700">
                {t(
                  `هل أنت متأكد من حذف مسودة الطلب ${deletingPR.id}؟ لا يمكن التراجع عن هذا الإجراء.`,
                  `Are you sure you want to delete draft ${deletingPR.id}? This action cannot be undone.`
                )}
              </p>
              <div className="mt-3 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-500">
                {deletingPR.donor} / {deletingPR.code} — ${deletingPR.estCost.toLocaleString()}
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setDeletingPR(null)}>
                {t("إلغاء", "Cancel")}
              </Button>
              <Button
                onClick={confirmDeleteDraft}
                className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
              >
                <X className="h-4 w-4" />
                {t("حذف المسودة", "Delete Draft")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
