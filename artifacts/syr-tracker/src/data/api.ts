const BASE = "/api/syr";

async function req<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${method} ${path} → ${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export interface ServerState {
  prs:         Record<string, unknown>[];
  budgetLines: Record<string, unknown>[];
  suppliers:   Record<string, unknown>[];
  locations:   Record<string, unknown>[];
  changelog:   Record<string, unknown>[];
  users:       Record<string, unknown>[];
  settings:    Record<string, unknown>;
  seeded:      boolean;
}

export const api = {
  getState: ()                                    => req<ServerState>("GET",  "/state"),
  seed:     (payload: Omit<ServerState, "seeded">) => req<void>("POST", "/seed", payload),
  reset:    (payload: Omit<ServerState, "seeded">) => req<void>("POST", "/reset", payload),

  // PRs
  createPR:   (pr: Record<string, unknown>)         => req<void>("POST",  "/prs",         pr),
  updatePR:   (id: string, u: Record<string, unknown>) => req<void>("PATCH", `/prs/${id}`, u),

  // Budget lines
  createBudgetLine: (line: Record<string, unknown>)                    => req<void>("POST",   "/budget-lines",                     line),
  updateBudgetLine: (donor: string, code: string, u: Record<string, unknown>) => req<void>("PATCH",  "/budget-lines",  { donor, code, ...u }),
  deleteBudgetLine: (donor: string, code: string)                      => req<void>("DELETE", `/budget-lines?donor=${encodeURIComponent(donor)}&code=${encodeURIComponent(code)}`),

  // Suppliers
  createSupplier: (s: Record<string, unknown>)          => req<void>("POST",  "/suppliers",         s),
  updateSupplier: (id: string, u: Record<string, unknown>) => req<void>("PATCH", `/suppliers/${id}`, u),

  // Locations
  createLocation: (l: Record<string, unknown>)          => req<void>("POST",  "/locations",         l),
  updateLocation: (id: string, u: Record<string, unknown>) => req<void>("PATCH", `/locations/${id}`, u),

  // Changelog
  createChangelog: (e: Record<string, unknown>) => req<void>("POST", "/changelog", e),

  // Users
  createUser: (u: Record<string, unknown>)          => req<void>("POST",  "/users",       u),
  updateUser: (id: string, p: Record<string, unknown>) => req<void>("PATCH", `/users/${id}`, p),

  // Auth
  login: (username: string, password: string) =>
    req<Record<string, unknown>>("POST", "/auth/login", { username, password }),

  // Settings
  getSetting: (key: string)                    => req<{ key: string; value: unknown }>("GET", `/settings/${key}`),
  setSetting: (key: string, value: unknown)    => req<void>("PUT", `/settings/${key}`, { value }),

  // Email notifications
  notifySignatures: (payload: {
    to:              { name: string; email: string }[];
    prId:            string;
    prDesc:          string;
    prCost:          number;
    prMethod?:       string;
    signerName?:     string;
    allSignatories?: string[];
    appUrl:          string;
  }) => req<{ ok: boolean; skipped?: boolean }>("POST", "/notify/signatures", payload),
};
