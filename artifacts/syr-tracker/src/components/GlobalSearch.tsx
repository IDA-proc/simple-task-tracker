import { useState, useRef, useEffect, useMemo } from "react";
import { useStore } from "@/data/store";
import { useT } from "@/i18n/LanguageContext";
import { Search, X, Package, Truck, MapPin } from "lucide-react";
import { PR, Supplier, Location } from "@/data/initialData";

interface Result {
  type: "pr" | "supplier" | "location";
  id: string;
  title: string;
  sub: string;
}

interface Props {
  onNavigate: (tab: string, id?: string) => void;
}

export function GlobalSearch({ onNavigate }: Props) {
  const { state } = useStore();
  const t = useT();
  const [query, setQuery] = useState("");
  const [open, setOpen]   = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isEn = document.documentElement.lang === "en";

  // Close on outside click
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // Keyboard shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === "Escape") { setOpen(false); setQuery(""); }
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  const results = useMemo((): Result[] => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const out: Result[] = [];

    // PRs
    const activePRs = state.prs.filter(p =>
      p.issuanceStatus !== "draft" && p.issuanceStatus !== "pending_signatures"
    );
    activePRs.forEach((p: PR) => {
      if (
        p.id.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        p.requestor.toLowerCase().includes(q) ||
        p.donor.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.supplier || "").toLowerCase().includes(q) ||
        p.center.toLowerCase().includes(q)
      ) {
        out.push({
          type: "pr",
          id: p.id,
          title: `${p.id} — ${p.donor}/${p.code}`,
          sub: p.desc.substring(0, 60) + (p.desc.length > 60 ? "…" : ""),
        });
      }
    });

    // Suppliers
    state.suppliers.forEach((s: Supplier) => {
      if (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.contact.toLowerCase().includes(q)
      ) {
        out.push({
          type: "supplier",
          id: s.id,
          title: s.name,
          sub: `${s.category}${s.location ? ` · ${s.location}` : ""}`,
        });
      }
    });

    // Locations
    state.locations.forEach((l: Location) => {
      if (
        l.name.toLowerCase().includes(q) ||
        l.area.toLowerCase().includes(q) ||
        (l.governorate || "").toLowerCase().includes(q)
      ) {
        out.push({
          type: "location",
          id: l.id,
          title: l.name,
          sub: l.area,
        });
      }
    });

    return out.slice(0, 10);
  }, [query, state.prs, state.suppliers, state.locations]);

  const handleSelect = (r: Result) => {
    if (r.type === "pr")       onNavigate("requests");
    if (r.type === "supplier") onNavigate("suppliers");
    if (r.type === "location") onNavigate("locations");
    setOpen(false);
    setQuery("");
  };

  const TYPE_CONFIG = {
    pr:       { icon: Package, label: isEn ? "PR" : "طلب",     color: "text-blue-500" },
    supplier: { icon: Truck,   label: isEn ? "Supplier" : "مورد", color: "text-orange-500" },
    location: { icon: MapPin,  label: isEn ? "Location" : "موقع", color: "text-emerald-500" },
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-2 bg-slate-800 border border-slate-600 rounded-lg px-3 py-1.5 w-48 hover:w-64 focus-within:w-64 transition-all duration-200">
        <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={isEn ? "Search… (Ctrl+K)" : "بحث… (Ctrl+K)"}
          className="flex-1 bg-transparent text-xs text-slate-200 placeholder:text-slate-500 outline-none min-w-0"
        />
        {query && (
          <button onClick={() => { setQuery(""); setOpen(false); }} className="text-slate-400 hover:text-slate-200">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && query.length >= 2 && (
        <div
          className={`absolute top-10 ${document.documentElement.dir === "rtl" ? "right-0" : "left-0"} w-80 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden`}
        >
          {results.length === 0 ? (
            <div className="py-6 text-center text-slate-400 text-sm">
              {isEn ? "No results found" : "لم يُعثر على نتائج"}
            </div>
          ) : (
            <>
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 text-xs text-slate-500 font-medium">
                {results.length} {isEn ? "results" : "نتيجة"}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-50">
                {results.map(r => {
                  const cfg = TYPE_CONFIG[r.type];
                  const Icon = cfg.icon;
                  return (
                    <button
                      key={`${r.type}-${r.id}`}
                      onClick={() => handleSelect(r)}
                      className="w-full flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-right rtl:text-right ltr:text-left"
                    >
                      <Icon className={`h-4 w-4 ${cfg.color} shrink-0 mt-0.5`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">{r.title}</p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">{r.sub}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 border border-slate-200 rounded px-1 py-0.5 shrink-0 self-start mt-0.5">
                        {cfg.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
