import { useState, useEffect } from 'react';
import {
  PR, PRHistoryEntry, BudgetLine, Supplier, Location, ChangelogEntry, AppUser,
  INITIAL_PRS, INITIAL_BUDGET_LINES, INITIAL_SUPPLIERS, INITIAL_LOCATIONS, INITIAL_USERS,
  DEFAULT_SUPPLIER_CATEGORIES, DEFAULT_PROC_STATUSES, DEFAULT_FIN_STATUSES,
  DEFAULT_DEPT_STAFF, DEFAULT_PROC_THRESHOLDS, STAGE_RULES,
  PermLevel,
} from './initialData';
import { api } from './api';

export interface AppState {
  prs:         PR[];
  budgetLines: BudgetLine[];
  suppliers:   Supplier[];
  locations:   Location[];
  changelog:   ChangelogEntry[];
  users:       AppUser[];
}

// ─── Module-level singleton ──────────────────────────────────────────────────
let currentState: AppState = {
  prs: [], budgetLines: [], suppliers: [], locations: [], changelog: [], users: [],
};
let storeLoading  = true;
let storeReady    = false;
const listeners   = new Set<() => void>();

function notify() { listeners.forEach(l => l()); }

function castState(raw: ReturnType<typeof api.getState> extends Promise<infer T> ? T : never): AppState {
  return {
    prs:         (raw.prs         || []) as unknown as PR[],
    budgetLines: (raw.budgetLines || []) as unknown as BudgetLine[],
    suppliers:   (raw.suppliers   || []) as unknown as Supplier[],
    locations:   (raw.locations   || []) as unknown as Location[],
    changelog:   (raw.changelog   || []) as unknown as ChangelogEntry[],
    users:       (raw.users       || []) as unknown as AppUser[],
  };
}

const DEFAULT_SETTINGS = {
  stageRules:          STAGE_RULES,
  supplierCategories:  DEFAULT_SUPPLIER_CATEGORIES,
  procStatuses:        DEFAULT_PROC_STATUSES,
  finStatuses:         DEFAULT_FIN_STATUSES,
  deptStaff:           DEFAULT_DEPT_STAFF,
  procThresholds:      DEFAULT_PROC_THRESHOLDS,
};

function hydrateLocalSettings(settings: Record<string, unknown>) {
  if (settings.stageRules)         localStorage.setItem('syr_stage_rules_v1',    JSON.stringify(settings.stageRules));
  if (settings.supplierCategories) localStorage.setItem('syr_supplier_cats_v1',  JSON.stringify(settings.supplierCategories));
  if (settings.procStatuses)       localStorage.setItem('syr_proc_statuses_v1',  JSON.stringify(settings.procStatuses));
  if (settings.finStatuses)        localStorage.setItem('syr_fin_statuses_v1',   JSON.stringify(settings.finStatuses));
  if (settings.deptStaff)          localStorage.setItem('syr_dept_staff_v1',     JSON.stringify(settings.deptStaff));
  if (settings.procThresholds)     localStorage.setItem('syr_proc_thresholds_v1',JSON.stringify(settings.procThresholds));
  if (settings.emailDomain)        localStorage.setItem('syr_email_domain_v1',   settings.emailDomain as string);
}

// ─── Email-domain helpers (used by UsersAdmin) ────────────────────────────────
export function loadEmailDomain(): string {
  return localStorage.getItem('syr_email_domain_v1') ?? '';
}

export function saveEmailDomain(domain: string): void {
  localStorage.setItem('syr_email_domain_v1', domain);
  fetch('/api/syr/settings/emailDomain', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value: domain }),
  }).catch(() => {});
}

let initPromise: Promise<void> | null = null;

function initStore(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = api.getState()
    .then(async (raw) => {
      if (!raw.seeded) {
        // First run — seed the DB with initial data
        await api.seed({
          prs:         INITIAL_PRS as unknown as Record<string, unknown>[],
          budgetLines: INITIAL_BUDGET_LINES as unknown as Record<string, unknown>[],
          suppliers:   INITIAL_SUPPLIERS as unknown as Record<string, unknown>[],
          locations:   INITIAL_LOCATIONS as unknown as Record<string, unknown>[],
          users:       INITIAL_USERS as unknown as Record<string, unknown>[],
          settings:    DEFAULT_SETTINGS as unknown as Record<string, unknown>,
        });
        // Re-fetch after seeding
        const seeded = await api.getState();
        currentState = castState(seeded);
        hydrateLocalSettings(seeded.settings);
      } else {
        currentState = castState(raw);
        hydrateLocalSettings(raw.settings);
      }
      storeLoading = false;
      storeReady   = true;
      notify();
    })
    .catch((err) => {
      console.error('[store] Failed to load from API:', err);
      // Fallback to localStorage so the app still works
      const stored = localStorage.getItem('syr_tracker_data_v3');
      if (stored) {
        try { currentState = JSON.parse(stored); } catch { /* ignore */ }
      }
      if (!currentState.users?.length) {
        currentState = {
          prs: INITIAL_PRS, budgetLines: INITIAL_BUDGET_LINES,
          suppliers: INITIAL_SUPPLIERS, locations: INITIAL_LOCATIONS,
          changelog: [], users: INITIAL_USERS,
        };
      }
      storeLoading = false;
      storeReady   = true;
      notify();
    });
  return initPromise;
}

initStore();

// Poll every 30 s to sync with other users
setInterval(() => {
  if (!storeReady) return;
  api.getState().then((raw) => {
    currentState = castState(raw);
    hydrateLocalSettings(raw.settings);
    notify();
  }).catch(() => { /* silent */ });
}, 30_000);

// ─── Hook ────────────────────────────────────────────────────────────────────
export const useStore = () => {
  const [state,    setState]    = useState<AppState>(currentState);
  const [loading,  setLoading]  = useState(storeLoading);
  const [ready,    setReady]    = useState(storeReady);

  useEffect(() => {
    const sync = () => {
      setState({ ...currentState });
      setLoading(storeLoading);
      setReady(storeReady);
    };
    listeners.add(sync);
    sync();
    return () => { listeners.delete(sync); };
  }, []);

  // ── PRs ──────────────────────────────────────────────────────────────────
  const addPR = (pr: PR) => {
    currentState = { ...currentState, prs: [pr, ...currentState.prs] };
    notify();
    api.createPR(pr as unknown as Record<string, unknown>).catch(console.error);
  };

  const updatePR = (id: string, updates: Partial<PR>) => {
    currentState = { ...currentState, prs: currentState.prs.map(p => p.id === id ? { ...p, ...updates } : p) };
    notify();
    api.updatePR(id, updates as Record<string, unknown>).catch(console.error);
  };

  // ── Suppliers ────────────────────────────────────────────────────────────
  const addSupplier = (supplier: Supplier) => {
    currentState = { ...currentState, suppliers: [...currentState.suppliers, supplier] };
    notify();
    api.createSupplier(supplier as unknown as Record<string, unknown>).catch(console.error);
  };

  const updateSupplier = (id: string, updates: Partial<Supplier>) => {
    currentState = { ...currentState, suppliers: currentState.suppliers.map(s => s.id === id ? { ...s, ...updates } : s) };
    notify();
    api.updateSupplier(id, updates as Record<string, unknown>).catch(console.error);
  };

  // ── Locations ────────────────────────────────────────────────────────────
  const addLocation = (location: Location) => {
    currentState = { ...currentState, locations: [...currentState.locations, location] };
    notify();
    api.createLocation(location as unknown as Record<string, unknown>).catch(console.error);
  };

  const updateLocation = (id: string, updates: Partial<Location>) => {
    currentState = { ...currentState, locations: currentState.locations.map(l => l.id === id ? { ...l, ...updates } : l) };
    notify();
    api.updateLocation(id, updates as Record<string, unknown>).catch(console.error);
  };

  // ── Changelog ────────────────────────────────────────────────────────────
  const addChangelog = (entry: Omit<ChangelogEntry, 'id'>) => {
    const newEntry = { ...entry, id: Math.random().toString(36).slice(2, 9) };
    currentState = { ...currentState, changelog: [newEntry, ...currentState.changelog] };
    notify();
    api.createChangelog(newEntry as unknown as Record<string, unknown>).catch(console.error);
  };

  // ── PR History ───────────────────────────────────────────────────────────
  const addPRHistory = (prId: string, entry: Omit<PRHistoryEntry, 'id'>) => {
    const newEntry: PRHistoryEntry = { ...entry, id: Math.random().toString(36).slice(2, 9) };
    const updated = currentState.prs.map(p =>
      p.id === prId ? { ...p, history: [...(p.history ?? []), newEntry] } : p
    );
    currentState = { ...currentState, prs: updated };
    notify();
    const pr = updated.find(p => p.id === prId);
    if (pr) {
      api.updatePR(prId, { history: pr.history } as Record<string, unknown>).catch(console.error);
    }
  };

  // ── Users ────────────────────────────────────────────────────────────────
  const addUser = (user: AppUser) => {
    currentState = { ...currentState, users: [...currentState.users, user] };
    notify();
    api.createUser(user as unknown as Record<string, unknown>).catch(console.error);
  };

  const updateUser = (id: string, updates: Partial<AppUser>) => {
    currentState = { ...currentState, users: currentState.users.map(u => u.id === id ? { ...u, ...updates } : u) };
    notify();
    api.updateUser(id, updates as Record<string, unknown>).catch(console.error);
  };

  // ── Budget Lines ─────────────────────────────────────────────────────────
  const updateBudgetLine = (donor: string, code: string, updates: Partial<BudgetLine>) => {
    currentState = {
      ...currentState,
      budgetLines: currentState.budgetLines.map(b =>
        b.donor === donor && b.code === code ? { ...b, ...updates } : b
      ),
    };
    notify();
    api.updateBudgetLine(donor, code, updates as Record<string, unknown>).catch(console.error);
  };

  const addBudgetLine = (line: BudgetLine) => {
    currentState = { ...currentState, budgetLines: [...currentState.budgetLines, line] };
    notify();
    api.createBudgetLine(line as unknown as Record<string, unknown>).catch(console.error);
  };

  const deleteBudgetLine = (donor: string, code: string) => {
    currentState = {
      ...currentState,
      budgetLines: currentState.budgetLines.filter(b => !(b.donor === donor && b.code === code)),
    };
    notify();
    api.deleteBudgetLine(donor, code).catch(console.error);
  };

  // ── Reset ────────────────────────────────────────────────────────────────
  const resetData = () => {
    const initial: AppState = {
      prs: INITIAL_PRS, budgetLines: INITIAL_BUDGET_LINES,
      suppliers: INITIAL_SUPPLIERS, locations: INITIAL_LOCATIONS,
      changelog: [], users: INITIAL_USERS,
    };
    currentState = initial;
    notify();
    api.reset({
      prs:         INITIAL_PRS         as unknown as Record<string, unknown>[],
      budgetLines: INITIAL_BUDGET_LINES as unknown as Record<string, unknown>[],
      suppliers:   INITIAL_SUPPLIERS   as unknown as Record<string, unknown>[],
      locations:   INITIAL_LOCATIONS   as unknown as Record<string, unknown>[],
      users:       INITIAL_USERS       as unknown as Record<string, unknown>[],
      settings:    DEFAULT_SETTINGS    as unknown as Record<string, unknown>,
    }).catch(console.error);
  };

  return {
    state, loading, ready,
    addPR, updatePR,
    addSupplier, updateSupplier,
    addLocation, updateLocation,
    addChangelog,
    addPRHistory,
    addUser, updateUser,
    updateBudgetLine, addBudgetLine, deleteBudgetLine,
    resetData,
  };
};

// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface CurrentUser {
  id: string;
  name: string;
  username: string;
  role: string;
  department: string;
  permissions: Record<string, PermLevel>;
  allowedDonors?: string[];
  allowedAreas?: string[];
}

let currentUser: CurrentUser | null = (() => {
  try { return JSON.parse(sessionStorage.getItem('syr_user') || 'null'); } catch { return null; }
})();
const authListeners = new Set<() => void>();

export const useAuth = () => {
  const [user, setUser] = useState<CurrentUser | null>(currentUser);

  useEffect(() => {
    const listener = () => setUser(currentUser ? { ...currentUser } : null);
    authListeners.add(listener);
    return () => { authListeners.delete(listener); };
  }, []);

  const login = (appUser: AppUser): void => {
    currentUser = {
      id: appUser.id, name: appUser.name, username: appUser.username,
      role: appUser.role, department: appUser.department, permissions: appUser.permissions,
    };
    sessionStorage.setItem('syr_user', JSON.stringify(currentUser));
    authListeners.forEach(l => l());
  };

  const logout = () => {
    currentUser = null;
    sessionStorage.removeItem('syr_user');
    authListeners.forEach(l => l());
  };

  const hasPerm = (page: string, level: PermLevel = 'view'): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'Admin') return true;
    const p = currentUser.permissions[page] || 'none';
    if (level === 'view') return p === 'view' || p === 'edit';
    if (level === 'edit') return p === 'edit';
    return false;
  };

  const refreshFromStore = (users: AppUser[]) => {
    if (!currentUser) return;
    const found = users.find(u => u.id === currentUser!.id);
    if (found) {
      currentUser = { ...currentUser, permissions: found.permissions };
      sessionStorage.setItem('syr_user', JSON.stringify(currentUser));
      authListeners.forEach(l => l());
    }
  };

  return { user, login, logout, hasPerm, refreshFromStore };
};
