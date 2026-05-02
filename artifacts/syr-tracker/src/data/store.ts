import { useState, useEffect } from 'react';
import { PR, BudgetLine, Supplier, Location, ChangelogEntry, INITIAL_PRS, INITIAL_BUDGET_LINES, INITIAL_SUPPLIERS, INITIAL_LOCATIONS, ROLE_COLORS } from './initialData';

export interface AppState {
  prs: PR[];
  budgetLines: BudgetLine[];
  suppliers: Supplier[];
  locations: Location[];
  changelog: ChangelogEntry[];
}

const STORAGE_KEY = 'syr_tracker_data';

const getInitialState = (): AppState => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      console.error("Failed to parse stored state");
    }
  }
  return {
    prs: INITIAL_PRS,
    budgetLines: INITIAL_BUDGET_LINES,
    suppliers: INITIAL_SUPPLIERS,
    locations: INITIAL_LOCATIONS,
    changelog: []
  };
};

// Simple global state
let currentState = getInitialState();
const listeners = new Set<() => void>();

const saveState = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState));
  listeners.forEach(listener => listener());
};

export const useStore = () => {
  const [state, setState] = useState(currentState);

  useEffect(() => {
    const listener = () => setState(currentState);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const addPR = (pr: PR) => {
    currentState = { ...currentState, prs: [...currentState.prs, pr] };
    saveState();
  };

  const updatePR = (id: string, updates: Partial<PR>) => {
    currentState = {
      ...currentState,
      prs: currentState.prs.map(p => p.id === id ? { ...p, ...updates } : p)
    };
    saveState();
  };

  const addSupplier = (supplier: Supplier) => {
    currentState = { ...currentState, suppliers: [...currentState.suppliers, supplier] };
    saveState();
  };

  const updateSupplier = (id: string, updates: Partial<Supplier>) => {
    currentState = {
      ...currentState,
      suppliers: currentState.suppliers.map(s => s.id === id ? { ...s, ...updates } : s)
    };
    saveState();
  };

  const addLocation = (location: Location) => {
    currentState = { ...currentState, locations: [...currentState.locations, location] };
    saveState();
  };

  const updateLocation = (id: string, updates: Partial<Location>) => {
    currentState = {
      ...currentState,
      locations: currentState.locations.map(l => l.id === id ? { ...l, ...updates } : l)
    };
    saveState();
  };

  const addChangelog = (entry: Omit<ChangelogEntry, 'id'>) => {
    const newEntry = { ...entry, id: Math.random().toString(36).substring(2, 9) };
    currentState = { ...currentState, changelog: [newEntry, ...currentState.changelog] };
    saveState();
  };

  const resetData = () => {
    currentState = {
      prs: INITIAL_PRS,
      budgetLines: INITIAL_BUDGET_LINES,
      suppliers: INITIAL_SUPPLIERS,
      locations: INITIAL_LOCATIONS,
      changelog: []
    };
    saveState();
  }

  return {
    state,
    addPR,
    updatePR,
    addSupplier,
    updateSupplier,
    addLocation,
    updateLocation,
    addChangelog,
    resetData
  };
};

// Current User State
export interface CurrentUser {
  name: string;
  role: string;
}

let currentUser: CurrentUser | null = null;
const authListeners = new Set<() => void>();

export const useAuth = () => {
  const [user, setUser] = useState<CurrentUser | null>(currentUser);

  useEffect(() => {
    const listener = () => setUser(currentUser);
    authListeners.add(listener);
    return () => {
      authListeners.delete(listener);
    };
  }, []);

  const login = (name: string, role: string) => {
    currentUser = { name, role };
    authListeners.forEach(l => l());
  };

  const logout = () => {
    currentUser = null;
    authListeners.forEach(l => l());
  };

  return { user, login, logout };
};
