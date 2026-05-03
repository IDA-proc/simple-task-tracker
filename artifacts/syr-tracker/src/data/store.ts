import { useState, useEffect } from 'react';
import {
  PR, PRHistoryEntry, BudgetLine, Supplier, Location, ChangelogEntry, AppUser,
  INITIAL_PRS, INITIAL_BUDGET_LINES, INITIAL_SUPPLIERS, INITIAL_LOCATIONS, INITIAL_USERS,
  PermLevel
} from './initialData';

export interface AppState {
  prs: PR[];
  budgetLines: BudgetLine[];
  suppliers: Supplier[];
  locations: Location[];
  changelog: ChangelogEntry[];
  users: AppUser[];
}

const STORAGE_KEY = 'syr_tracker_data_v3';

// Migrate old storage keys (v1, v2) → discard, always use v3 fresh if first load
const OLD_KEYS = ['syr_tracker_data_v1', 'syr_tracker_data_v2'];
OLD_KEYS.forEach(k => localStorage.removeItem(k));

const getInitialState = (): AppState => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      // Validate users exist and have passwords (guard against corrupt old data)
      const hasValidUsers = Array.isArray(parsed.users) &&
        parsed.users.length > 0 &&
        parsed.users[0]?.password !== undefined;
      if (!hasValidUsers) {
        parsed.users = INITIAL_USERS;
      }
      return parsed;
    } catch {
      // fall through to defaults
    }
  }
  return {
    prs: INITIAL_PRS,
    budgetLines: INITIAL_BUDGET_LINES,
    suppliers: INITIAL_SUPPLIERS,
    locations: INITIAL_LOCATIONS,
    changelog: [],
    users: INITIAL_USERS,
  };
};

let currentState = getInitialState();
const listeners = new Set<() => void>();

const saveState = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState));
  listeners.forEach(l => l());
};

export const useStore = () => {
  const [state, setState] = useState(currentState);

  useEffect(() => {
    const listener = () => setState({ ...currentState });
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);

  const addPR = (pr: PR) => {
    currentState = { ...currentState, prs: [pr, ...currentState.prs] };
    saveState();
  };

  const updatePR = (id: string, updates: Partial<PR>) => {
    currentState = { ...currentState, prs: currentState.prs.map(p => p.id === id ? { ...p, ...updates } : p) };
    saveState();
  };

  const addSupplier = (supplier: Supplier) => {
    currentState = { ...currentState, suppliers: [...currentState.suppliers, supplier] };
    saveState();
  };

  const updateSupplier = (id: string, updates: Partial<Supplier>) => {
    currentState = { ...currentState, suppliers: currentState.suppliers.map(s => s.id === id ? { ...s, ...updates } : s) };
    saveState();
  };

  const addLocation = (location: Location) => {
    currentState = { ...currentState, locations: [...currentState.locations, location] };
    saveState();
  };

  const updateLocation = (id: string, updates: Partial<Location>) => {
    currentState = { ...currentState, locations: currentState.locations.map(l => l.id === id ? { ...l, ...updates } : l) };
    saveState();
  };

  const addChangelog = (entry: Omit<ChangelogEntry, 'id'>) => {
    const newEntry = { ...entry, id: Math.random().toString(36).slice(2, 9) };
    currentState = { ...currentState, changelog: [newEntry, ...currentState.changelog] };
    saveState();
  };

  const addPRHistory = (prId: string, entry: Omit<PRHistoryEntry, 'id'>) => {
    const newEntry: PRHistoryEntry = { ...entry, id: Math.random().toString(36).slice(2, 9) };
    currentState = {
      ...currentState,
      prs: currentState.prs.map(p =>
        p.id === prId
          ? { ...p, history: [...(p.history ?? []), newEntry] }
          : p
      ),
    };
    saveState();
  };

  const updateUser = (id: string, updates: Partial<AppUser>) => {
    currentState = { ...currentState, users: currentState.users.map(u => u.id === id ? { ...u, ...updates } : u) };
    saveState();
  };

  const addUser = (user: AppUser) => {
    currentState = { ...currentState, users: [...currentState.users, user] };
    saveState();
  };

  const updateBudgetLine = (donor: string, code: string, updates: Partial<{ total: number; spent: number; desc: string }>) => {
    currentState = {
      ...currentState,
      budgetLines: currentState.budgetLines.map(b =>
        b.donor === donor && b.code === code ? { ...b, ...updates } : b
      ),
    };
    saveState();
  };

  const addBudgetLine = (line: { donor: string; code: string; desc: string; total: number; spent: number }) => {
    currentState = { ...currentState, budgetLines: [...currentState.budgetLines, line] };
    saveState();
  };

  const deleteBudgetLine = (donor: string, code: string) => {
    currentState = {
      ...currentState,
      budgetLines: currentState.budgetLines.filter(b => !(b.donor === donor && b.code === code)),
    };
    saveState();
  };

  const resetData = () => {
    currentState = { prs: INITIAL_PRS, budgetLines: INITIAL_BUDGET_LINES, suppliers: INITIAL_SUPPLIERS, locations: INITIAL_LOCATIONS, changelog: [], users: INITIAL_USERS };
    saveState();
  };

  return { state, addPR, updatePR, addSupplier, updateSupplier, addLocation, updateLocation, addChangelog, addPRHistory, updateUser, addUser, updateBudgetLine, addBudgetLine, deleteBudgetLine, resetData };
};

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface CurrentUser {
  id: string;
  name: string;
  username: string;
  role: string;
  department: string;
  permissions: Record<string, PermLevel>;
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
      id: appUser.id,
      name: appUser.name,
      username: appUser.username,
      role: appUser.role,
      department: appUser.department,
      permissions: appUser.permissions,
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

  // Refresh permissions from store when they change (admin edits)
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
